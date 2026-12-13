import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import { FieldLabel, FormError, FormField } from '@/components/forms'
import { Loading, Notice, PrimaryButton, Screen, Segmented } from '@/components/ui'
import { methodLabels } from '@/constants/design'
import { expenseApi, mutationKey, type ExpenseCategory, type ExpenseInput } from '@/lib/api'
import { businessDate, expenseError, useExpenseAccess } from '@/lib/expenses'
import { Text } from '@/providers/language'

const methods = (['CASH', 'MOBILE_MONEY', 'OTHER'] as const).map(value => ({ value: value as string, label: methodLabels[value] }))

export default function EditExpense() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const [form, setForm] = useState<ExpenseInput>({ amount: '', categoryId: '', description: '', expenseDate: businessDate(), paymentMethod: '', reference: '', notes: '' })
  const [categories, setCategories] = useState<ExpenseCategory[]>([])
  const [version, setVersion] = useState(0)
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const attempt = useRef({ body: '', key: '' })
  const canWrite = useExpenseAccess()
  useEffect(() => {
    let active = true
    Promise.all([expenseApi.categories(), id ? expenseApi.get(id) : undefined]).then(([options, expense]) => {
      if (!active) return
      if (expense) {
        const { amount, categoryId, description, expenseDate, paymentMethod, reference, notes } = expense
        setForm({ amount, categoryId, description, expenseDate, paymentMethod, reference: reference ?? '', notes: notes ?? '' })
        if (expense.status === 'ACTIVE') setVersion(expense.version)
        if (!options.some(item => item.id === categoryId)) options.push({ id: categoryId, name: expense.categoryName, code: null, isActive: false })
      }
      setCategories(options)
    }).catch(value => { if (active) setError(expenseError(value)) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])
  const field = (name: keyof ExpenseInput) => (value: string) => setForm(current => ({ ...current, [name]: value }))

  async function save() {
    if (!canWrite || pending.current || (id && !version)) return
    const body = { ...form, amount: form.amount.trim(), description: form.description.trim() }
    if (!/^\d{1,16}(\.\d{1,2})?$/.test(body.amount) || !/[1-9]/.test(body.amount)) return setError('Enter a positive amount with up to two decimals')
    if (!body.description || !body.categoryId || !body.paymentMethod || !/^\d{4}-\d{2}-\d{2}$/.test(body.expenseDate)) return setError('Complete the required expense fields')
    pending.current = true
    setBusy(true)
    setError('')
    const serialized = JSON.stringify(body)
    if (attempt.current.body !== serialized) attempt.current = { body: serialized, key: mutationKey() }
    try {
      const result = id ? await expenseApi.update(id, body, version, reason) : await expenseApi.create(body, attempt.current.key)
      router.replace({ pathname: '/expenses/[id]', params: { id: result.id, saved: '1' } })
    } catch (value) { setError(expenseError(value)) }
    finally { pending.current = false; setBusy(false) }
  }
  const editable = canWrite && (!id || version > 0)
  return <Screen title={id ? 'Edit expense' : 'Add expense'} back bottomNav={false}
    footer={loading ? undefined : editable ? <PrimaryButton loading={busy} onPress={save}>Save expense</PrimaryButton> : <Notice tone="info" message="Expense editing is unavailable"/>}>
    {loading ? <Loading/> : <>
      <FormField label="Amount" value={form.amount} onChangeText={field('amount')} keyboardType="decimal-pad" maxLength={19} placeholder="0.00"/>
      <FormField label="Description" value={form.description} onChangeText={field('description')} maxLength={250}/>
      <FieldLabel>Expense category</FieldLabel>
      <View className="flex-row flex-wrap gap-2">{categories.map(item => {
        const selected = form.categoryId === item.id
        return <Pressable key={item.id} disabled={!item.isActive} accessibilityRole="button" accessibilityState={{ selected, disabled: !item.isActive }}
          className={`h-[38px] items-center justify-center rounded-full px-4 ${selected ? 'bg-ink' : 'border-[1.5px] border-line bg-surface'} ${item.isActive ? '' : 'opacity-50'}`}
          onPress={() => field('categoryId')(item.id)}>
          <Text className={`text-[13px] font-bold ${selected ? 'text-white' : 'text-ink-soft'}`}>{item.name}</Text>
        </Pressable>
      })}</View>
      <FieldLabel>Payment method</FieldLabel>
      <Segmented options={methods} value={form.paymentMethod} onChange={field('paymentMethod')}/>
      <FormField label="Expense date (YYYY-MM-DD)" value={form.expenseDate} onChangeText={field('expenseDate')} maxLength={10}/>
      <FormField label="Reference (optional)" value={form.reference} onChangeText={field('reference')} maxLength={100}/>
      <FormField label="Notes (optional)" value={form.notes} onChangeText={field('notes')} maxLength={1000} multiline/>
      {id && <FormField label="Reason (optional)" value={reason} onChangeText={setReason} maxLength={500}/>}
      <FormError message={error}/>
    </>}
  </Screen>
}
