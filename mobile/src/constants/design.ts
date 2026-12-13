import type { ViewStyle } from 'react-native'

export const colors = {
  brand: '#0B7A3B',
  brandDark: '#065C2B',
  brandDeep: '#053D1E',
  brandSoft: '#E7F5EC',
  lime: '#D9F2CB',
  accent: '#B9F27C',
  background: '#F2F5F3',
  surface: '#FFFFFF',
  text: '#0F1A14',
  textSoft: '#3D4A42',
  muted: '#66726A',
  placeholder: '#8A948D',
  line: '#E3E8E5',
  danger: '#C8283A',
  dangerSoft: '#FDECEE',
  amber: '#9A5B00',
  amberSoft: '#FFF4DB',
  // Older names kept so existing call sites keep working.
  green: '#0B7A3B',
  greenDark: '#065C2B',
  greenSoft: '#E7F5EC',
}

export const shadow = {
  card: { boxShadow: '0px 1px 2px rgba(15, 26, 20, 0.04), 0px 8px 24px rgba(15, 26, 20, 0.06)' } as ViewStyle,
  button: { boxShadow: '0px 4px 14px rgba(15, 26, 20, 0.07)' } as ViewStyle,
  brand: { boxShadow: '0px 8px 18px rgba(11, 122, 59, 0.28)' } as ViewStyle,
  nav: { boxShadow: '0px -6px 24px rgba(15, 26, 20, 0.08)' } as ViewStyle,
  segment: { boxShadow: '0px 2px 8px rgba(15, 26, 20, 0.10)' } as ViewStyle,
}

export const methodLabels = { CASH: 'Cash', MOBILE_MONEY: 'Mobile money', OTHER: 'Other' } as const
export const methodLabel = (value: string) => methodLabels[value as keyof typeof methodLabels] ?? value

export const initials = (name: string) => name.split(' ').filter(Boolean).map(part => part[0]).join('').slice(0, 2).toUpperCase()

export const money = (value: number | string) => `$ ${Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
