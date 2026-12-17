import { router } from 'expo-router'
import { Users } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { View } from 'react-native'
import { Avatar, Badge, EmptyState, HeaderAction, ListGroup, ListRow, Loading, LoadMore, Notice, PrimaryButton, Screen, SearchBar, Segmented } from '@/components/ui'
import { money } from '@/constants/design'
import { mobileApi } from '@/lib/api'
import { PAGE_SIZE, usePagedList } from '@/lib/use-paged-list'
import { Text } from '@/providers/language'

type Filter = 'all' | 'debt' | 'cleared'
const filters = [{ value: 'all', label: 'All' }, { value: 'debt', label: 'Has debt' }, { value: 'cleared', label: 'Cleared' }] as const

export default function CustomersScreen() {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const fetchPage = useCallback((page: number) => mobileApi.customers(`?page=${page}&limit=${PAGE_SIZE}&balance=${filter}&search=${encodeURIComponent(search)}`), [filter, search])
  const { items, loading, error, hasMore, loadingMore, moreError, loadMore } = usePagedList(fetchPage, 'Unable to load customers')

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
    {!loading && !error ? <LoadMore hasMore={hasMore} loading={loadingMore} error={moreError} onPress={loadMore}/> : null}
  </Screen>
}
