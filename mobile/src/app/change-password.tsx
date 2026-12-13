import { router } from 'expo-router'
import { KeyRound } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { FormError, FormField } from '@/components/forms'
import { Card, IconTile, PrimaryButton, Screen } from '@/components/ui'
import { mobileApi } from '@/lib/api'
import { useAuth } from '@/providers/auth'
import { Text } from '@/providers/language'

export default function ChangePassword() {
  const { logout } = useAuth()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save() {
    if (next.length < 8 || !/[A-Za-z]/.test(next) || !/\d/.test(next)) {
      setError('Password must be at least 8 characters and include a letter and a number')
      return
    }
    setBusy(true)
    setError('')
    try {
      await mobileApi.changePassword(current, next)
      await logout()
      router.replace('/login')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not change password')
    } finally {
      setBusy(false)
    }
  }

  return <Screen title="Change password" bottomNav={false} footer={<PrimaryButton loading={busy} onPress={save}>Change password</PrimaryButton>}>
    <Card className="flex-row items-start gap-3.5">
      <IconTile icon={KeyRound}/>
      <View className="flex-1">
        <Text className="text-[15px] font-extrabold text-ink">Create your private password</Text>
        <Text className="mt-1 text-[13px] leading-[19px] text-muted">For security, the temporary password must be changed before using the app.</Text>
      </View>
    </Card>
    <FormField label="Temporary password" secureTextEntry value={current} onChangeText={setCurrent}/>
    <FormField label="New password" secureTextEntry value={next} onChangeText={setNext} hint="At least 8 characters with a letter and a number."/>
    <FormError message={error}/>
  </Screen>
}
