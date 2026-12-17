import { Children, Fragment, type ComponentType, type ReactNode } from 'react'
import { router, usePathname } from 'expo-router'
import { ChevronLeft, ChevronRight, CircleAlert, Home, Info, LayoutGrid, Package, Plus, ReceiptText, Search, Users } from 'lucide-react-native'
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaView as NativeSafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { withUniwind } from 'uniwind'
import { colors, initials as toInitials, shadow } from '@/constants/design'
import { useAuth } from '@/providers/auth'
import { Text, TextInput } from '@/providers/language'

export type IconComponent = ComponentType<{ color?: string; size?: number; strokeWidth?: number }>
const SafeAreaView = withUniwind(NativeSafeAreaView)

type ScreenProps = {
  children: ReactNode
  title?: string
  subtitle?: string
  back?: boolean
  action?: ReactNode
  bottomNav?: boolean
  footer?: ReactNode
  contentClassName?: string
}

/** Page shell: header, scrolling body, and either the tab bar or an optional pinned footer. */
export function Screen({ children, title, subtitle, back = false, action, bottomNav = true, footer, contentClassName = '' }: ScreenProps) {
  const insets = useSafeAreaInsets()
  const bottomSpace = bottomNav ? 120 + insets.bottom : footer ? 24 : 32 + insets.bottom
  return <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'left', 'right']}>
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={title} subtitle={subtitle} back={back} action={action} menu={bottomNav}/>
      <ScrollView className="flex-1" contentContainerClassName={`px-5 pt-2 ${contentClassName}`} contentContainerStyle={{ paddingBottom: bottomSpace }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      {footer && !bottomNav && <View className="rounded-t-[28px] bg-surface px-5 pt-3.5" style={[shadow.nav, { paddingBottom: Math.max(insets.bottom, 14) }]}>{footer}</View>}
    </KeyboardAvoidingView>
    {bottomNav && <BottomNav/>}
  </SafeAreaView>
}

export function IconButton({ icon: Icon, label, onPress, color = colors.text }: { icon: IconComponent; label: string; onPress?: () => void; color?: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={onPress} className="h-[46px] w-[46px] items-center justify-center rounded-full bg-surface active:opacity-70" style={shadow.button}>
    <Icon size={21} color={color}/>
  </Pressable>
}

function MenuButton() {
  return <IconButton icon={LayoutGrid} label="More" onPress={() => router.push('/more')}/>
}

export function Header({ title, subtitle, back = false, action, menu = false }: { title?: string; subtitle?: string; back?: boolean; action?: ReactNode; menu?: boolean }) {
  const { profile } = useAuth()
  if (back) {
    return <View className="flex-row items-center gap-3 px-5 pb-2 pt-3">
      <IconButton icon={ChevronLeft} label="Go back" onPress={() => router.back()}/>
      <Text className="flex-1 text-center text-[17px] font-bold text-ink" numberOfLines={1}>{title ?? ''}</Text>
      {action ?? <View className="w-[46px]"/>}
    </View>
  }
  if (!title) {
    const shop = profile?.shopName ?? 'DukaanFlow'
    return <View className="flex-row items-center gap-3 px-5 pb-2 pt-3">
      <View className="h-[46px] w-[46px] items-center justify-center rounded-2xl bg-brand"><Text className="text-lg font-extrabold text-white">{toInitials(shop).slice(0, 1)}</Text></View>
      <View className="flex-1">
        <Text className="text-[13px] text-muted">Welcome back</Text>
        <Text className="mt-0.5 text-[17px] font-bold text-ink" numberOfLines={1}>{shop}</Text>
      </View>
      {action}
      {menu && <MenuButton/>}
    </View>
  }
  return <View className="flex-row items-center gap-3 px-5 pb-2 pt-3">
    <View className="flex-1">
      <Text className="text-[28px] font-extrabold text-ink" numberOfLines={1}>{title}</Text>
      {subtitle ? <Text className="mt-0.5 text-[13px] text-muted">{subtitle}</Text> : null}
    </View>
    {action}
    {menu && <MenuButton/>}
  </View>
}

/** Rounded "Add" style action for a tab screen header. */
export function HeaderAction({ label, onPress, icon: Icon = Plus }: { label: string; onPress: () => void; icon?: IconComponent }) {
  return <Pressable accessibilityRole="button" onPress={onPress} className="h-[46px] flex-row items-center gap-1.5 rounded-full bg-brand px-4 active:opacity-85">
    <Icon size={18} color="#FFFFFF" strokeWidth={2.4}/>
    <Text className="text-sm font-bold text-white">{label}</Text>
  </Pressable>
}

const tabs = [
  { label: 'Home', href: '/' as const, icon: Home },
  { label: 'Sales', href: '/sales' as const, icon: ReceiptText },
  { label: 'Customers', href: '/customers' as const, icon: Users },
  { label: 'Stock', href: '/products' as const, icon: Package },
]

export function BottomNav() {
  const path = usePathname()
  const insets = useSafeAreaInsets()
  const tab = (item: typeof tabs[number]) => {
    const active = item.href === '/' ? path === '/' : path.startsWith(item.href)
    const Icon = item.icon
    return <Pressable key={item.href} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => router.replace(item.href)} className="flex-1 items-center gap-1">
      <View className={`h-8 w-14 items-center justify-center rounded-2xl ${active ? 'bg-brand-soft' : ''}`}>
        <Icon size={21} color={active ? colors.brand : colors.muted} strokeWidth={active ? 2.4 : 2}/>
      </View>
      <Text className={`text-[11px] ${active ? 'font-bold text-brand' : 'font-semibold text-muted'}`} numberOfLines={1}>{item.label}</Text>
    </Pressable>
  }
  return <View className="absolute inset-x-0 bottom-0 flex-row items-start rounded-t-[28px] bg-surface px-2 pt-2.5" style={[shadow.nav, { paddingBottom: Math.max(insets.bottom, 12) }]}>
    {tabs.slice(0, 2).map(tab)}
    <View className="flex-1 items-center gap-1">
      <Pressable accessibilityRole="button" accessibilityLabel="New sale" onPress={() => router.push('/create-sale')} className="-mt-8 h-[62px] w-[62px] items-center justify-center rounded-full border-[5px] border-canvas bg-brand active:opacity-90" style={shadow.brand}>
        <Plus size={27} color="#FFFFFF" strokeWidth={2.6}/>
      </Pressable>
      <Text className="text-[11px] font-bold text-brand" numberOfLines={1}>New sale</Text>
    </View>
    {tabs.slice(2).map(tab)}
  </View>
}

export function Card({ children, className = '', onPress }: { children: ReactNode; className?: string; onPress?: () => void }) {
  if (onPress) return <Pressable onPress={onPress} className={`rounded-3xl bg-surface p-4 active:opacity-80 ${className}`} style={shadow.card}>{children}</Pressable>
  return <View className={`rounded-3xl bg-surface p-4 ${className}`} style={shadow.card}>{children}</View>
}

type Tone = 'brand' | 'neutral' | 'danger' | 'amber'
const tones: Record<Tone, { bg: string; fg: string; text: string }> = {
  brand: { bg: 'bg-brand-soft', fg: colors.brand, text: 'text-ink' },
  neutral: { bg: 'bg-canvas', fg: colors.textSoft, text: 'text-ink' },
  danger: { bg: 'bg-danger-soft', fg: colors.danger, text: 'text-danger' },
  amber: { bg: 'bg-amber-soft', fg: colors.amber, text: 'text-amber' },
}

export function IconTile({ icon: Icon, tone = 'brand', size = 44 }: { icon: IconComponent; tone?: Tone; size?: number }) {
  return <View className={`items-center justify-center rounded-[15px] ${tones[tone].bg}`} style={{ width: size, height: size }}>
    <Icon size={Math.round(size * 0.45)} color={tones[tone].fg}/>
  </View>
}

export function MetricCard({ icon, label, value, plain = false, tone, compact = false, onPress }: { icon: IconComponent; label: string; value: string; plain?: boolean; tone?: Tone; compact?: boolean; onPress?: () => void }) {
  const resolved = tone ?? (plain ? 'neutral' : 'brand')
  return <Card onPress={onPress} className={`flex-1 ${compact ? 'p-3.5' : 'min-h-[118px] min-w-[45%] justify-between'}`}>
    <IconTile icon={icon} tone={resolved} size={compact ? 34 : 40}/>
    <View className="mt-3">
      {compact
        ? <><Text className={`text-[22px] font-extrabold ${tones[resolved].text}`} numberOfLines={1} adjustsFontSizeToFit>{value}</Text><Text className="mt-0.5 text-xs text-muted" numberOfLines={2}>{label}</Text></>
        : <><Text className="text-xs font-medium text-muted" numberOfLines={2}>{label}</Text><Text className="mt-1 text-[19px] font-extrabold text-ink" numberOfLines={1} adjustsFontSizeToFit>{value}</Text></>}
    </View>
  </Card>
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <View className="mb-3 mt-6 flex-row items-center justify-between">
    <Text className="text-[17px] font-bold text-ink">{children}</Text>
    {action}
  </View>
}

export function TextLink({ children, onPress }: { children: ReactNode; onPress: () => void }) {
  return <Pressable accessibilityRole="link" hitSlop={8} onPress={onPress}><Text className="text-[13px] font-semibold text-brand">{children}</Text></Pressable>
}

export function Avatar({ initials, name, large = false }: { initials?: string; name?: string; large?: boolean }) {
  const text = initials ?? toInitials(name ?? '')
  return <View className={`${large ? 'h-[72px] w-[72px]' : 'h-11 w-11'} items-center justify-center rounded-full bg-brand-lime`}>
    <Text className={`${large ? 'text-2xl' : 'text-[15px]'} font-extrabold text-brand-dark`}>{text}</Text>
  </View>
}

export function Badge({ children, color = 'green' }: { children: ReactNode; color?: 'green' | 'red' | 'gray' | 'yellow' }) {
  const palette = { green: ['bg-brand-soft', 'text-brand'], red: ['bg-danger-soft', 'text-danger'], gray: ['bg-divider', 'text-ink-soft'], yellow: ['bg-amber-soft', 'text-amber'] }
  return <View className={`self-start rounded-full px-2.5 py-1 ${palette[color][0]}`}><Text className={`text-[11px] font-bold ${palette[color][1]}`}>{children}</Text></View>
}

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger'
const buttonStyles: Record<ButtonVariant, { box: string; text: string; icon: string }> = {
  primary: { box: 'bg-brand', text: 'text-white', icon: '#FFFFFF' },
  secondary: { box: 'bg-brand-soft', text: 'text-brand-dark', icon: colors.brandDark },
  outline: { box: 'border-[1.5px] border-line bg-surface', text: 'text-ink', icon: colors.text },
  danger: { box: 'bg-danger-soft', text: 'text-danger', icon: colors.danger },
}

/** `onPress` left undefined renders the button disabled, matching how screens already gate saving. */
export function PrimaryButton({ children, onPress, outline = false, variant, icon: Icon, loading = false, className = '' }: { children: ReactNode; onPress?: () => void; outline?: boolean; variant?: ButtonVariant; icon?: IconComponent; loading?: boolean; className?: string }) {
  const kind = variant ?? (outline ? 'secondary' : 'primary')
  const style = buttonStyles[kind]
  const disabled = !onPress || loading
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled, busy: loading }} disabled={disabled} onPress={onPress}
    className={`min-h-[54px] flex-row items-center justify-center gap-2 rounded-[18px] px-4 active:opacity-80 ${style.box} ${disabled && !loading ? 'opacity-50' : ''} ${className}`}
    style={kind === 'primary' && !disabled ? shadow.brand : undefined}>
    {loading ? <ActivityIndicator color={style.icon}/> : <>{Icon && <Icon size={19} color={style.icon}/>}<Text className={`text-[15px] font-bold ${style.text}`}>{children}</Text></>}
  </Pressable>
}

export function SearchBar({ value, onChangeText, placeholder }: { value: string; onChangeText: (value: string) => void; placeholder: string }) {
  return <View className="h-[52px] flex-row items-center gap-2.5 rounded-[18px] bg-surface px-4" style={shadow.card}>
    <Search size={20} color={colors.muted}/>
    <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.placeholder} accessibilityLabel={placeholder} className="h-full flex-1 text-[15px] text-ink"/>
  </View>
}

type Option<T extends string> = { value: T; label: string }

/** iOS-style segmented switch for 2–4 mutually exclusive options. */
export function Segmented<T extends string>({ options, value, onChange, className = '' }: { options: readonly Option<T>[]; value: T; onChange: (value: T) => void; className?: string }) {
  return <View className={`flex-row gap-1 rounded-2xl bg-track p-1 ${className}`}>
    {options.map(option => {
      const active = option.value === value
      return <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => onChange(option.value)}
        className={`min-h-[38px] flex-1 items-center justify-center rounded-xl px-1 ${active ? 'bg-surface' : ''}`} style={active ? shadow.segment : undefined}>
        <Text className={`text-center text-[13px] font-bold ${active ? 'text-ink' : 'text-muted'}`} numberOfLines={1}>{option.label}</Text>
      </Pressable>
    })}
  </View>
}

/** Pill filters; scrolls horizontally when `scroll` is set, otherwise wraps. */
export function Chips<T extends string>({ options, value, onChange, scroll = false, className = '' }: { options: readonly Option<T>[]; value: T; onChange: (value: T) => void; scroll?: boolean; className?: string }) {
  const items = options.map(option => {
    const active = option.value === value
    return <Pressable key={option.value || '__all'} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => onChange(option.value)}
      className={`h-[38px] items-center justify-center rounded-full px-4 ${active ? 'bg-ink' : 'border-[1.5px] border-line bg-surface'}`}>
      <Text className={`text-[13px] font-bold ${active ? 'text-white' : 'text-ink-soft'}`}>{option.label}</Text>
    </Pressable>
  })
  if (scroll) return <ScrollView horizontal showsHorizontalScrollIndicator={false} className={`-mx-5 ${className}`} contentContainerClassName="gap-2 px-5">{items}</ScrollView>
  return <View className={`flex-row flex-wrap gap-2 ${className}`}>{items}</View>
}

/** White card holding rows separated by hairlines. */
export function ListGroup({ children, className = '' }: { children: ReactNode; className?: string }) {
  const rows = Children.toArray(children).filter(Boolean)
  return <View className={`overflow-hidden rounded-3xl bg-surface ${className}`} style={shadow.card}>
    {rows.map((row, index) => <Fragment key={index}>{index > 0 && <View className="ml-4 h-px bg-divider"/>}{row}</Fragment>)}
  </View>
}

export function ListRow({ leading, title, subtitle, trailing, onPress, chevron = !!onPress, danger = false }: { leading?: ReactNode; title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode; onPress?: () => void; chevron?: boolean; danger?: boolean }) {
  const body = <>
    {leading}
    <View className="flex-1">
      {typeof title === 'string' ? <Text className={`text-[15px] font-bold ${danger ? 'text-danger' : 'text-ink'}`} numberOfLines={1}>{title}</Text> : title}
      {typeof subtitle === 'string' ? <Text className="mt-0.5 text-xs text-muted" numberOfLines={2}>{subtitle}</Text> : subtitle}
    </View>
    {trailing}
    {chevron && <ChevronRight size={18} color="#9AA39D"/>}
  </>
  const className = 'min-h-[68px] flex-row items-center gap-3 px-4 py-3'
  return onPress ? <Pressable onPress={onPress} className={`${className} active:bg-canvas`}>{body}</Pressable> : <View className={className}>{body}</View>
}

export function Notice({ message, tone = 'danger', className = '' }: { message?: string; tone?: 'danger' | 'info' | 'success'; className?: string }) {
  if (!message) return null
  const style = { danger: ['bg-danger-soft', 'text-danger', colors.danger], info: ['bg-amber-soft', 'text-amber', colors.amber], success: ['bg-brand-soft', 'text-brand-dark', colors.brand] }[tone]
  const Icon = tone === 'danger' ? CircleAlert : Info
  return <View className={`flex-row items-start gap-2.5 rounded-2xl p-3.5 ${style[0]} ${className}`}>
    <Icon size={18} color={style[2]}/>
    <Text className={`flex-1 text-[13px] leading-[19px] ${style[1]}`}>{message}</Text>
  </View>
}

export function LoadMore({ hasMore, loading, error, onPress }: { hasMore: boolean; loading: boolean; error?: string; onPress: () => void }) {
  if (!hasMore) return null
  return <View className="mt-3 gap-3">
    <Notice message={error}/>
    <PrimaryButton variant="secondary" loading={loading} onPress={onPress}>Load more</PrimaryButton>
  </View>
}

export function EmptyState({ icon: Icon, title, message, action }: { icon: IconComponent; title: string; message?: string; action?: ReactNode }) {
  return <View className="items-center px-6 py-12">
    <View className="h-16 w-16 items-center justify-center rounded-3xl bg-surface" style={shadow.card}><Icon size={28} color={colors.muted}/></View>
    <Text className="mt-4 text-center text-base font-bold text-ink">{title}</Text>
    {message && <Text className="mt-1 text-center text-[13px] leading-[19px] text-muted">{message}</Text>}
    {action && <View className="mt-5 w-full">{action}</View>}
  </View>
}

export function Loading() {
  return <View className="items-center py-16"><ActivityIndicator size="large" color={colors.brand}/></View>
}

export function SummaryRow({ label, value, strong = false, danger = false, positive = false }: { label: string; value: string; strong?: boolean; danger?: boolean; positive?: boolean }) {
  const valueColor = danger ? 'text-danger' : positive ? 'text-brand' : 'text-ink'
  if (strong) return <View className="mt-1.5 flex-row items-center justify-between border-t border-dashed border-line pt-3">
    <Text className="text-[15px] font-bold text-ink">{label}</Text>
    <Text className={`text-lg font-extrabold ${valueColor}`}>{value}</Text>
  </View>
  return <View className="flex-row justify-between py-1.5">
    <Text className="text-sm text-muted">{label}</Text>
    <Text className={`text-sm font-bold ${valueColor}`}>{value}</Text>
  </View>
}

/** Small "label / big value" card used at the top of stock and payment forms. */
export function InfoCard({ label, value, hint, tone = 'brand' }: { label: string; value: string; hint?: string; tone?: 'brand' | 'danger' }) {
  return <View className="overflow-hidden rounded-3xl bg-brand-deep p-5">
    <View className="absolute -right-12 -top-14 h-44 w-44 rounded-full bg-[rgba(185,242,124,0.10)]"/>
    <Text className="text-[13px] text-[rgba(255,255,255,0.75)]">{label}</Text>
    <Text className={`mt-1 text-[28px] font-extrabold ${tone === 'danger' ? 'text-[#FFC9A8]' : 'text-white'}`}>{value}</Text>
    {hint ? <Text className="mt-1 text-[13px] text-[rgba(255,255,255,0.75)]">{hint}</Text> : null}
  </View>
}
