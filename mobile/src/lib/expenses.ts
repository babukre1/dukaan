import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { mobileApi } from './api'

export function businessDate(offset=0) {
  const somalia = new Date(Date.now()+3*60*60*1000)
  somalia.setUTCDate(somalia.getUTCDate()+offset)
  return somalia.toISOString().slice(0,10)
}
export const expenseError = (reason:unknown) => reason instanceof Error ? reason.message : 'Something went wrong'
export function useExpenseAccess() {
  const [canWrite,setCanWrite] = useState(false)
  useFocusEffect(useCallback(() => {
    let active = true
    setCanWrite(false)
    mobileApi.subscription().then(subscription => {
      if (active) setCanWrite(subscription?.access === 'FULL')
    }).catch(() => undefined)
    return () => { active = false }
  },[]))
  return canWrite
}

