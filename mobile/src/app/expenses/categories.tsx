import { useFocusEffect } from 'expo-router'
import { Archive, FolderTree, Pencil } from 'lucide-react-native'
import { useCallback, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import { FormError, FormField } from '@/components/forms'
import { Card, EmptyState, IconTile, ListGroup, ListRow, Loading, PrimaryButton, Screen, SectionTitle } from '@/components/ui'
import { colors } from '@/constants/design'
import { expenseApi, type ExpenseCategory } from '@/lib/api'
import { expenseError, useExpenseAccess } from '@/lib/expenses'
import { useTranslatedAlert } from '@/providers/language'

export default function ExpenseCategories() {
  const [items, setItems] = useState<ExpenseCategory[]>([])
  const [name, setName] = useState('')
  const [id, setId] = useState<string>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const canWrite = useExpenseAccess()
  const alert = useTranslatedAlert()
  useFocusEffect(useCallback(() => {
    let active = true
    expenseApi.categories().then(value => { if (active) setItems(value) })
      .catch(value => { if (active) setError(expenseError(value)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, []))

  async function change(archiveId?: string) {
    if (!canWrite || pending.current) return
    if (!archiveId && !name.trim()) return setError('Enter a category name')
    pending.current = true
    setBusy(true)
    setError('')
    try {
      if (archiveId) await expenseApi.archiveCategory(archiveId)
      else await expenseApi.saveCategory(name.trim(), id)
      setItems(await expenseApi.categories())
      setName('')
      setId(undefined)
    } catch (value) { setError(expenseError(value)) }
    finally { pending.current = false; setBusy(false) }
  }
  const archive = (item: ExpenseCategory) => alert.alert('Archive category', 'Past expenses will keep this category.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Archive', style: 'destructive', onPress: () => change(item.id) },
  ])

  return <Screen title="Expense categories" back bottomNav={false}>
    {canWrite && <Card className="pt-0">
      <FormField label={id ? 'Rename category' : 'Category name'} value={name} onChangeText={setName} maxLength={100}/>
      <View className="mt-3 flex-row gap-2.5">
        {id && <PrimaryButton className="flex-1" variant="outline" onPress={() => { setId(undefined); setName('') }}>Cancel</PrimaryButton>}
        <PrimaryButton className="flex-1" loading={busy} onPress={() => change()}>{id ? 'Rename category' : 'Add category'}</PrimaryButton>
      </View>
    </Card>}
    <FormError message={error}/>
    <SectionTitle>Expense categories</SectionTitle>
    {loading ? <Loading/> : items.length === 0 ? <EmptyState icon={FolderTree} title="Expense categories"/> : <ListGroup>{items.map(item => <ListRow key={item.id}
      leading={<IconTile icon={FolderTree} size={40}/>} title={item.name}
      trailing={canWrite && !busy ? <View className="flex-row gap-2">
        <Pressable accessibilityRole="button" accessibilityLabel="Rename category" hitSlop={6} onPress={() => { setId(item.id); setName(item.name) }} className="h-9 w-9 items-center justify-center rounded-xl bg-canvas"><Pencil size={16} color={colors.textSoft}/></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Archive category" hitSlop={6} onPress={() => archive(item)} className="h-9 w-9 items-center justify-center rounded-xl bg-danger-soft"><Archive size={16} color={colors.danger}/></Pressable>
      </View> : undefined}/>)}</ListGroup>}
  </Screen>
}
