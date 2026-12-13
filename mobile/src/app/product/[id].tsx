import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { Boxes, CircleDollarSign, Download, History, SlidersHorizontal } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { View } from 'react-native'
import { Badge, Card, IconTile, ListGroup, ListRow, Loading, MetricCard, Notice, PrimaryButton, Screen } from '@/components/ui'
import { money } from '@/constants/design'
import { mobileApi, type Product } from '@/lib/api'
import { Text } from '@/providers/language'

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const [p, setP] = useState<Product>()
  const [error, setError] = useState('')
  useFocusEffect(useCallback(() => { if (id) mobileApi.product(id).then(setP).catch(e => setError(e.message)) }, [id]))
  if (!p) return <Screen title="Product" back bottomNav={false}>{error ? <Notice message={error}/> : <Loading/>}</Screen>
  const tone = p.stockStatus === 'OUT_OF_STOCK' ? 'danger' : p.stockStatus === 'LOW_STOCK' ? 'amber' : 'brand'
  return <Screen title="Product" back bottomNav={false}>
    <Card className="flex-row items-center gap-3.5">
      <IconTile icon={Boxes} tone={tone} size={56}/>
      <View className="flex-1">
        <Text className="text-xl font-extrabold text-ink">{p.name}</Text>
        <Text className="mt-0.5 text-[13px] text-muted">{p.categoryName ?? 'Uncategorized'} · {p.unit.toLowerCase()}</Text>
        <View className="mt-2"><Badge color={tone === 'danger' ? 'red' : tone === 'amber' ? 'yellow' : 'green'}>{p.stockStatus.replaceAll('_', ' ')}</Badge></View>
      </View>
    </Card>
    <View className="mt-3 flex-row gap-2.5">
      <MetricCard icon={Boxes} tone={tone} label="Current stock" value={`${p.quantity} ${p.unit.toLowerCase()}`}/>
      <MetricCard icon={CircleDollarSign} label="Selling price" value={money(p.sellingPrice)}/>
    </View>
    <PrimaryButton className="mt-5" icon={Download} onPress={() => router.push({ pathname: '/receive-stock', params: { id } })}>Receive stock</PrimaryButton>
    <ListGroup className="mt-3">
      <ListRow leading={<IconTile icon={SlidersHorizontal} tone="neutral" size={40}/>} title="Adjust stock" subtitle="Correct the count after a physical check" onPress={() => router.push({ pathname: '/adjust-stock', params: { id } })}/>
      <ListRow leading={<IconTile icon={History} tone="neutral" size={40}/>} title="Stock history" subtitle="Every change to this product's stock" onPress={() => router.push({ pathname: '/stock-history', params: { id } })}/>
    </ListGroup>
  </Screen>
}
