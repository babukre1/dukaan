import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { FormError, FormField } from '@/components/forms'
import { InfoCard, PrimaryButton, Screen, SummaryRow } from '@/components/ui'
import { mobileApi, type Product } from '@/lib/api'

export default function ReceiveStock() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const [p, setP] = useState<Product>()
  const [quantity, setQuantity] = useState('')
  const [cost, setCost] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (id) mobileApi.product(id).then(setP).catch(e => setError(e.message)) }, [id])
  async function save() {
    setBusy(true)
    try { await mobileApi.receiveStock(id!, { quantity, unitCost: cost || undefined, note: note || undefined }); router.back() }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to receive stock') }
    finally { setBusy(false) }
  }
  return <Screen title="Receive stock" back bottomNav={false} footer={<PrimaryButton loading={busy} onPress={Number(quantity) ? save : undefined}>Receive stock</PrimaryButton>}>
    <InfoCard label="Current stock" value={`${p?.quantity ?? '—'} ${p?.unit.toLowerCase() ?? ''}`} hint={p?.name}/>
    <FormField label="Quantity to add" value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" placeholder="0" autoFocus/>
    <FormField label="Unit cost (optional)" value={cost} onChangeText={setCost} keyboardType="decimal-pad" placeholder="0.00"/>
    <FormField label="Note (optional)" value={note} onChangeText={setNote}/>
    {p && !!Number(quantity) && <SummaryRow label="Expected stock" value={`${Number(p.quantity) + Number(quantity)} ${p.unit.toLowerCase()}`} positive/>}
    <FormError message={error}/>
  </Screen>
}
