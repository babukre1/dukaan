import { router, useLocalSearchParams } from 'expo-router'
import { Check, Plus, Share2 } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Share, View } from 'react-native'
import { Card, Loading, Notice, PrimaryButton, Screen, SummaryRow } from '@/components/ui'
import { methodLabel, money } from '@/constants/design'
import { mobileApi, type Sale } from '@/lib/api'
import { Text, useLanguage } from '@/providers/language'

const receiptText = (sale: Sale, t: (value: string) => string) => [sale.shopName ?? 'DUKAANFLOW', sale.shopPhoneNumber ?? '', `Receipt: ${sale.saleNumber}`, `Date: ${new Date(sale.createdAt).toLocaleString()}`, '', ...sale.items.map(item => `${item.productNameSnapshot}  ${item.quantity} ${item.unitSnapshot.toLowerCase()}  ${money(item.lineSubtotal)}`), '', `Subtotal: ${money(sale.subtotal)}`, `Discount: ${money(sale.discountAmount)}`, `Total: ${money(sale.totalAmount)}`, `Paid: ${money(sale.paidAmount)}`, `Unpaid: ${money(sale.initialUnpaidAmount)}`, sale.customerName ? `Customer: ${sale.customerName}` : 'Customer: Walk-in', `Payment: ${sale.paymentStatus.replaceAll('_', ' ')}`, '', 'Thank you!'].filter(Boolean).map(t).join('\n')

export default function Receipt() {
  const { t } = useLanguage()
  const { id, created } = useLocalSearchParams<{ id: string; created?: string }>()
  const [sale, setSale] = useState<Sale>()
  const [error, setError] = useState('')
  useEffect(() => { mobileApi.receipt(id).then(setSale).catch(e => setError(e.message)) }, [id])
  if (!sale) return <Screen title="Receipt" back bottomNav={false}>{error ? <Notice message={error}/> : <Loading/>}</Screen>
  const isNew = created === '1'
  const share = () => Share.share({ title: `Receipt ${sale.saleNumber}`, message: receiptText(sale, t) })

  return <Screen title="Receipt" back bottomNav={false}>
    {isNew && <View className="items-center pt-2">
      <View className="h-[88px] w-[88px] items-center justify-center rounded-full border-[10px] border-brand-lime bg-brand"><Check size={34} color="#FFFFFF" strokeWidth={3}/></View>
      <Text className="mt-4 text-2xl font-extrabold text-ink">Sale saved</Text>
      <Text className="mt-1 text-sm text-muted">{sale.saleNumber} · {new Date(sale.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</Text>
    </View>}

    <Card className={`${isNew ? 'mt-5' : ''} rounded-[22px] p-5`}>
      <Text className="text-center text-[17px] font-extrabold text-ink">{sale.shopName ?? 'DUKAANFLOW'}</Text>
      {sale.shopPhoneNumber && <Text className="mt-0.5 text-center text-xs text-muted">{sale.shopPhoneNumber}</Text>}
      {!isNew && <Text className="mt-2 text-center text-xs text-muted">{sale.saleNumber} · {new Date(sale.createdAt).toLocaleString()}</Text>}
      <View className="my-3.5 border-t-[1.5px] border-dashed border-line"/>
      {sale.items.map(item => <View key={item.id} className="flex-row py-1.5">
        <View className="flex-1"><Text className="text-sm font-bold text-ink">{item.productNameSnapshot}</Text><Text className="mt-0.5 text-xs text-muted">{item.quantity} {item.unitSnapshot.toLowerCase()} × {money(item.unitPrice)}</Text></View>
        <Text className="text-sm font-bold text-ink">{money(item.lineSubtotal)}</Text>
      </View>)}
      <View className="my-2.5 border-t-[1.5px] border-dashed border-line"/>
      <SummaryRow label="Subtotal" value={money(sale.subtotal)}/>
      <SummaryRow label="Discount" value={money(sale.discountAmount)}/>
      <SummaryRow label="Paid" value={money(sale.paidAmount)} positive={Number(sale.paidAmount) > 0}/>
      <SummaryRow label="Unpaid" value={money(sale.initialUnpaidAmount)} danger={Number(sale.initialUnpaidAmount) > 0}/>
      <SummaryRow label="Total" value={money(sale.totalAmount)} strong/>
      <Text className="mt-3 text-xs text-muted">Customer: {sale.customerName ?? 'Walk-in'}</Text>
      <Text className="mt-0.5 text-xs text-muted">Payment: {sale.paymentStatus.replaceAll('_', ' ')}{sale.paymentMethod ? ` · ${methodLabel(sale.paymentMethod)}` : ''}</Text>
      <Text className="mt-4 text-center text-[13px] font-bold text-brand">Thank you!</Text>
    </Card>

    <PrimaryButton className="mt-5" icon={Share2} onPress={share}>Share receipt</PrimaryButton>
    {isNew && <View className="mt-2.5 flex-row gap-2.5">
      <PrimaryButton className="flex-1" variant="secondary" icon={Plus} onPress={() => router.replace('/create-sale')}>New sale</PrimaryButton>
      <PrimaryButton className="flex-1" variant="outline" onPress={() => router.replace('/')}>Done</PrimaryButton>
    </View>}
  </Screen>
}
