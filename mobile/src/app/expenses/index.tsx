import { router, useFocusEffect } from 'expo-router'
import { ChevronLeft, ChevronRight, FolderTree, RefreshCw, WalletCards } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { View } from 'react-native'
import { FieldLabel, FormField } from '@/components/forms'
import { Badge, Card, Chips, EmptyState, HeaderAction, IconTile, ListGroup, ListRow, Loading, Notice, PrimaryButton, Screen, SearchBar, SectionTitle } from '@/components/ui'
import { methodLabel, methodLabels } from '@/constants/design'
import { expenseApi, mobileApi, type Expense, type ExpenseCategory, type ExpenseSummary } from '@/lib/api'
import { businessDate, expenseError, useExpenseAccess } from '@/lib/expenses'
import { Text } from '@/providers/language'

type Period = 'Today' | 'Last 7 days' | 'This month' | 'Custom dates'
const periods = (['Today', 'Last 7 days', 'This month', 'Custom dates'] as const).map(value => ({ value, label: value }))
const methodOptions = [{ value: '', label: 'All' }, ...(['CASH', 'MOBILE_MONEY', 'OTHER'] as const).map(value => ({ value, label: methodLabels[value] }))]
const statusOptions = [{ value: 'ACTIVE', label: 'Active' }, { value: 'VOIDED', label: 'Voided' }, { value: 'ALL', label: 'All' }]

export default function Expenses() {
  const [period, setPeriod] = useState<Period>('This month')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [method, setMethod] = useState('')
  const [status, setStatus] = useState('ACTIVE')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<Expense[]>([])
  const [cats, setCats] = useState<ExpenseCategory[]>([])
  const [summary, setSummary] = useState<ExpenseSummary>()
  const [netSales, setNetSales] = useState<string>()
  const [pages, setPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const canWrite = useExpenseAccess()

  useFocusEffect(useCallback(() => {
    // Refresh invalidates this request even when the filters are unchanged.
    void reload
    let active = true
    setLoading(true)
    setError('')
    const today = businessDate()
    const start = period === 'Today' ? today : period === 'Last 7 days' ? businessDate(-6)
      : period === 'This month' ? today.slice(0, 7) + '-01' : from
    const end = period === 'Custom dates' ? to : today
    setNetSales(undefined)
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries({ from: start, to: end, search, categoryId: category, paymentMethod: method })) {
      if (value) params.set(key, value)
    }
    const timer = setTimeout(() => {
      if (!search && !category && !method && [start, end].every(date => !date || Number.isFinite(Date.parse(date + 'T00:00:00+03:00')))) {
        const salesDates = new URLSearchParams()
        if (start) salesDates.set('from', new Date(start + 'T00:00:00+03:00').toISOString())
        if (end) salesDates.set('to', new Date(end + 'T23:59:59.999+03:00').toISOString())
        mobileApi.salesSummary(`?${salesDates}`).then(result => {
          if (active) setNetSales(result.totalSales)
        }).catch(() => undefined)
      }
      Promise.all([expenseApi.list(`${params}&page=${page}&status=${status}`), expenseApi.summary(params.toString()), expenseApi.categories()])
        .then(([result, report, categories]) => {
          if (!active) return
          setRows(result.items); setPages(result.pagination.pages); setSummary(report); setCats(categories)
        })
        .catch(reason => { if (active) setError(expenseError(reason)) })
        .finally(() => { if (active) setLoading(false) })
    }, 250)
    return () => { active = false; clearTimeout(timer) }
  }, [period, from, to, search, category, method, status, page, reload]))

  const categoryOptions = [{ value: '', label: 'All' }, ...cats.map(item => ({ value: item.id, label: item.name }))]
  const reset = () => setPage(1)

  return <Screen title="Expenses" back bottomNav={false} action={canWrite ? <HeaderAction label="Add" onPress={() => router.push('/expenses/edit')}/> : undefined}>
    <SearchBar value={search} onChangeText={value => { setSearch(value); reset() }} placeholder="Search expenses"/>
    <Chips scroll className="mt-3.5" options={periods} value={period} onChange={value => { setPeriod(value); reset() }}/>
    {period === 'Custom dates' && <View className="flex-row gap-3">
      <View className="flex-1"><FormField label="From (YYYY-MM-DD)" value={from} onChangeText={value => { setFrom(value); reset() }}/></View>
      <View className="flex-1"><FormField label="To (YYYY-MM-DD)" value={to} onChangeText={value => { setTo(value); reset() }}/></View>
    </View>}

    <Notice message={error} className="mt-4"/>
    {loading ? <Loading/> : !error && <>
      <SectionTitle>Expense report</SectionTitle>
      <View className="overflow-hidden rounded-[26px] bg-brand-deep p-5">
        <View className="absolute -right-12 -top-14 h-44 w-44 rounded-full bg-[rgba(185,242,124,0.10)]"/>
        {summary?.totals.length ? summary.totals.map(item => <View key={item.currencyCode} className="mb-1 flex-row items-end justify-between">
          <Text className="text-[28px] font-extrabold text-white">{`${item.currencyCode} ${item.total}`}</Text>
          <Text className="mb-1.5 text-[13px] text-[rgba(255,255,255,0.75)]">{`${item.count} ×`}</Text>
        </View>) : <Text className="text-[15px] font-bold text-white">No active expenses in this period</Text>}
        {netSales !== undefined && <View className="mt-3 rounded-2xl bg-[rgba(255,255,255,0.08)] p-3">
          <Text className="text-xs text-[rgba(255,255,255,0.7)]">Net sales after returns</Text>
          <Text className="mt-0.5 text-base font-bold text-accent">{netSales}</Text>
          <Text className="mt-1 text-[11px] leading-4 text-[rgba(255,255,255,0.6)]">Profit estimate unavailable without verified sales currency and costs</Text>
        </View>}
      </View>
      {!!summary?.byCategory.length && <ListGroup className="mt-3">{summary.byCategory.map(item => <ListRow key={item.id + item.currencyCode} title={item.name}
        trailing={<Text className="text-[15px] font-bold text-ink">{`${item.currencyCode} ${item.total}`}</Text>}/>)}</ListGroup>}

      <SectionTitle>Expense history</SectionTitle>
      <FieldLabel>Payment method</FieldLabel>
      <Chips scroll options={methodOptions} value={method} onChange={value => { setMethod(value); reset() }}/>
      <FieldLabel>Expense category</FieldLabel>
      <Chips scroll options={categoryOptions} value={category} onChange={value => { setCategory(value); reset() }}/>
      <Chips className="mb-4 mt-3" options={statusOptions} value={status} onChange={value => { setStatus(value); reset() }}/>

      {rows.length ? <ListGroup>{rows.map(item => <ListRow key={item.id} chevron={false} onPress={() => router.push({ pathname: '/expenses/[id]', params: { id: item.id } })}
        leading={<IconTile icon={WalletCards} tone={item.status === 'VOIDED' ? 'danger' : 'brand'}/>}
        title={item.description}
        subtitle={`${item.categoryName} · ${item.expenseDate} · ${methodLabel(item.paymentMethod)}`}
        trailing={<View className="items-end gap-1.5">
          <Text className={`text-[15px] font-bold ${item.status === 'VOIDED' ? 'text-muted line-through' : 'text-ink'}`}>{`${item.currencyCode} ${item.amount}`}</Text>
          {item.status === 'VOIDED' && <Badge color="red">Voided</Badge>}
        </View>}/>)}</ListGroup>
        : <EmptyState icon={WalletCards} title="No matching expenses"/>}

      {pages > 1 && <View className="mt-4 flex-row gap-2.5">
        <PrimaryButton className="flex-1" variant="outline" icon={ChevronLeft} onPress={page > 1 ? () => setPage(page - 1) : undefined}>Previous</PrimaryButton>
        <PrimaryButton className="flex-1" variant="outline" icon={ChevronRight} onPress={page < pages ? () => setPage(page + 1) : undefined}>Next</PrimaryButton>
      </View>}
    </>}

    <Card className="mt-6 flex-row gap-2.5 p-2">
      <PrimaryButton className="flex-1" variant="secondary" icon={FolderTree} onPress={() => router.push('/expenses/categories')}>Expense categories</PrimaryButton>
      <PrimaryButton variant="outline" icon={RefreshCw} onPress={() => setReload(value => value + 1)}>Refresh</PrimaryButton>
    </Card>
  </Screen>
}
