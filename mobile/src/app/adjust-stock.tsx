import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { FormError, FormField } from '@/components/forms'
import { InfoCard, PrimaryButton, Screen, SummaryRow } from '@/components/ui'
import { mobileApi, type Product } from '@/lib/api'

export default function AdjustStock() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const [p, setP] = useState<Product>()
  const [actual, setActual] = useState('')
  const [reason, setReason] = useState('PHYSICAL_COUNT')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (id) mobileApi.product(id).then(v => { setP(v); setActual(v.quantity) }).catch(e => setError(e.message)) }, [id])
  async function save() {
    if (!p) return
    setBusy(true)
    try {
      await mobileApi.adjustStock(id!, { actualQuantity: actual, expectedQuantity: p.quantity, reason: reason.toUpperCase(), note: note || undefined })
      router.back()
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to adjust stock') }
    finally { setBusy(false) }
  }
  const difference = p && actual ? Number(actual) - Number(p.quantity) : 0
  return <Screen title="Adjust stock" back bottomNav={false} footer={<PrimaryButton loading={busy} onPress={actual === '' ? undefined : save}>Confirm adjustment</PrimaryButton>}>
    <InfoCard label="Current stock" value={`${p?.quantity ?? '—'} ${p?.unit.toLowerCase() ?? ''}`} hint={p?.name}/>
    <FormField label="Actual counted quantity" value={actual} onChangeText={setActual} keyboardType="decimal-pad"/>
    <FormField label="Reason" value={reason} onChangeText={setReason} autoCapitalize="characters"/>
    <FormField label="Note (optional)" value={note} onChangeText={setNote}/>
    {p && actual !== '' && <SummaryRow label="Difference" value={`${difference > 0 ? '+' : ''}${difference} ${p.unit.toLowerCase()}`} danger={difference < 0} positive={difference > 0}/>}
    <FormError message={error}/>
  </Screen>
}
