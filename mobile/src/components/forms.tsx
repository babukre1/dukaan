import { useState, type ReactNode } from 'react'
import { View, type TextInputProps } from 'react-native'
import { Notice } from '@/components/ui'
import { colors } from '@/constants/design'
import { Text, TextInput } from '@/providers/language'

export function FormField({ label, error, hint, trailing, multiline, onFocus, onBlur, ...props }: TextInputProps & { label: string; error?: string; hint?: string; trailing?: ReactNode }) {
  const [focused, setFocused] = useState(false)
  const border = error ? 'border-danger' : focused ? 'border-brand' : 'border-line'
  return <View className="mt-4">
    <Text className="mb-2 text-[13px] font-semibold text-ink-soft">{label}</Text>
    <View className={`flex-row items-center rounded-2xl border-[1.5px] bg-surface ${border}`}>
      <TextInput {...props} multiline={multiline} placeholderTextColor={colors.placeholder}
        onFocus={event => { setFocused(true); onFocus?.(event) }}
        onBlur={event => { setFocused(false); onBlur?.(event) }}
        className={`flex-1 px-4 text-[15px] text-ink ${multiline ? 'min-h-[96px] py-3.5' : 'h-[52px]'}`}
        style={multiline ? { textAlignVertical: 'top' } : undefined}/>
      {trailing}
    </View>
    {hint && !error ? <Text className="mt-1.5 text-xs text-muted">{hint}</Text> : null}
    {error ? <Text className="mt-1.5 text-xs text-danger">{error}</Text> : null}
  </View>
}

export function FormError({ message }: { message: string }) {
  return <Notice message={message} className="mt-4"/>
}

export function FieldLabel({ children }: { children: string }) {
  return <Text className="mb-2 mt-4 text-[13px] font-semibold text-ink-soft">{children}</Text>
}
