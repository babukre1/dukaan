import { captureError, withMonitoring } from '@/lib/monitoring'
import { LanguageProvider } from '@/providers/language'
import '../../global.css'
import { Stack, type ErrorBoundaryProps } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { ActivityIndicator, View } from 'react-native'
import { AuthProvider, useAuth } from '@/providers/auth'
import { colors } from '@/constants/design'
import { EmptyState, PrimaryButton } from '@/components/ui'
import { TriangleAlert, WifiOff } from 'lucide-react-native'
import { useEffect } from 'react'

function Navigation(){const{session,loading,offline,restore}=useAuth();if(loading)return <View className="flex-1 items-center justify-center bg-canvas"><ActivityIndicator size="large" color={colors.brand}/></View>;if(offline&&!session)return <View className="flex-1 items-center justify-center bg-canvas"><EmptyState icon={WifiOff} title="Can't reach DukaanFlow" message="Check your internet connection and try again." action={<PrimaryButton onPress={restore}>Try again</PrimaryButton>}/></View>;return <Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:colors.background}}}><Stack.Protected guard={!session}><Stack.Screen name="login"/></Stack.Protected><Stack.Protected guard={!!session} redirectTo="/login"><Stack.Screen name="index"/><Stack.Screen name="change-password"/><Stack.Screen name="settings"/><Stack.Screen name="delete-account"/><Stack.Screen name="more"/><Stack.Screen name="expenses/index"/><Stack.Screen name="expenses/edit"/><Stack.Screen name="expenses/[id]"/><Stack.Screen name="expenses/categories"/><Stack.Screen name="customers"/><Stack.Screen name="add-customer"/><Stack.Screen name="customer/[id]"/><Stack.Screen name="add-debt"/><Stack.Screen name="receive-payment"/><Stack.Screen name="sales"/><Stack.Screen name="create-sale"/><Stack.Screen name="sale/[id]"/><Stack.Screen name="sale/receipt"/><Stack.Screen name="sale/return"/><Stack.Screen name="products"/><Stack.Screen name="add-product"/><Stack.Screen name="product/[id]"/><Stack.Screen name="receive-stock"/><Stack.Screen name="adjust-stock"/><Stack.Screen name="stock-history"/></Stack.Protected></Stack>}
// A screen that crashes while rendering lands here instead of leaving a blank
// app. React Native reports render errors outside the global handler that
// Sentry listens on, so this boundary reports them itself.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => { captureError(error) }, [error])
  return <LanguageProvider><View className="flex-1 items-center justify-center bg-canvas">
    <EmptyState icon={TriangleAlert} title="Something went wrong" message="Try again. If it keeps happening, contact support." action={<PrimaryButton onPress={() => void retry()}>Try again</PrimaryButton>}/>
  </View></LanguageProvider>
}

function RootLayout(){return <LanguageProvider><AuthProvider><StatusBar style="dark"/><Navigation/></AuthProvider></LanguageProvider>}
export default withMonitoring(RootLayout)
