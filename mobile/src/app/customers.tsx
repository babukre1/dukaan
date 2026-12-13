import { router } from 'expo-router'
import { Users } from 'lucide-react-native'
import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import { Avatar, Badge, EmptyState, HeaderAction, ListGroup, ListRow, Loading, Notice, PrimaryButton, Screen, SearchBar, Segmented } from '@/components/ui'
import { money } from '@/constants/design'
import { mobileApi, type Customer } from '@/lib/api'
import { Text } from '@/providers/language'

type Filter = 'all' | 'debt' | 'cleared'
const filters = [{ value: 'all', label: 'All' }, { value: 'debt', label: 'Has debt' }, { value: 'cleared', label: 'Cleared' }] as const

export default function CustomersScreen() {
  const [items, setItems] = useState<Customer[]>([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try { setItems((await mobileApi.customers(`?limit=100&balance=${filter}&search=${encodeURIComponent(search)}`)).items) }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to load customers') }
    finally { setLoading(false) }
  }, [filter, search])
  useEffect(() => { const timer = setTimeout(load, 250); return () => clearTimeout(timer) }, [load])

  return <Screen title="Customers" action={<HeaderAction label="Add" onPress={() => router.push('/add-customer')}/>}>
    <SearchBar value={search} onChangeText={setSearch} placeholder="Search by name or phone"/>
    <Segmented className="mb-4 mt-3.5" options={filters} value={filter} onChange={setFilter}/>
    {loading ? <Loading/> : error ? <Notice message={error}/> : items.length === 0
      ? <EmptyState icon={Users} title="No customers found." action={<PrimaryButton onPress={() => router.push('/add-customer')}>Add customer</PrimaryButton>}/>
      : <ListGroup>{items.map(c => {
        const owes = Number(c.outstandingBalance) > 0
        return <ListRow key={c.id} chevron={false} onPress={() => router.push({ pathname: '/customer/[id]', params: { id: c.id } })}
          leading={<Avatar name={c.fullName}/>} title={c.fullName} subtitle={c.phoneNumber ?? 'No phone number'}
          trailing={owes
            ? <View className="items-end"><Text className="text-[15px] font-bold text-danger">{money(c.outstandingBalance)}</Text><Text className="mt-0.5 text-xs text-muted">Outstanding debt</Text></View>
            : <Badge color="gray">Cleared</Badge>}/>
      })}</ListGroup>}
  </Screen>
}
