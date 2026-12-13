import { router, useFocusEffect } from 'expo-router'
import { ReceiptText } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { View } from 'react-native'
import { Badge, EmptyState, IconTile, ListGroup, ListRow, Loading, Notice, PrimaryButton, Screen, SearchBar, Segmented } from '@/components/ui'
import { money } from '@/constants/design'
import { mobileApi, type Sale } from '@/lib/api'
import { Text } from '@/providers/language'

const labels = { PAID: 'Paid', UNPAID: 'Credit', PARTIALLY_PAID: 'Partial' } as const
type Filter = 'ALL' | 'PAID' | 'UNPAID' | 'PARTIALLY_PAID'
const filters = [{ value: 'ALL', label: 'All' }, { value: 'PAID', label: 'Paid' }, { value: 'UNPAID', label: 'Credit' }, { value: 'PARTIALLY_PAID', label: 'Partial' }] as const

export default function Sales() {
  const [items, setItems] = useState<Sale[]>([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    setLoading(true)
    mobileApi.sales(`?limit=50&paymentStatus=${filter}&search=${encodeURIComponent(search)}`)
      .then(x => { setItems(x.items); setError('') })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [filter, search])
  useFocusEffect(useCallback(() => { const timer = setTimeout(load, 200); return () => clearTimeout(timer) }, [load]))

  return <Screen title="Sales">
    <SearchBar value={search} onChangeText={setSearch} placeholder="Search sale number"/>
    <Segmented className="mb-4 mt-3.5" options={filters} value={filter} onChange={setFilter}/>
    {loading ? <Loading/> : error ? <Notice message={error}/> : items.length === 0
      ? <EmptyState icon={ReceiptText} title="No sales found." action={<PrimaryButton onPress={() => router.push('/create-sale')}>New sale</PrimaryButton>}/>
      : <ListGroup>{items.map(s => <ListRow key={s.id} chevron={false} onPress={() => router.push({ pathname: '/sale/[id]', params: { id: s.id } })}
        leading={<IconTile icon={ReceiptText} tone={s.status === 'VOIDED' ? 'danger' : 'brand'}/>}
        title={s.saleNumber}
        subtitle={`${new Date(s.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })} · ${s.customerName ?? 'Walk-in'}`}
        trailing={<View className="items-end gap-1.5">
          <Text className={`text-[15px] font-bold ${s.status === 'VOIDED' ? 'text-muted line-through' : 'text-ink'}`}>{money(s.totalAmount)}</Text>
          <Badge color={s.status === 'VOIDED' ? 'red' : s.paymentStatus === 'PAID' ? 'green' : 'yellow'}>{s.status === 'VOIDED' ? 'Voided' : labels[s.paymentStatus]}</Badge>
        </View>}/>)}</ListGroup>}
  </Screen>
}
