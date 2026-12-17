import { useFocusEffect } from 'expo-router'
import { Clock, Trash2 } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { View } from 'react-native'
import { FormError, FormField } from '@/components/forms'
import { Card, IconTile, Loading, Notice, PrimaryButton, Screen } from '@/components/ui'
import { openLegalPage } from '@/constants/legal'
import { mobileApi, type DeletionRequest } from '@/lib/api'
import { Text, useTranslatedAlert } from '@/providers/language'

export default function DeleteAccount() {
  const Alert = useTranslatedAlert()
  const [request, setRequest] = useState<DeletionRequest>(null)
  const [loading, setLoading] = useState(true)
  const [password, setPassword] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useFocusEffect(useCallback(() => {
    mobileApi.deletionRequest().then(setRequest).catch(e => setError(e.message)).finally(() => setLoading(false))
  }, []))

  async function submit() {
    if (!password) { setError('Enter your password to confirm.'); return }
    setBusy(true); setError('')
    try { setRequest(await mobileApi.requestDeletion(password, reason)); setPassword('') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not send the request') }
    finally { setBusy(false) }
  }

  function confirmSubmit() {
    Alert.alert('Delete account?', 'Your shop and all of its data will be permanently erased. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Request deletion', style: 'destructive', onPress: () => void submit() },
    ])
  }

  async function cancel() {
    setBusy(true); setError('')
    try { await mobileApi.cancelDeletion(); setRequest(null) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not cancel the request') }
    finally { setBusy(false) }
  }

  if (loading) return <Screen title="Delete account" back bottomNav={false}><Loading/></Screen>

  if (request?.status === 'PENDING') {
    return <Screen title="Delete account" back bottomNav={false}
      footer={<PrimaryButton variant="secondary" loading={busy} onPress={cancel}>Cancel deletion request</PrimaryButton>}>
      <Card className="flex-row items-start gap-3.5">
        <IconTile icon={Clock} tone="amber"/>
        <View className="flex-1">
          <Text className="text-[15px] font-extrabold text-ink">Deletion requested</Text>
          <Text className="mt-1 text-[13px] leading-[19px] text-muted">{`Requested on ${new Date(request.createdAt).toLocaleDateString()}.`}</Text>
          <Text className="mt-1 text-[13px] leading-[19px] text-muted">Your shop and all of its data will be erased within 30 days. You can keep using the app until then.</Text>
        </View>
      </Card>
      <FormError message={error}/>
    </Screen>
  }

  return <Screen title="Delete account" back bottomNav={false}
    footer={<PrimaryButton variant="danger" icon={Trash2} loading={busy} onPress={confirmSubmit}>Request deletion</PrimaryButton>}>
    <Notice tone="info" message="This permanently erases your shop: customers, debts, products, stock, sales, receipts and expenses. Your login stops working."/>
    <Text className="mt-4 text-[13px] leading-[19px] text-muted">We erase everything within 30 days of your request. Export or write down anything you need to keep first.</Text>
    <Text className="mt-2 text-[13px] font-semibold text-brand" onPress={() => void openLegalPage('privacy')}>Read the privacy policy</Text>
    <FormField label="Password" secureTextEntry value={password} onChangeText={setPassword} autoComplete="current-password" hint="Enter your password to confirm it's you."/>
    <FormField label="Reason (optional)" value={reason} onChangeText={setReason} multiline/>
    <FormError message={error}/>
  </Screen>
}
