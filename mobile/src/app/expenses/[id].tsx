import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { FormError, FormField } from '@/components/forms'
import { PrimaryButton, Screen, SectionTitle } from '@/components/ui'
import { expenseApi, mutationKey, type Expense, type ExpenseAudit } from '@/lib/api'
import { expenseError, useExpenseAccess } from '@/lib/expenses'
import { Text, useTranslatedAlert } from '@/providers/language'

export default function ExpenseDetails() {
  const { id,saved } = useLocalSearchParams<{id:string;saved?:string}>()
  const [expense,setExpense] = useState<Expense>()
  const [history,setHistory] = useState<ExpenseAudit[]>([])
  const [expanded,setExpanded] = useState(false)
  const [reason,setReason] = useState('')
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const pending = useRef(false)
  const attempt = useRef({signature:'',key:''})
  const canWrite = useExpenseAccess()
  const alert = useTranslatedAlert()

  useFocusEffect(useCallback(() => {
    let active = true
    setError('')
    Promise.all([expenseApi.get(id),expenseApi.history(id)]).then(([item,entries]) => {
      if (active) { setExpense(item); setHistory(entries) }
    }).catch(value => { if (active) setError(expenseError(value)) })
    return () => {active=false}
  },[id]))

  async function voidRecord() {
    if (!expense || !canWrite || pending.current) return
    const note = reason.trim()
    if (note.length < 3) return setError('Enter a reason for voiding')
    const signature = JSON.stringify([expense.id,expense.version,note])
    if (attempt.current.signature !== signature) attempt.current = {signature,key:mutationKey()}
    pending.current=true
    setBusy(true)
    setError('')
    try {
      setExpense(await expenseApi.void(id,note,expense.version,attempt.current.key))
      setHistory(await expenseApi.history(id))
      setReason('')
    } catch(value) {setError(expenseError(value))}
    finally {pending.current=false;setBusy(false)}
  }

  return <Screen title="Expense details" back bottomNav={false}>
    <FormError message={error}/>
    {expense ? <>
      <View className="rounded-xl bg-brand-soft p-4">
        {saved && expense.status==='ACTIVE' && <Text className="text-brand">Expense saved</Text>}
        <Text className="text-2xl font-bold text-ink">{expense.currencyCode} {expense.amount}</Text>
        <Text className="font-bold text-ink">{expense.description}</Text>
        <Text>{expense.categoryName} · {expense.expenseDate}</Text>
        <Text>{expense.paymentMethod === 'MOBILE_MONEY' ? 'MOBILE MONEY' : expense.paymentMethod}</Text>
        <Text>{expense.status}</Text>
      </View>
      <SectionTitle>Recorded by</SectionTitle>
      <Text>{expense.recordedBy} · {new Date(expense.createdAt).toLocaleString()}</Text>
      {expense.reference && <><SectionTitle>Reference</SectionTitle><Text>{expense.reference}</Text></>}
      {expense.notes && <><SectionTitle>Notes</SectionTitle><Text>{expense.notes}</Text></>}
      {expense.voidReason && <><SectionTitle>Reason</SectionTitle><Text>{expense.voidReason}</Text></>}
      <View className="my-4 gap-2">
        <PrimaryButton outline onPress={() => setExpanded(value => !value)}>Expense history</PrimaryButton>
        {expanded && history.map(entry => <View key={entry.id} className="rounded-lg border border-line p-3">
          <Text className="font-bold">{entry.action} · {entry.performedBy}</Text>
          <Text>{new Date(entry.createdAt).toLocaleString()}</Text>
          {entry.reason && <Text>{entry.reason}</Text>}
          {(['amount','categoryName','description','expenseDate','paymentMethod','reference','notes','status'] as const)
            .filter(field => entry.previousValues?.[field] !== entry.newValues[field]).map(field => <Text key={field}>
              {entry.previousValues?.[field] ?? '—'} → {entry.newValues[field] ?? '—'}
            </Text>)}
        </View>)}
        {canWrite && expense.status === 'ACTIVE' && <>
          <PrimaryButton outline onPress={() => router.push({pathname:'/expenses/edit',params:{id}})}>Edit expense</PrimaryButton>
          <FormField label="Reason" value={reason} onChangeText={setReason} maxLength={500}/>
          {busy ? <ActivityIndicator/> : <PrimaryButton outline onPress={() => alert.alert('Void expense',
            'This expense will stay in history and be excluded from totals.',[{text:'Cancel',style:'cancel'},{text:'Void expense',style:'destructive',onPress:voidRecord}])}>Void expense</PrimaryButton>}
        </>}
      </View>
    </> : !error && <ActivityIndicator/>}
  </Screen>
}

