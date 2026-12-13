import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Switch, View } from 'react-native'
import { FieldLabel, FormError, FormField } from '@/components/forms'
import { Card, ListGroup, Loading, Notice, PrimaryButton, Screen, SectionTitle, Segmented } from '@/components/ui'
import { colors, methodLabels, money } from '@/constants/design'
import { mobileApi, mutationKey, type Sale } from '@/lib/api'
import { Text, TextInput } from '@/providers/language'

type Selection = { quantity: string; restock: boolean }
type Method = 'CASH' | 'MOBILE_MONEY' | 'OTHER'
const methods = (['CASH', 'MOBILE_MONEY', 'OTHER'] as const).map(value => ({ value, label: methodLabels[value] }))

export default function ReturnSale() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const [sale, setSale] = useState<Sale>()
  const [selection, setSelection] = useState<Record<string, Selection>>({})
  const [debtReduction, setDebtReduction] = useState('0')
  const [refundMethod, setRefundMethod] = useState<Method>('CASH')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [attemptKey, setAttemptKey] = useState('')
  useEffect(() => { mobileApi.sale(id).then(setSale).catch(e => setError(e.message)) }, [id])
  const selected = useMemo(() => Object.entries(selection).filter(([, value]) => Number(value.quantity) > 0), [selection])
  const estimate = useMemo(() => selected.reduce((sum, [itemId, value]) => { const item = sale?.items.find(x => x.id === itemId); return sum + (item ? Number(item.unitPrice) * Number(value.quantity) : 0) }, 0), [sale, selected])
  const save = async () => {
    if (!selected.length) return setError('Enter at least one return quantity.')
    if (Number(debtReduction) > estimate) return setError('Debt reduction cannot exceed the estimated return value.')
    const key = attemptKey || mutationKey()
    setAttemptKey(key)
    setBusy(true)
    setError('')
    try {
      await mobileApi.returnSale(id, { items: selected.map(([saleItemId, value]) => ({ saleItemId, quantity: Number(value.quantity).toFixed(3), restock: value.restock })), debtReductionAmount: Number(debtReduction || 0).toFixed(2), refundMethod: estimate - Number(debtReduction) > 0 ? refundMethod : undefined, reason: reason || undefined }, key)
      router.replace({ pathname: '/sale/[id]', params: { id } })
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to record return') }
    finally { setBusy(false) }
  }
  if (!sale) return <Screen title="Return products" back bottomNav={false}>{error ? <Notice message={error}/> : <Loading/>}</Screen>

  const footer = <View className="flex-row items-center gap-3.5">
    <View><Text className="text-xs text-muted">Estimated</Text><Text className="text-[22px] font-extrabold text-ink">{money(estimate)}</Text></View>
    <View className="flex-1"><PrimaryButton loading={busy} onPress={save}>Confirm return</PrimaryButton></View>
  </View>

  return <Screen title="Return products" back bottomNav={false} footer={footer}>
    <Notice tone="info" message="Choose the quantity being returned. The server calculates the exact discounted return value."/>
    <SectionTitle>Products</SectionTitle>
    <ListGroup>{sale.items.map(item => {
      const remaining = Number(item.quantity) - Number(item.returnedQuantity)
      const value = selection[item.id] ?? { quantity: '', restock: true }
      const set = (next: Partial<Selection>) => { setAttemptKey(''); setSelection(current => ({ ...current, [item.id]: { ...value, ...next } })) }
      return <View key={item.id} className="px-4 py-3.5">
        <View className="flex-row items-center gap-3">
          <View className="flex-1">
            <Text className="text-[15px] font-bold text-ink">{item.productNameSnapshot}</Text>
            <Text className="mt-0.5 text-xs text-muted">Available to return: {remaining.toFixed(3)} {item.unitSnapshot.toLowerCase()}</Text>
          </View>
          <TextInput value={value.quantity} onChangeText={quantity => set({ quantity })} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={colors.placeholder} className="h-11 w-20 rounded-xl border-[1.5px] border-line bg-canvas text-center text-[15px] font-bold text-ink"/>
        </View>
        <View className="mt-2 flex-row items-center justify-between">
          <Text className="text-[13px] text-ink-soft">Return to sellable inventory</Text>
          <Switch value={value.restock} onValueChange={restock => set({ restock })} trackColor={{ true: colors.brand }}/>
        </View>
      </View>
    })}</ListGroup>

    <SectionTitle>Financial outcome</SectionTitle>
    <Card>
      <Text className="text-[13px] leading-[19px] text-muted">Enter the amount that should reduce this customer&apos;s debt. Any remaining approved return value is recorded as an issued refund.</Text>
    </Card>
    <FormField label="Reduce customer debt" value={debtReduction} onChangeText={value => { setAttemptKey(''); setDebtReduction(value) }} keyboardType="decimal-pad"/>
    <FieldLabel>Refund method</FieldLabel>
    <Segmented options={methods} value={refundMethod} onChange={value => { setAttemptKey(''); setRefundMethod(value) }}/>
    <FormField label="Reason (optional)" value={reason} onChangeText={value => { setAttemptKey(''); setReason(value) }}/>
    <FormError message={error}/>
  </Screen>
}
