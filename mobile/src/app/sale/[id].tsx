import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { RotateCcw, Share2, XCircle } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { View } from 'react-native'
import { Badge, Card, ListGroup, ListRow, Loading, Notice, PrimaryButton, Screen, SectionTitle, SummaryRow } from '@/components/ui'
import { money } from '@/constants/design'
import { mobileApi, mutationKey, type Sale } from '@/lib/api'
import { Text, useTranslatedAlert } from '@/providers/language'

export default function SaleDetails() {
  const Alert = useTranslatedAlert()
  const { id } = useLocalSearchParams<{ id: string }>()
  const [sale, setSale] = useState<Sale>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => { mobileApi.sale(id).then(setSale).catch(e => setError(e.message)) }, [id])
  useFocusEffect(load)
  const voidSale = () => Alert.alert('Void this sale?', Number(sale?.paidAmount) > 0 ? 'Only continue after the paid amount has actually been refunded. Inventory and debt records will be reversed.' : 'Inventory and debt records will be reversed.', [{ text: 'Cancel', style: 'cancel' }, {
    text: 'Void sale', style: 'destructive', onPress: async () => {
      setBusy(true)
      try { setSale(await mobileApi.voidSale(id, { reason: 'Sale voided by shop owner', refundIssued: Number(sale?.paidAmount) > 0 }, mutationKey())) }
      catch (e) { setError(e instanceof Error ? e.message : 'Unable to void sale') }
      finally { setBusy(false) }
    },
  }])
  if (!sale) return <Screen title="Sale" back bottomNav={false}>{error ? <Notice message={error}/> : <Loading/>}</Screen>

  return <Screen title={sale.saleNumber} back bottomNav={false}>
    <Card className="p-5">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text className="text-[13px] text-muted">Total</Text>
          <Text className={`mt-1 text-[30px] font-extrabold ${sale.status === 'VOIDED' ? 'text-muted line-through' : 'text-ink'}`}>{money(sale.totalAmount)}</Text>
        </View>
        <Badge color={sale.status === 'VOIDED' ? 'red' : sale.paymentStatus === 'PAID' ? 'green' : 'yellow'}>{sale.status.replaceAll('_', ' ')}</Badge>
      </View>
      <View className="my-3.5 h-px bg-divider"/>
      <Text className="text-[15px] font-bold text-ink">{sale.customerName ?? 'Walk-in customer'}</Text>
      <Text className="mt-0.5 text-[13px] text-muted">{new Date(sale.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</Text>
    </Card>

    <SectionTitle>Items</SectionTitle>
    <ListGroup>{sale.items.map(item => <ListRow key={item.id} title={item.productNameSnapshot}
      subtitle={`${item.quantity} ${item.unitSnapshot.toLowerCase()} × ${money(item.unitPrice)}${Number(item.returnedQuantity) > 0 ? ` · returned ${item.returnedQuantity}` : ''}`}
      trailing={<Text className="text-[15px] font-bold text-ink">{money(item.lineSubtotal)}</Text>}/>)}</ListGroup>

    <Card className="mt-4 px-[18px]">
      <SummaryRow label="Subtotal" value={money(sale.subtotal)}/>
      <SummaryRow label="Discount" value={money(sale.discountAmount)}/>
      <SummaryRow label="Paid at sale" value={money(sale.paidAmount)} positive={Number(sale.paidAmount) > 0}/>
      <SummaryRow label="Initial unpaid" value={money(sale.initialUnpaidAmount)} danger={Number(sale.initialUnpaidAmount) > 0}/>
      <SummaryRow label="Total" value={money(sale.totalAmount)} strong/>
    </Card>

    {sale.returns.length > 0 && <>
      <SectionTitle>Returns</SectionTitle>
      <ListGroup>{sale.returns.map(item => <ListRow key={item.id} title={`Return #${item.returnNumber} · ${money(item.totalAmount)}`}
        subtitle={`Debt reduced ${money(item.debtReductionAmount)} · Refunded ${money(item.refundAmount)}`}/>)}</ListGroup>
    </>}

    <View className="mt-6 gap-2.5">
      <PrimaryButton icon={Share2} onPress={() => router.push({ pathname: '/sale/receipt', params: { id: sale.id } })}>View and share receipt</PrimaryButton>
      {sale.status !== 'VOIDED' && sale.status !== 'RETURNED' && <PrimaryButton variant="secondary" icon={RotateCcw} onPress={() => router.push({ pathname: '/sale/return', params: { id: sale.id } })}>Return products</PrimaryButton>}
      {sale.status === 'COMPLETED' && <PrimaryButton variant="danger" icon={XCircle} loading={busy} onPress={voidSale}>Void sale</PrimaryButton>}
    </View>
    <Notice message={error} className="mt-3"/>
  </Screen>
}
