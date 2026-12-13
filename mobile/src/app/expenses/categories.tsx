import { useFocusEffect } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { FormError, FormField } from '@/components/forms'
import { PrimaryButton, Screen } from '@/components/ui'
import { expenseApi, type ExpenseCategory } from '@/lib/api'
import { expenseError, useExpenseAccess } from '@/lib/expenses'
import { Text, useTranslatedAlert } from '@/providers/language'

export default function ExpenseCategories() {
  const [items,setItems] = useState<ExpenseCategory[]>([])
  const [name,setName] = useState('')
  const [id,setId] = useState<string>()
  const [error,setError] = useState('')
  const [loading,setLoading] = useState(true)
  const [busy,setBusy] = useState(false)
  const pending = useRef(false)
  const canWrite = useExpenseAccess()
  const alert = useTranslatedAlert()
  useFocusEffect(useCallback(() => {
    let active = true
    expenseApi.categories().then(value => {if (active) setItems(value)})
      .catch(value => {if (active) setError(expenseError(value))})
      .finally(() => {if (active) setLoading(false)})
    return () => { active=false }
  },[]))

  async function change(archiveId?:string) {
    if (!canWrite || pending.current) return
    if (!archiveId && !name.trim()) return setError('Enter a category name')
    pending.current=true
    setBusy(true)
    setError('')
    try {
      if (archiveId) await expenseApi.archiveCategory(archiveId)
      else await expenseApi.saveCategory(name.trim(),id)
      setItems(await expenseApi.categories())
      setName('')
      setId(undefined)
    } catch(value) {setError(expenseError(value))}
    finally {pending.current=false;setBusy(false)}
  }
  return <Screen title="Expense categories" back bottomNav={false}>
    {canWrite && <View className="mb-4 gap-2">
      <FormField label="Category name" value={name} onChangeText={setName} maxLength={100}/>
      {busy ? <ActivityIndicator/> : <PrimaryButton onPress={() => change()}>{id?'Rename category':'Add category'}</PrimaryButton>}
      {id && <PrimaryButton outline onPress={() => {setId(undefined);setName('')}}>Cancel</PrimaryButton>}
    </View>}
    <FormError message={error}/>
    {loading ? <ActivityIndicator/> : items.map(item => <View key={item.id} className="mb-2 rounded-xl border border-line p-3">
      <Text className="font-bold">{item.name}</Text>
      {canWrite && !busy && <View className="mt-2 flex-row gap-2">
        <PrimaryButton outline onPress={() => {setId(item.id);setName(item.name)}}>Rename</PrimaryButton>
        <PrimaryButton outline onPress={() => alert.alert('Archive category','Past expenses will keep this category.',[
          {text:'Cancel',style:'cancel'},{text:'Archive',style:'destructive',onPress:() => change(item.id)},
        ])}>Archive</PrimaryButton>
      </View>}
    </View>)}
  </Screen>
}

