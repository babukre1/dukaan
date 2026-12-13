import { useLocalSearchParams } from 'expo-router'
import { ArrowDownLeft, ArrowUpRight, History } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { EmptyState, IconTile, ListGroup, ListRow, Loading, Notice, Screen } from '@/components/ui'
import { mobileApi, type StockMovement } from '@/lib/api'
import { Text } from '@/providers/language'

export default function StockHistory() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const [items, setItems] = useState<StockMovement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => { if (id) mobileApi.stockMovements(id).then(r => setItems(r.items)).catch(e => setError(e.message)).finally(() => setLoading(false)) }, [id])
  return <Screen title="Stock history" back bottomNav={false}>
    {loading ? <Loading/> : error ? <Notice message={error}/> : items.length === 0 ? <EmptyState icon={History} title="No stock movements yet."/> : <ListGroup>{items.map(m => {
      const added = Number(m.quantityChange) >= 0
      return <ListRow key={m.id}
        leading={<IconTile icon={added ? ArrowDownLeft : ArrowUpRight} tone={added ? 'brand' : 'danger'} size={40}/>}
        title={m.type.replaceAll('_', ' ')}
        subtitle={`${new Date(m.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}${m.reason ? ` · ${m.reason}` : ''}`}
        trailing={<Text className={`text-[15px] font-bold ${added ? 'text-brand' : 'text-danger'}`}>{Number(m.quantityChange) > 0 ? '+' : ''}{m.quantityChange}</Text>}/>
    })}</ListGroup>}
  </Screen>
}
