import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { ActivityIndicator, Pressable, View } from 'react-native'
import { FormError, FormField } from '@/components/forms'
import { PrimaryButton, Screen, SectionTitle } from '@/components/ui'
import { Text } from '@/providers/language'
import { expenseApi, mobileApi, type Expense, type ExpenseCategory, type ExpenseSummary } from '@/lib/api'
import { businessDate, expenseError, useExpenseAccess } from '@/lib/expenses'

type Period = 'Today' | 'Last 7 days' | 'This month' | 'Custom dates'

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
      : period === 'This month' ? today.slice(0,7) + '-01' : from
    const end = period === 'Custom dates' ? to : today
    setNetSales(undefined)
    const params = new URLSearchParams()
    for (const [key,value] of Object.entries({from:start,to:end,search,categoryId:category,paymentMethod:method})) {
      if (value) params.set(key,value)
    }
    const timer = setTimeout(() => {
      if (!search && !category && !method && [start,end].every(date => !date || Number.isFinite(Date.parse(date + 'T00:00:00+03:00')))) {
        const salesDates = new URLSearchParams()
        if (start) salesDates.set('from',new Date(start + 'T00:00:00+03:00').toISOString())
        if (end) salesDates.set('to',new Date(end + 'T23:59:59.999+03:00').toISOString())
        mobileApi.salesSummary(`?${salesDates}`).then(result => {
          if (active) setNetSales(result.totalSales)
        }).catch(() => undefined)
      }
      Promise.all([expenseApi.list(`${params}&page=${page}&status=${status}`),expenseApi.summary(params.toString()),expenseApi.categories()])
        .then(([result,report,categories]) => {
          if (!active) return
          setRows(result.items); setPages(result.pagination.pages); setSummary(report); setCats(categories)
        })
        .catch(reason => { if (active) setError(expenseError(reason)) })
        .finally(() => { if (active) setLoading(false) })
    },250)
    return () => { active = false; clearTimeout(timer) }
  },[period,from,to,search,category,method,status,page,reload]))

  return <Screen title="Expenses" back bottomNav={false}>
    <View className="gap-2">
      {canWrite && <PrimaryButton onPress={() => router.push('/expenses/edit')}>Add expense</PrimaryButton>}
      <PrimaryButton outline onPress={() => router.push('/expenses/categories')}>Expense categories</PrimaryButton>
    </View>
    <FormField label="Search expenses" value={search} onChangeText={value => {setSearch(value);setPage(1)}}/>
    <Choices values={['Today','Last 7 days','This month','Custom dates']} selected={period}
      select={value => {setPeriod(value as Period);setPage(1)}}/>
    {period === 'Custom dates' && <>
      <FormField label="From (YYYY-MM-DD)" value={from} onChangeText={value => {setFrom(value);setPage(1)}}/>
      <FormField label="To (YYYY-MM-DD)" value={to} onChangeText={value => {setTo(value);setPage(1)}}/>
    </>}
    <Choices values={['','CASH','MOBILE_MONEY','OTHER']} selected={method} select={value => {setMethod(value);setPage(1)}}/>
    <Choices values={['ACTIVE','VOIDED','ALL']} selected={status} select={value => {setStatus(value);setPage(1)}}/>
    <Choices values={['',...cats.map(item => item.id)]} labels={Object.fromEntries(cats.map(item => [item.id,item.name]))}
      selected={category} select={value => {setCategory(value);setPage(1)}}/>
    <FormError message={error}/>
    {loading ? <ActivityIndicator/> : !error && <>
      <SectionTitle>Expense report</SectionTitle>
      {netSales !== undefined && <View className="mb-2 rounded-lg bg-canvas p-3">
        <Text>Net sales after returns</Text><Text className="font-bold">{netSales}</Text>
        <Text className="text-muted">Profit estimate unavailable without verified sales currency and costs</Text>
      </View>}
      {summary?.totals.length ? summary.totals.map(item => <Text key={item.currencyCode} className="font-bold text-ink">{item.currencyCode} {item.total} · {item.count}</Text>)
        : <Text>No active expenses in this period</Text>}
      {summary?.byCategory.map(item => <Text key={item.id + item.currencyCode} className="py-1 text-muted">{item.name} · {item.currencyCode} {item.total}</Text>)}
      <SectionTitle>Expense history</SectionTitle>
      {rows.map(item => <Pressable key={item.id} onPress={() => router.push({pathname:'/expenses/[id]',params:{id:item.id}})}
        className="mb-2 rounded-xl border border-line p-3">
        <Text className="font-bold text-ink">{item.description}</Text>
        <Text className="text-muted">{item.categoryName} · {item.expenseDate} · {item.paymentMethod}</Text>
        <Text className="font-bold text-brand">{item.currencyCode} {item.amount}</Text>
        {item.status === 'VOIDED' && <Text className="text-danger">Voided</Text>}
      </Pressable>)}
      {!rows.length && <Text>No matching expenses</Text>}
      <View className="my-3 flex-row gap-2">
        {page > 1 && <PrimaryButton outline onPress={() => setPage(page-1)}>Previous</PrimaryButton>}
        {page < pages && <PrimaryButton outline onPress={() => setPage(page+1)}>Next</PrimaryButton>}
      </View>
    </>}
    <PrimaryButton outline onPress={() => setReload(value => value+1)}>Refresh</PrimaryButton>
  </Screen>
}

function Choices({values, selected, select, labels}: {values:string[];selected:string;select(value:string):void;labels?:Record<string,string>}) {
  return <View className="mt-3 flex-row flex-wrap gap-2">{values.map(value => <Pressable key={value} accessibilityRole="button"
    accessibilityState={{selected:value===selected}} onPress={() => select(value)}
    className={value===selected ? 'rounded-lg bg-brand-soft p-2' : 'rounded-lg bg-canvas p-2'}>
    <Text className="text-ink">{labels?.[value] ?? (value || 'All')}</Text>
  </Pressable>)}</View>
}

