import { router } from 'expo-router'
import { Check, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react-native'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { FieldLabel, FormError, FormField } from '@/components/forms'
import { Card, Chips, EmptyState, ListGroup, PrimaryButton, Screen, SearchBar, SectionTitle, Segmented, SummaryRow } from '@/components/ui'
import { colors, methodLabels, money, shadow } from '@/constants/design'
import { mobileApi, mutationKey, type Customer, type Product } from '@/lib/api'
import { Text, TextInput, useTranslatedAlert } from '@/providers/language'

type CartLine = { product: Product; quantity: string }
type PaymentMode = 'PAID' | 'UNPAID' | 'PARTIALLY_PAID'
type Method = 'CASH' | 'MOBILE_MONEY' | 'OTHER'
const modes = [{ value: 'PAID', label: 'Paid' }, { value: 'UNPAID', label: 'Credit' }, { value: 'PARTIALLY_PAID', label: 'Partial' }] as const
const methods = (['CASH', 'MOBILE_MONEY', 'OTHER'] as const).map(value => ({ value, label: methodLabels[value] }))

export default function CreateSale() {
  const Alert = useTranslatedAlert()
  const [products, setProducts] = useState<Product[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customerSearch, setCustomerSearch] = useState('')
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState<CartLine[]>([])
  const [customer, setCustomer] = useState<Customer>()
  const [mode, setMode] = useState<PaymentMode>('PAID')
  const [paid, setPaid] = useState('0')
  const [discount, setDiscount] = useState('0')
  const [method, setMethod] = useState<Method>('CASH')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [attemptKey, setAttemptKey] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => mobileApi.products(`?limit=30&active=true&search=${encodeURIComponent(search)}`).then(x => setProducts(x.items)).catch(e => setError(e.message)), 200)
    return () => clearTimeout(timer)
  }, [search])
  const needsCustomer = mode !== 'PAID'
  useEffect(() => {
    if (!needsCustomer) return
    // Search on the server so every customer can be found, not just the first page.
    let current = true
    const timer = setTimeout(() => mobileApi.customers(`?limit=20&search=${encodeURIComponent(customerSearch)}`)
      .then(x => { if (current) setCustomers(x.items) }).catch(() => undefined), 250)
    return () => { current = false; clearTimeout(timer) }
  }, [customerSearch, needsCustomer])
  // Keep the chosen customer visible even when a new search no longer matches them.
  const customerOptions = customer && !customers.some(c => c.id === customer.id) ? [customer, ...customers] : customers

  const subtotal = useMemo(() => cart.reduce((sum, line) => sum + Number(line.product.sellingPrice) * (Number(line.quantity) || 0), 0), [cart])
  const total = Math.max(0, subtotal - (Number(discount) || 0))
  const paidAmount = mode === 'PAID' ? total : mode === 'UNPAID' ? 0 : Number(paid) || 0
  const invalidate = () => setAttemptKey('')
  const add = (product: Product) => { invalidate(); setCart(current => current.some(x => x.product.id === product.id) ? current : [...current, { product, quantity: '1' }]) }
  const update = (id: string, value: string) => { invalidate(); setCart(current => current.map(x => x.product.id === id ? { ...x, quantity: value } : x)) }
  const remove = (id: string) => { invalidate(); setCart(current => current.filter(x => x.product.id !== id)) }
  const chooseMode = (value: PaymentMode) => { invalidate(); setMode(value); if (value === 'UNPAID') setPaid('0') }

  const save = async () => {
    if (!cart.length) return setError('Add at least one product.')
    if (cart.some(x => !Number(x.quantity) || Number(x.quantity) <= 0)) return setError('Every quantity must be greater than zero.')
    if (Number(discount) < 0 || Number(discount) > subtotal) return setError('Discount must be between zero and the subtotal.')
    if ((mode === 'UNPAID' || mode === 'PARTIALLY_PAID') && !customer) return setError('Select a customer for credit or partial payment.')
    if (mode === 'PARTIALLY_PAID' && (paidAmount <= 0 || paidAmount >= total)) return setError('A partial payment must be greater than zero and less than the total.')
    const key = attemptKey || mutationKey()
    setAttemptKey(key)
    setLoading(true)
    setError('')
    try {
      const sale = await mobileApi.createSale({ customerId: customer?.id, items: cart.map(x => ({ productId: x.product.id, quantity: Number(x.quantity).toFixed(3) })), discountAmount: Number(discount || 0).toFixed(2), paidAmount: paidAmount.toFixed(2), paymentMethod: paidAmount > 0 ? method : undefined, notes: notes || undefined }, key)
      router.replace({ pathname: '/sale/receipt', params: { id: sale.id, created: '1' } })
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save sale') }
    finally { setLoading(false) }
  }
  const confirm = () => Alert.alert('Confirm sale', `Total ${money(total)} · Paid ${money(paidAmount)} · Unpaid ${money(total - paidAmount)}`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Save sale', onPress: save }])

  const footer = <View className="flex-row items-center gap-3.5">
    <View><Text className="text-xs text-muted">Total</Text><Text className="text-[22px] font-extrabold text-ink">{money(total)}</Text></View>
    <View className="flex-1"><PrimaryButton loading={loading} onPress={cart.length ? confirm : undefined}>Review and save sale</PrimaryButton></View>
  </View>

  return <Screen title="New sale" back bottomNav={false} footer={footer}>
    <SearchBar value={search} onChangeText={setSearch} placeholder="Search products"/>
    <View className="mt-3.5 flex-row flex-wrap justify-between gap-y-2.5">
      {products.filter(p => !cart.some(x => x.product.id === p.id)).slice(0, 8).map(p => {
        const out = Number(p.quantity) <= 0
        return <Pressable key={p.id} disabled={out} onPress={() => add(p)} className={`w-[48.5%] rounded-[20px] bg-surface p-3.5 active:opacity-75 ${out ? 'opacity-45' : ''}`} style={shadow.card}>
          <Text className="text-sm font-bold text-ink" numberOfLines={2}>{p.name}</Text>
          <Text className="mt-1 text-xs text-muted">{money(p.sellingPrice)} · {p.quantity} {p.unit.toLowerCase()}</Text>
          <View className="mt-2 items-end"><View className="h-8 w-8 items-center justify-center rounded-[11px] bg-brand-soft"><Plus size={18} color={colors.brand}/></View></View>
        </Pressable>
      })}
    </View>

    <SectionTitle action={cart.length ? <Text className="text-[13px] font-bold text-brand">{`${cart.length}`} items</Text> : undefined}>Cart</SectionTitle>
    {cart.length === 0 ? <Card><EmptyState icon={ShoppingCart} title="Cart" message="Search and select products to start a sale."/></Card> : <ListGroup>{cart.map(line => <View key={line.product.id} className="flex-row items-center gap-2 px-4 py-3">
      <View className="flex-1">
        <Text className="text-[15px] font-bold text-ink" numberOfLines={1}>{line.product.name}</Text>
        <Text className="mt-0.5 text-xs text-muted">{money(line.product.sellingPrice)} × {line.quantity || 0} = <Text className="font-bold text-ink">{money(Number(line.product.sellingPrice) * Number(line.quantity || 0))}</Text></Text>
      </View>
      <Stepper icon={Minus} label="Decrease" onPress={() => update(line.product.id, String(Math.max(.001, Number(line.quantity || 0) - 1)))}/>
      <TextInput value={line.quantity} onChangeText={v => update(line.product.id, v)} keyboardType="decimal-pad" className="h-9 w-12 text-center text-base font-extrabold text-ink"/>
      <Stepper icon={Plus} label="Increase" onPress={() => update(line.product.id, String(Number(line.quantity || 0) + 1))}/>
      <Pressable accessibilityRole="button" accessibilityLabel="Remove" hitSlop={8} onPress={() => remove(line.product.id)} className="ml-1 h-9 w-9 items-center justify-center rounded-xl bg-danger-soft"><Trash2 size={16} color={colors.danger}/></Pressable>
    </View>)}</ListGroup>}

    <SectionTitle>Payment</SectionTitle>
    <Segmented options={modes} value={mode} onChange={chooseMode}/>
    {paidAmount > 0 && <Chips className="mt-3" options={methods} value={method} onChange={value => { invalidate(); setMethod(value) }}/>}
    {mode === 'PARTIALLY_PAID' && <FormField label="Amount paid" value={paid} onChangeText={v => { invalidate(); setPaid(v) }} keyboardType="decimal-pad"/>}
    <FormField label="Discount" value={discount} onChangeText={v => { invalidate(); setDiscount(v) }} keyboardType="decimal-pad"/>

    {mode !== 'PAID' && <>
      <FieldLabel>Customer</FieldLabel>
      <SearchBar value={customerSearch} onChangeText={setCustomerSearch} placeholder="Search by name or phone"/>
      <View className="mt-3 flex-row flex-wrap justify-between gap-y-2.5">{customerOptions.map(c => {
        const selected = customer?.id === c.id
        return <Pressable key={c.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => { invalidate(); setCustomer(c) }}
          className={`w-[48.5%] rounded-[18px] border-[1.5px] p-3 ${selected ? 'border-brand bg-brand-soft' : 'border-line bg-surface'}`}>
          <View className="flex-row items-center gap-1.5"><Text className="flex-1 text-[13px] font-bold text-ink" numberOfLines={1}>{c.fullName}</Text>{selected && <Check size={16} color={colors.brand}/>}</View>
          <Text className="mt-1 text-xs text-muted">Debt {money(c.outstandingBalance)}</Text>
        </Pressable>
      })}</View>
      {customerOptions.length === 0 ? <Text className="mt-1 text-[13px] text-muted">No customers found.</Text> : null}
    </>}

    <FormField label="Notes (optional)" value={notes} onChangeText={v => { invalidate(); setNotes(v) }} multiline/>
    <Card className="mt-5 px-[18px]">
      <SummaryRow label="Subtotal" value={money(subtotal)}/>
      <SummaryRow label="Discount" value={money(Number(discount) || 0)}/>
      <SummaryRow label="Paid" value={money(paidAmount)} positive={paidAmount > 0}/>
      <SummaryRow label="Unpaid" value={money(total - paidAmount)} danger={total - paidAmount > 0}/>
      <SummaryRow label="Total" value={money(total)} strong/>
    </Card>
    <FormError message={error}/>
  </Screen>
}

function Stepper({ icon: Icon, label, onPress }: { icon: typeof Plus; label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} className="h-9 w-9 items-center justify-center rounded-xl bg-canvas active:opacity-70"><Icon size={16} color={colors.brand}/></Pressable>
}
