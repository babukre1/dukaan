import { router, useFocusEffect } from 'expo-router'
import { Plus } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { Pressable, View } from 'react-native'
import { colors } from '@/constants/design'
import { expenseApi, type ExpenseSummary } from '@/lib/api'
import { businessDate, expenseError, useExpenseAccess } from '@/lib/expenses'
import { Text } from '@/providers/language'
import { Card, Notice, SectionTitle, TextLink } from './ui'

export function ExpenseOverview() {
  const [periods, setPeriods] = useState<ExpenseSummary['periods']>()
  const [error, setError] = useState('')
  const canWrite = useExpenseAccess()
  useFocusEffect(useCallback(() => {
    let active = true
    const today = businessDate()
    expenseApi.summary(`from=${today.slice(0, 7)}-01&to=${today}`).then(value => { if (active) { setPeriods(value.periods); setError('') } })
      .catch(reason => { if (active) setError(expenseError(reason)) })
    return () => { active = false }
  }, []))
  return <>
    <SectionTitle action={<TextLink onPress={() => router.push('/expenses')}>See all</TextLink>}>Expenses</SectionTitle>
    <Notice message={error}/>
    {!error && <Card className="flex-row items-center gap-3 px-[18px]">
      <View className="flex-1 gap-3">
        {periods?.length ? periods.map(value => <View key={value.currencyCode} className="flex-row gap-3">
          <View className="flex-1"><Text className="text-xs text-muted">Expenses today</Text><Text className="mt-1 text-[17px] font-bold text-ink" numberOfLines={1} adjustsFontSizeToFit>{`${value.currencyCode} ${value.today}`}</Text></View>
          <View className="w-px bg-divider"/>
          <View className="flex-1"><Text className="text-xs text-muted">Expenses this month</Text><Text className="mt-1 text-[17px] font-bold text-ink" numberOfLines={1} adjustsFontSizeToFit>{`${value.currencyCode} ${value.month}`}</Text></View>
        </View>) : <Text className="text-sm text-muted">{periods ? 'No expenses this month or week' : '…'}</Text>}
      </View>
      {canWrite && <Pressable accessibilityRole="button" accessibilityLabel="Add expense" onPress={() => router.push('/expenses/edit')} className="h-[42px] w-[42px] items-center justify-center rounded-[14px] bg-brand-soft active:opacity-70">
        <Plus size={20} color={colors.brand}/>
      </Pressable>}
    </Card>}
  </>
}
