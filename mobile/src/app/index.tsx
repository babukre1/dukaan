import { router, useFocusEffect } from 'expo-router'
import { ArrowDownLeft, Boxes, CircleAlert, PackageSearch, ShieldAlert, ShoppingCart, Download, UserPlus, PackagePlus } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { Pressable, View } from 'react-native'
import { ExpenseOverview } from '@/components/expense-overview'
import { Card, EmptyState, MetricCard, Notice, Screen, SectionTitle, TextLink, type IconComponent } from '@/components/ui'
import { colors, money, shadow } from '@/constants/design'
import { mobileApi, type DebtSummary, type InventorySummary, type SalesSummary } from '@/lib/api'
import { useAuth } from '@/providers/auth'
import { Text } from '@/providers/language'

export default function HomeScreen() {
  const { profile } = useAuth()
  const [debt, setDebt] = useState<DebtSummary>()
  const [inventory, setInventory] = useState<InventorySummary>()
  const [sales, setSales] = useState<SalesSummary>()
  const [error, setError] = useState('')
  useFocusEffect(useCallback(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    Promise.all([mobileApi.debtSummary(), mobileApi.inventorySummary(), mobileApi.salesSummary(`?from=${encodeURIComponent(today.toISOString())}`)])
      .then(([d, i, s]) => { setDebt(d); setInventory(i); setSales(s); setError('') })
      .catch(e => setError(e.message))
  }, []))

  if (profile?.mustChangePassword) { router.replace('/change-password'); return null }
  if (profile?.accountStatus === 'SUSPENDED' || profile?.accountStatus === 'INACTIVE') {
    return <Screen bottomNav={false}><EmptyState icon={ShieldAlert} title={`Shop access is ${profile.accountStatus.toLowerCase()}`} message="Contact DukaanFlow support to restore access."/></Screen>
  }

  return <Screen>
    <Notice message={error} className="mb-3"/>

    <View className="overflow-hidden rounded-[28px] bg-brand-deep px-5 pb-[18px] pt-[22px]">
      <View className="absolute -right-16 -top-[70px] h-[220px] w-[220px] rounded-full bg-[rgba(185,242,124,0.10)]"/>
      <View className="absolute right-8 top-10 h-[110px] w-[110px] rounded-full bg-[rgba(185,242,124,0.08)]"/>
      <View className="flex-row items-center justify-between">
        <Text className="text-[13px] font-medium text-[rgba(255,255,255,0.75)]">Today&apos;s sales</Text>
        <View className="rounded-full bg-accent px-2.5 py-1"><Text className="text-xs font-bold text-brand-deep">{`${sales?.saleCount ?? 0}`} sales</Text></View>
      </View>
      <Text className="mt-2 text-[34px] font-extrabold text-white" numberOfLines={1} adjustsFontSizeToFit>{money(sales?.totalSales ?? 0)}</Text>
      <View className="mt-[18px] flex-row gap-2.5 rounded-[18px] bg-[rgba(255,255,255,0.08)] px-3.5 py-3">
        <View className="flex-1"><Text className="text-xs text-[rgba(255,255,255,0.7)]">Paid now</Text><Text className="mt-1 text-base font-bold text-white" numberOfLines={1}>{money(sales?.immediatePayments ?? 0)}</Text></View>
        <View className="flex-1"><Text className="text-xs text-[rgba(255,255,255,0.7)]">On credit</Text><Text className="mt-1 text-base font-bold text-[#FFC9A8]" numberOfLines={1}>{money(sales?.creditSalesValue ?? 0)}</Text></View>
      </View>
    </View>

    <View className="mt-5 flex-row">
      <QuickAction icon={ShoppingCart} label="New sale" primary onPress={() => router.push('/create-sale')}/>
      <QuickAction icon={UserPlus} label="Add customer" onPress={() => router.push('/add-customer')}/>
      <QuickAction icon={PackagePlus} label="Add product" onPress={() => router.push('/add-product')}/>
      <QuickAction icon={Download} label="Receive stock" onPress={() => router.push('/products')}/>
    </View>

    <SectionTitle action={<TextLink onPress={() => router.replace('/customers')}>See all</TextLink>}>Customer debt</SectionTitle>
    <Card className="p-[18px]">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text className="text-[13px] text-muted">Outstanding debt</Text>
          <Text className="mt-1 text-[26px] font-extrabold text-danger" numberOfLines={1} adjustsFontSizeToFit>{money(debt?.totalOutstanding ?? 0)}</Text>
        </View>
        <View className="rounded-full bg-danger-soft px-2.5 py-1"><Text className="text-xs font-bold text-danger">{`${debt?.customersWithDebt ?? 0}`} customers</Text></View>
      </View>
      <View className="my-3.5 h-px bg-divider"/>
      <View className="flex-row items-center gap-2.5">
        <View className="h-[34px] w-[34px] items-center justify-center rounded-xl bg-brand-soft"><ArrowDownLeft size={18} color={colors.brand}/></View>
        <Text className="flex-1 text-sm text-ink-soft">Debt repayments today</Text>
        <Text className="text-[15px] font-bold text-brand">{money(debt?.receivedToday ?? 0)}</Text>
      </View>
    </Card>

    <SectionTitle action={<TextLink onPress={() => router.replace('/products')}>See all</TextLink>}>Inventory</SectionTitle>
    <View className="flex-row gap-2.5">
      <MetricCard compact icon={Boxes} label="Products" value={String(inventory?.totalProducts ?? 0)}/>
      <MetricCard compact icon={PackageSearch} tone="amber" label="Low stock" value={String(inventory?.lowStock ?? 0)}/>
      <MetricCard compact icon={CircleAlert} tone="danger" label="Out of stock" value={String(inventory?.outOfStock ?? 0)}/>
    </View>

    <ExpenseOverview/>
  </Screen>
}

function QuickAction({ icon: Icon, label, onPress, primary = false }: { icon: IconComponent; label: string; onPress: () => void; primary?: boolean }) {
  return <Pressable accessibilityRole="button" onPress={onPress} className="flex-1 items-center gap-2 active:opacity-75">
    <View className={`h-[58px] w-[58px] items-center justify-center rounded-[20px] ${primary ? 'bg-brand' : 'bg-surface'}`} style={primary ? shadow.brand : shadow.card}>
      <Icon size={24} color={primary ? '#FFFFFF' : colors.brand}/>
    </View>
    <Text className="text-center text-xs font-semibold text-ink" numberOfLines={2}>{label}</Text>
  </Pressable>
}
