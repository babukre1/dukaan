import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { FieldLabel, FormError, FormField } from '@/components/forms'
import { InfoCard, PrimaryButton, Screen, Segmented, SummaryRow } from '@/components/ui'
import { methodLabels, money } from '@/constants/design'
import { mobileApi, type Customer } from '@/lib/api'

type Method = 'CASH' | 'MOBILE_MONEY' | 'OTHER'
const methods = (['CASH', 'MOBILE_MONEY', 'OTHER'] as const).map(value => ({ value, label: methodLabels[value] }))

export default function ReceivePayment() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const [c, setC] = useState<Customer>()
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<Method>('CASH')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (id) mobileApi.customer(id).then(setC).catch(e => setError(e.message)) }, [id])
  async function save() {
    setBusy(true)
    try { await mobileApi.receivePayment(id!, { amount, method, reference: reference || undefined, notes: notes || undefined }); router.back() }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to record payment') }
    finally { setBusy(false) }
  }
  return <Screen title="Receive payment" back bottomNav={false} footer={<PrimaryButton loading={busy} onPress={Number(amount) ? save : undefined}>Receive payment</PrimaryButton>}>
    <InfoCard label="Outstanding debt" value={money(c?.outstandingBalance ?? 0)} hint={c?.fullName} tone="danger"/>
    <FormField label="Payment amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" autoFocus/>
    <FieldLabel>Payment method</FieldLabel>
    <Segmented options={methods} value={method} onChange={setMethod}/>
    <FormField label="Reference (optional)" value={reference} onChangeText={setReference}/>
    <FormField label="Note (optional)" value={notes} onChangeText={setNotes}/>
    {!!Number(amount) && c && <SummaryRow label="Remaining" value={money(Math.max(0, Number(c.outstandingBalance) - Number(amount)))}/>}
    <FormError message={error}/>
  </Screen>
}
