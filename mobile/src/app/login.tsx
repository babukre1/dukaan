import { router } from 'expo-router'
import { Eye, EyeOff, Store } from 'lucide-react-native'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaView as NativeSafeAreaView } from 'react-native-safe-area-context'
import { withUniwind } from 'uniwind'
import { FormError, FormField } from '@/components/forms'
import { PrimaryButton } from '@/components/ui'
import { colors, shadow } from '@/constants/design'
import { openLegalPage } from '@/constants/legal'
import { useAuth } from '@/providers/auth'
import { Text } from '@/providers/language'

const SafeAreaView = withUniwind(NativeSafeAreaView)

export default function Login() {
  const { login } = useAuth()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    setBusy(true)
    setError('')
    try {
      const session = await login(phone, password)
      if (session.user.platformRole !== 'OWNER') throw new Error('Use the admin portal for administrator accounts.')
      router.replace(session.user.mustChangePassword ? '/change-password' : '/')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Login failed')
    } finally {
      setBusy(false)
    }
  }

  return <View className="flex-1 bg-canvas">
    <View className="absolute inset-x-0 top-0 h-[400px] overflow-hidden bg-brand-deep">
      <View className="absolute -right-20 -top-16 h-[280px] w-[280px] rounded-full bg-[rgba(185,242,124,0.10)]"/>
      <View className="absolute -bottom-10 -left-16 h-[200px] w-[200px] rounded-full bg-[rgba(185,242,124,0.07)]"/>
    </View>
    <SafeAreaView className="flex-1">
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerClassName="flex-grow px-5 pb-8" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View className="items-center pt-14">
            <View className="h-[72px] w-[72px] items-center justify-center rounded-3xl bg-accent"><Store size={34} color={colors.brandDeep}/></View>
            <Text className="mt-4 text-[30px] font-extrabold text-white">DukaanFlow</Text>
            <Text className="mt-1.5 text-center text-[15px] text-[rgba(255,255,255,0.75)]">Small shop management for shop owners</Text>
          </View>
          <View className="mt-12 rounded-[28px] bg-surface px-5 py-6" style={shadow.card}>
            <Text className="text-xl font-extrabold text-ink">Log in</Text>
            <FormField label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoCapitalize="none" autoComplete="tel" placeholder="+252 61 0000000"/>
            <FormField label="Password" value={password} onChangeText={setPassword} secureTextEntry={!visible} autoComplete="current-password" onSubmitEditing={submit}
              trailing={<Pressable accessibilityRole="button" accessibilityLabel={visible ? 'Hide password' : 'Show password'} hitSlop={8} onPress={() => setVisible(v => !v)} className="h-[52px] w-12 items-center justify-center">
                {visible ? <EyeOff size={20} color={colors.muted}/> : <Eye size={20} color={colors.muted}/>}
              </Pressable>}/>
            <FormError message={error}/>
            <PrimaryButton className="mt-6" loading={busy} onPress={submit}>Log in</PrimaryButton>
          </View>
          <View className="mt-6 flex-row justify-center gap-5">
            <Pressable accessibilityRole="link" hitSlop={8} onPress={() => void openLegalPage('privacy')}><Text className="text-[13px] font-semibold text-muted">Privacy policy</Text></Pressable>
            <Pressable accessibilityRole="link" hitSlop={8} onPress={() => void openLegalPage('terms')}><Text className="text-[13px] font-semibold text-muted">Terms of service</Text></Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </View>
}
