import { router } from 'expo-router'
import { Package } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { View } from 'react-native'
import { Badge, Chips, EmptyState, HeaderAction, ListGroup, ListRow, Loading, LoadMore, Notice, PrimaryButton, Screen, SearchBar } from '@/components/ui'
import { money } from '@/constants/design'
import { mobileApi } from '@/lib/api'
import { PAGE_SIZE, usePagedList } from '@/lib/use-paged-list'
import { Text } from '@/providers/language'

type Stock = 'all' | 'low' | 'out'
const filters = [{ value: 'all', label: 'All' }, { value: 'low', label: 'Low stock' }, { value: 'out', label: 'Out of stock' }] as const
const tile = {
  IN_STOCK: ['bg-brand-soft', 'text-brand'],
  LOW_STOCK: ['bg-amber-soft', 'text-amber'],
  OUT_OF_STOCK: ['bg-danger-soft', 'text-danger'],
} as const

export default function Products() {
  const [search, setSearch] = useState('')
  const [stock, setStock] = useState<Stock>('all')
  const fetchPage = useCallback((page: number) => mobileApi.products(`?page=${page}&limit=${PAGE_SIZE}&stock=${stock}&search=${encodeURIComponent(search)}`), [search, stock])
  const { items, loading, error, hasMore, loadingMore, moreError, loadMore } = usePagedList(fetchPage, 'Unable to load products')

  return <Screen title="Products" action={<HeaderAction label="Add" onPress={() => router.push('/add-product')}/>}>
    <SearchBar value={search} onChangeText={setSearch} placeholder="Search products"/>
    <Chips className="mb-4 mt-3.5" options={filters} value={stock} onChange={setStock}/>
    {loading ? <Loading/> : error ? <Notice message={error}/> : items.length === 0
      ? <EmptyState icon={Package} title="No products found." action={<PrimaryButton onPress={() => router.push('/add-product')}>Add product</PrimaryButton>}/>
      : <ListGroup>{items.map(p => {
        const [bg, fg] = tile[p.stockStatus as keyof typeof tile] ?? tile.IN_STOCK
        return <ListRow key={p.id} onPress={() => router.push({ pathname: '/product/[id]', params: { id: p.id } })}
          leading={<View className={`h-11 w-11 items-center justify-center rounded-[15px] ${bg}`}><Text className={`text-[15px] font-extrabold ${fg}`}>{p.name.slice(0, 1).toUpperCase()}</Text></View>}
          title={p.name} subtitle={`${p.quantity} ${p.unit.toLowerCase()} · ${money(p.sellingPrice)}`}
          trailing={p.stockStatus !== 'IN_STOCK' ? <Badge color={p.stockStatus === 'OUT_OF_STOCK' ? 'red' : 'yellow'}>{p.stockStatus === 'OUT_OF_STOCK' ? 'Out' : 'Low'}</Badge> : undefined}/>
      })}</ListGroup>}
    {!loading && !error ? <LoadMore hasMore={hasMore} loading={loadingMore} error={moreError} onPress={loadMore}/> : null}
  </Screen>
}
