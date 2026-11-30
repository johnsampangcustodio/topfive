import { useEffect, useState } from 'react'
import { dateKey, millisecondsToMidnight } from './domain/dates'

export function useToday() {
  const [today, setToday] = useState(() => dateKey(new Date()))
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function refresh() {
      clearTimeout(timer)
      const now = new Date()
      setToday(dateKey(now))
      timer = setTimeout(refresh, millisecondsToMidnight(now) + 30)
    }
    refresh()
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return today
}
