import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { ChevronDown, ChevronUp, Pencil, XCircle } from 'lucide-react-native'
import { useCallback, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import { FormError, FormField } from '@/components/forms'
import { Badge, ListGroup, ListRow, Loading, Notice, PrimaryButton, Screen, SectionTitle } from '@/components/ui'
import { colors, methodLabel } from '@/constants/design'
import { expenseApi, mutationKey, type Expense, type ExpenseAudit } from '@/lib/api'
import { expenseError, useExpenseAccess } from '@/lib/expenses'
import { Text, useTranslatedAlert } from '@/providers/language'

export default function ExpenseDetails() {
  const { id, saved } = useLocalSearchParams<{ id: string; saved?: string }>()
  const [expense, setExpense] = useState<Expense>()
  const [history, setHistory] = useState<ExpenseAudit[]>([])
  const [expanded, setExpanded] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const attempt = useRef({ signature: '', key: '' })
  const canWrite = useExpenseAccess()
  const alert = useTranslatedAlert()

  useFocusEffect(useCallback(() => {
    let active = true
    setError('')
    Promise.all([expenseApi.get(id), expenseApi.history(id)]).then(([item, entries]) => {
      if (active) { setExpense(item); setHistory(entries) }
    }).catch(value => { if (active) setError(expenseError(value)) })
    return () => { active = false }
  }, [id]))

  async function voidRecord() {
    if (!expense || !canWrite || pending.current) return
    const note = reason.trim()
    if (note.length < 3) return setError('Enter a reason for voiding')
    const signature = JSON.stringify([expense.id, expense.version, note])
    if (attempt.current.signature !== signature) attempt.current = { signature, key: mutationKey() }
    pending.current = true
    setBusy(true)
    setError('')
    try {
      setExpense(await expenseApi.void(id, note, expense.version, attempt.current.key))
      setHistory(await expenseApi.history(id))
      setReason('')
    } catch (value) { setError(expenseError(value)) }
    finally { pending.current = false; setBusy(false) }
  }

  const voided = expense?.status === 'VOIDED'
  return <Screen title="Expense details" back bottomNav={false}>
    <FormError message={error}/>
    {expense ? <>
      {saved && expense.status === 'ACTIVE' && <Notice tone="success" message="Expense saved" className="mb-3"/>}
      <View className="overflow-hidden rounded-[26px] bg-brand-deep p-5">
        <View className="absolute -right-12 -top-14 h-44 w-44 rounded-full bg-[rgba(185,242,124,0.10)]"/>
        <View className="flex-row items-start justify-between gap-3">
          <Text className="flex-1 text-[15px] font-bold text-white">{expense.description}</Text>
          <Badge color={voided ? 'red' : 'green'}>{voided ? 'Voided' : 'Active'}</Badge>
        </View>
        <Text className={`mt-2 text-[32px] font-extrabold ${voided ? 'text-[rgba(255,255,255,0.5)] line-through' : 'text-white'}`}>{`${expense.currencyCode} ${expense.amount}`}</Text>
      </View>

      <ListGroup className="mt-4">
        <Detail label="Expense category" value={expense.categoryName}/>
        <Detail label="Date" value={expense.expenseDate}/>
        <Detail label="Payment method" value={methodLabel(expense.paymentMethod)}/>
        <Detail label="Recorded by" value={`${expense.recordedBy} · ${new Date(expense.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`}/>
        {expense.reference ? <Detail label="Reference" value={expense.reference}/> : null}
        {expense.notes ? <Detail label="Notes" value={expense.notes}/> : null}
        {expense.voidReason ? <Detail label="Reason" value={expense.voidReason}/> : null}
      </ListGroup>

      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} className="mb-3 mt-6 flex-row items-center justify-between">
        <Text className="text-[17px] font-bold text-ink">Expense history</Text>
        {expanded ? <ChevronUp size={20} color={colors.muted}/> : <ChevronDown size={20} color={colors.muted}/>}
      </Pressable>
      {expanded && <ListGroup>{history.map(entry => <ListRow key={entry.id} title={`${entry.action} · ${entry.performedBy}`} subtitle={<View className="mt-0.5 gap-0.5">
        <Text className="text-xs text-muted">{new Date(entry.createdAt).toLocaleString()}</Text>
        {entry.reason && <Text className="text-xs text-muted">{entry.reason}</Text>}
        {(['amount', 'categoryName', 'description', 'expenseDate', 'paymentMethod', 'reference', 'notes', 'status'] as const)
          .filter(field => entry.previousValues?.[field] !== entry.newValues[field]).map(field => <Text key={field} className="text-xs text-ink-soft">
            {String(entry.previousValues?.[field] ?? '—')} → {String(entry.newValues[field] ?? '—')}
          </Text>)}
      </View>}/>)}</ListGroup>}

      {canWrite && expense.status === 'ACTIVE' && <>
        <PrimaryButton className="mt-6" variant="secondary" icon={Pencil} onPress={() => router.push({ pathname: '/expenses/edit', params: { id } })}>Edit expense</PrimaryButton>
        <SectionTitle>Void expense</SectionTitle>
        <Text className="text-[13px] leading-[19px] text-muted">This expense will stay in history and be excluded from totals.</Text>
        <FormField label="Reason" value={reason} onChangeText={setReason} maxLength={500}/>
        <PrimaryButton className="mt-4" variant="danger" icon={XCircle} loading={busy} onPress={() => alert.alert('Void expense',
          'This expense will stay in history and be excluded from totals.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Void expense', style: 'destructive', onPress: voidRecord }])}>Void expense</PrimaryButton>
      </>}
    </> : !error && <Loading/>}
  </Screen>
}

function Detail({ label, value }: { label: string; value: string }) {
  return <View className="flex-row items-start gap-3 px-4 py-3.5">
    <Text className="w-[38%] text-[13px] text-muted">{label}</Text>
    <Text className="flex-1 text-right text-sm font-semibold text-ink">{value}</Text>
  </View>
}
