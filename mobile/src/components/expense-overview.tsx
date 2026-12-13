import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { View } from 'react-native'
import { expenseApi, type ExpenseSummary } from '@/lib/api'
import { businessDate, expenseError, useExpenseAccess } from '@/lib/expenses'
import { Text } from '@/providers/language'
import { PrimaryButton, SectionTitle } from './ui'
import { FormError } from './forms'

export function ExpenseOverview() {
  const [periods,setPeriods] = useState<ExpenseSummary['periods']>()
  const [error,setError] = useState('')
  const canWrite = useExpenseAccess()
  useFocusEffect(useCallback(() => {
    let active = true
    const today = businessDate()
    expenseApi.summary(`from=${today.slice(0,7)}-01&to=${today}`).then(value => { if (active) { setPeriods(value.periods);setError('') } })
      .catch(reason => {if(active) setError(expenseError(reason))})
    return () => {active=false}
  },[]))
  return <>
    <SectionTitle>Expenses</SectionTitle>
    <View className="gap-2 rounded-xl bg-brand-soft p-4">
      <FormError message={error}/>
      {!error && (periods?.length ? periods.map(value => <View key={value.currencyCode}>
        <Text>Expenses today</Text><Text className="font-bold">{value.currencyCode} {value.today}</Text>
        <Text>Expenses this month</Text><Text className="font-bold">{value.currencyCode} {value.month}</Text>
      </View>) : periods && <Text>No expenses this month or week</Text>)}
      {canWrite && <PrimaryButton onPress={() => router.push('/expenses/edit')}>Add expense</PrimaryButton>}
    </View>
  </>
}

