import { router } from 'expo-router'
import { useState } from 'react'
import { FormError, FormField } from '@/components/forms'
import { PrimaryButton, Screen } from '@/components/ui'
import { mobileApi } from '@/lib/api'

export default function AddCustomer() {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [notes, setNotes] = useState('')
  const [opening, setOpening] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function save() {
    if (!name.trim()) return setError('Full name is required')
    setBusy(true)
    try {
      await mobileApi.createCustomer({ fullName: name, phoneNumber: phone || undefined, address: address || undefined, notes: notes || undefined, openingBalance: opening || undefined })
      router.back()
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to create customer') }
    finally { setBusy(false) }
  }
  return <Screen title="Add customer" back bottomNav={false} footer={<PrimaryButton loading={busy} onPress={save}>Create customer</PrimaryButton>}>
    <FormField label="Full name" value={name} onChangeText={setName} autoFocus/>
    <FormField label="Phone number (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+252..."/>
    <FormField label="Address (optional)" value={address} onChangeText={setAddress}/>
    <FormField label="Notes (optional)" value={notes} onChangeText={setNotes} multiline/>
    <FormField label="Existing debt (optional)" value={opening} onChangeText={setOpening} keyboardType="decimal-pad" placeholder="0.00"/>
    <FormError message={error}/>
  </Screen>
}
