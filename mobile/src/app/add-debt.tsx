import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { FormError, FormField } from '@/components/forms'
import { PrimaryButton, Screen, SummaryRow } from '@/components/ui'
import { money } from '@/constants/design'
import { mobileApi } from '@/lib/api'

export default function AddDebt() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true)
    try { await mobileApi.addDebt(id!, { amount, description: description || undefined }); router.back() }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to add debt') }
    finally { setBusy(false) }
  }
  return <Screen title="Add debt" back bottomNav={false} footer={<PrimaryButton loading={busy} onPress={Number(amount) ? save : undefined}>Record debt</PrimaryButton>}>
    <FormField label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" autoFocus/>
    <FormField label="Description (optional)" value={description} onChangeText={setDescription}/>
    {!!Number(amount) && <SummaryRow label="Debt to add" value={money(amount)} danger/>}
    <FormError message={error}/>
  </Screen>
}
