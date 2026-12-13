import { router } from 'expo-router'
import { PrimaryButton, Screen } from '@/components/ui'
import { View } from 'react-native'

export default function More() {
  return <Screen title="More">
    <View className="gap-3">
      <PrimaryButton onPress={() => router.push('/expenses')}>Expenses</PrimaryButton>
      <PrimaryButton outline onPress={() => router.push('/settings')}>Settings</PrimaryButton>
    </View>
  </Screen>
}

