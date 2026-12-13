import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, View } from 'react-native'
import { FormError, FormField } from '@/components/forms'
import { PrimaryButton, Screen, SectionTitle } from '@/components/ui'
import { expenseApi, mutationKey, type ExpenseCategory, type ExpenseInput } from '@/lib/api'
import { businessDate, expenseError, useExpenseAccess } from '@/lib/expenses'
import { Text } from '@/providers/language'

export default function EditExpense() {
  const { id } = useLocalSearchParams<{id?:string}>()
  const [form,setForm] = useState<ExpenseInput>({amount:'',categoryId:'',description:'',expenseDate:businessDate(),paymentMethod:'',reference:'',notes:''})
  const [categories,setCategories] = useState<ExpenseCategory[]>([])
  const [version,setVersion] = useState(0)
  const [reason,setReason] = useState('')
  const [loading,setLoading] = useState(true)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const pending = useRef(false)
  const attempt = useRef({body:'', key:''})
  const canWrite = useExpenseAccess()
  useEffect(() => {
    let active = true
    Promise.all([expenseApi.categories(), id ? expenseApi.get(id) : undefined]).then(([options, expense]) => {
      if (!active) return
      if (expense) {
        const { amount,categoryId,description,expenseDate,paymentMethod,reference,notes } = expense
        setForm({amount,categoryId,description,expenseDate,paymentMethod,reference:reference ?? '',notes:notes ?? ''})
        if (expense.status === 'ACTIVE') setVersion(expense.version)
        if (!options.some(item => item.id === categoryId)) options.push({id:categoryId,name:expense.categoryName,code:null,isActive:false})
      }
      setCategories(options)
    }).catch(value => { if (active) setError(expenseError(value)) }).finally(() => { if (active) setLoading(false) })
    return () => {active=false}
  },[id])
  const field = (name:keyof ExpenseInput) => (value:string) => setForm(current => ({...current,[name]:value}))

  async function save() {
    if (!canWrite || pending.current || (id && !version)) return
    const body = {...form,amount:form.amount.trim(),description:form.description.trim()}
    if (!/^\d{1,16}(\.\d{1,2})?$/.test(body.amount) || !/[1-9]/.test(body.amount)) return setError('Enter a positive amount with up to two decimals')
    if (!body.description || !body.categoryId || !body.paymentMethod || !/^\d{4}-\d{2}-\d{2}$/.test(body.expenseDate)) return setError('Complete the required expense fields')
    pending.current=true
    setBusy(true)
    setError('')
    const serialized = JSON.stringify(body)
    if (attempt.current.body !== serialized) attempt.current = {body:serialized,key:mutationKey()}
    try {
      const result = id ? await expenseApi.update(id,body,version,reason) : await expenseApi.create(body,attempt.current.key)
      router.replace({pathname:'/expenses/[id]',params:{id:result.id,saved:'1'}})
    } catch(value) { setError(expenseError(value)) }
    finally { pending.current=false; setBusy(false) }
  }
  return <Screen title={id ? 'Edit expense' : 'Add expense'} back bottomNav={false}>
    {loading ? <ActivityIndicator/> : <>
      <FormField label="Amount" value={form.amount} onChangeText={field('amount')} keyboardType="decimal-pad" maxLength={19}/>
      <SectionTitle>Expense category</SectionTitle>
      <View className="flex-row flex-wrap gap-2">{categories.map(item => <Pressable key={item.id} disabled={!item.isActive}
        accessibilityRole="button" accessibilityState={{selected:form.categoryId===item.id, disabled:!item.isActive}}
        className={form.categoryId===item.id ? 'rounded-lg bg-brand-soft p-3' : 'rounded-lg bg-canvas p-3'}
        onPress={() => field('categoryId')(item.id)}><Text>{item.name}</Text></Pressable>)}</View>
      <FormField label="Description" value={form.description} onChangeText={field('description')} maxLength={250}/>
      <FormField label="Expense date (YYYY-MM-DD)" value={form.expenseDate} onChangeText={field('expenseDate')} maxLength={10}/>
      <SectionTitle>Payment method</SectionTitle>
      <View className="flex-row flex-wrap gap-2">{['CASH','MOBILE_MONEY','OTHER'].map(value => <Pressable key={value}
        accessibilityRole="button" accessibilityState={{selected:form.paymentMethod===value}}
        className={form.paymentMethod===value ? 'rounded-lg bg-brand-soft p-3' : 'rounded-lg bg-canvas p-3'}
        onPress={() => field('paymentMethod')(value)}><Text>{value === 'MOBILE_MONEY' ? 'MOBILE MONEY' : value}</Text></Pressable>)}</View>
      <FormField label="Reference (optional)" value={form.reference} onChangeText={field('reference')} maxLength={100}/>
      <FormField label="Notes (optional)" value={form.notes} onChangeText={field('notes')} maxLength={1000} multiline/>
      {id && <FormField label="Reason (optional)" value={reason} onChangeText={setReason} maxLength={500}/>}
      <FormError message={error}/>
      <View className="mt-4">{busy ? <ActivityIndicator/> : canWrite && (!id || version>0)
        ? <PrimaryButton onPress={save}>Save expense</PrimaryButton> : <Text>Expense editing is unavailable</Text>}</View>
    </>}
  </Screen>
}

