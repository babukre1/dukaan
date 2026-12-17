import { router } from 'expo-router'
import { CalendarDays, FileText, KeyRound, LogOut, ShieldCheck, Trash2 } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { FieldLabel } from '@/components/forms'
import { Avatar, Badge, Card, IconTile, ListGroup, ListRow, Screen, Segmented } from '@/components/ui'
import { openLegalPage } from '@/constants/legal'
import { mobileApi, type Subscription } from '@/lib/api'
import { useAuth } from '@/providers/auth'
import { Text, useLanguage } from '@/providers/language'

const languages = [{ value: 'en', label: 'English' }, { value: 'so', label: 'Soomaali' }] as const

export default function Settings() {
  const { profile, logout } = useAuth()
  const { language, setLanguage } = useLanguage()
  const [subscription, setSubscription] = useState<Subscription>(null)
  useEffect(() => { mobileApi.subscription().then(setSubscription).catch(() => undefined) }, [])
  async function signOut() { await logout(); router.replace('/login') }
  const active = subscription?.effectiveStatus === 'ACTIVE' || subscription?.effectiveStatus === 'TRIAL'

  return <Screen title="Settings" back bottomNav={false}>
    <Card className="flex-row items-center gap-3.5">
      <Avatar name={profile?.fullName ?? profile?.shopName ?? 'D'}/>
      <View className="flex-1">
        <Text className="text-[17px] font-bold text-ink" numberOfLines={1}>{profile?.shopName ?? 'DukaanFlow'}</Text>
        <Text className="mt-0.5 text-[13px] text-muted" numberOfLines={1}>{[profile?.fullName, profile?.phoneNumber].filter(Boolean).join(' · ')}</Text>
      </View>
    </Card>

    <FieldLabel>Language</FieldLabel>
    <Segmented options={languages} value={language} onChange={setLanguage}/>

    <FieldLabel>Subscription status</FieldLabel>
    <Card className="flex-row items-center gap-3.5">
      <IconTile icon={CalendarDays} tone={subscription ? (active ? 'brand' : 'amber') : 'neutral'}/>
      <View className="flex-1">
        <Text className="text-[15px] font-bold text-ink">{subscription ? subscription.planName : 'Not assigned'}</Text>
        {subscription && <Text className="mt-0.5 text-[13px] text-muted">Until {new Date(subscription.expiresAt).toLocaleDateString()}</Text>}
      </View>
      {subscription && <Badge color={active ? 'green' : 'yellow'}>{subscription.effectiveStatus}</Badge>}
    </Card>

    <ListGroup className="mt-6">
      <ListRow leading={<IconTile icon={KeyRound} tone="neutral" size={40}/>} title="Change password" onPress={() => router.push('/change-password')}/>
    </ListGroup>
    <ListGroup className="mt-3">
      <ListRow leading={<IconTile icon={ShieldCheck} tone="neutral" size={40}/>} title="Privacy policy" onPress={() => void openLegalPage('privacy')}/>
      <ListRow leading={<IconTile icon={FileText} tone="neutral" size={40}/>} title="Terms of service" onPress={() => void openLegalPage('terms')}/>
    </ListGroup>
    <ListGroup className="mt-3">
      <ListRow leading={<IconTile icon={LogOut} tone="danger" size={40}/>} title="Log out" danger chevron={false} onPress={signOut}/>
      <ListRow leading={<IconTile icon={Trash2} tone="danger" size={40}/>} title="Delete account" danger onPress={() => router.push('/delete-account')}/>
    </ListGroup>
  </Screen>
}
