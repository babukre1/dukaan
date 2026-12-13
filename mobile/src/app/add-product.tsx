import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { FormError, FormField } from '@/components/forms'
import { PrimaryButton, Screen } from '@/components/ui'
import { mobileApi } from '@/lib/api'

export default function AddProduct() {
  const [name, setName] = useState('')
  const [unit, setUnit] = useState('PIECE')
  const [price, setPrice] = useState('')
  const [cost, setCost] = useState('')
  const [opening, setOpening] = useState('0')
  const [minimum, setMinimum] = useState('0')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true)
    try {
      await mobileApi.createProduct({ name, unit: unit.toUpperCase(), sellingPrice: price, costPrice: cost || undefined, openingStock: opening, minimumStock: minimum })
      router.back()
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to create product') }
    finally { setBusy(false) }
  }
  return <Screen title="Add product" back bottomNav={false} footer={<PrimaryButton loading={busy} onPress={!name || !price ? undefined : save}>Create product</PrimaryButton>}>
    <FormField label="Product name" value={name} onChangeText={setName} autoFocus/>
    <FormField label="Unit" value={unit} onChangeText={setUnit} placeholder="PIECE, KILOGRAM, BAG..." autoCapitalize="characters"/>
    <View className="flex-row gap-3">
      <View className="flex-1"><FormField label="Selling price" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="0.00"/></View>
      <View className="flex-1"><FormField label="Purchase cost (optional)" value={cost} onChangeText={setCost} keyboardType="decimal-pad" placeholder="0.00"/></View>
    </View>
    <View className="flex-row gap-3">
      <View className="flex-1"><FormField label="Opening stock" value={opening} onChangeText={setOpening} keyboardType="decimal-pad"/></View>
      <View className="flex-1"><FormField label="Minimum stock" value={minimum} onChangeText={setMinimum} keyboardType="decimal-pad"/></View>
    </View>
    <FormError message={error}/>
  </Screen>
}
