import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { ArrowDownLeft, ArrowUpRight, History, Phone, Plus, WalletCards } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { Linking, View } from 'react-native'
import { Avatar, EmptyState, IconButton, IconTile, ListGroup, ListRow, Loading, Notice, PrimaryButton, Screen, SectionTitle } from '@/components/ui'
import { colors, money } from '@/constants/design'
import { mobileApi, type Customer, type DebtEntry } from '@/lib/api'
import { Text } from '@/providers/language'

export default function CustomerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const [customer, setCustomer] = useState<Customer>()
  const [entries, setEntries] = useState<DebtEntry[]>([])
  const [error, setError] = useState('')
  const load = useCallback(() => {
    if (!id) return
    Promise.all([mobileApi.customer(id), mobileApi.debtEntries(id)])
      .then(([c, e]) => { setCustomer(c); setEntries(e.items); setError('') })
      .catch(e => setError(e.message))
  }, [id])
  useFocusEffect(useCallback(() => { load() }, [load]))

  if (!customer) return <Screen title="Customer" back bottomNav={false}>{error ? <Notice message={error}/> : <Loading/>}</Screen>
  const phone = customer.phoneNumber
  return <Screen title="Customer" back bottomNav={false}
    action={phone ? <IconButton icon={Phone} label="Call" color={colors.brand} onPress={() => void Linking.openURL(`tel:${phone.replace(/\s/g, '')}`)}/> : undefined}>
    <View className="mt-2 items-center">
      <Avatar name={customer.fullName} large/>
      <Text className="mt-2.5 text-center text-[22px] font-extrabold text-ink">{customer.fullName}</Text>
      <Text className="mt-1 text-sm text-muted">{phone ?? 'No phone number'}</Text>
    </View>

    <View className="mt-[18px] overflow-hidden rounded-[26px] bg-brand-deep px-5 py-[18px]">
      <View className="absolute -right-12 -top-14 h-44 w-44 rounded-full bg-[rgba(185,242,124,0.10)]"/>
      <Text className="text-[13px] text-[rgba(255,255,255,0.75)]">Outstanding debt</Text>
      <Text className="mt-1 text-[32px] font-extrabold text-white" numberOfLines={1} adjustsFontSizeToFit>{money(customer.outstandingBalance)}</Text>
      <View className="mt-1.5 flex-row gap-1.5"><Text className="text-[13px] text-[rgba(255,255,255,0.75)]">Total paid</Text><Text className="text-[13px] font-bold text-accent">{money(customer.totalPaid ?? 0)}</Text></View>
    </View>

    <View className="mt-3.5 flex-row gap-2.5">
      <PrimaryButton className="flex-1" icon={WalletCards} onPress={() => router.push({ pathname: '/receive-payment', params: { id } })}>Receive payment</PrimaryButton>
      <PrimaryButton className="flex-1" variant="secondary" icon={Plus} onPress={() => router.push({ pathname: '/add-debt', params: { id } })}>Add debt</PrimaryButton>
    </View>

    <SectionTitle>Transaction history</SectionTitle>
    {entries.length === 0 ? <EmptyState icon={History} title="No transactions yet."/> : <ListGroup>{entries.map(e => {
      const payment = Number(e.amount) < 0
      return <ListRow key={e.id}
        leading={<IconTile icon={payment ? ArrowDownLeft : ArrowUpRight} tone={payment ? 'brand' : 'danger'} size={40}/>}
        title={e.type.replaceAll('_', ' ')}
        subtitle={`${new Date(e.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}${e.description ? ` · ${e.description}` : ''}`}
        trailing={<Text className={`text-[15px] font-bold ${payment ? 'text-brand' : 'text-danger'}`}>{Number(e.amount) > 0 ? '+' : ''}{money(e.amount)}</Text>}/>
    })}</ListGroup>}
  </Screen>
}
