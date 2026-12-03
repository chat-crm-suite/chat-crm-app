import { format, isThisYear } from 'date-fns'
import { es } from 'date-fns/locale'
import { zonedDateKey } from '@/lib/datetime'

export const chatBuilder = {
  label: {
    date: (dateKey: string, timeZone: string = '') => getChatDateLabel(dateKey, timeZone),
  },
}

function getChatDateLabel(dateKey: string, timeZone: string): string {
  const d = new Date(`${dateKey}T00:00:00`)

  const todayKey = zonedDateKey(new Date(), timeZone)
  if (dateKey === todayKey) return 'Hoy'

  const yesterday = new Date(`${todayKey}T00:00:00`)
  yesterday.setDate(yesterday.getDate() - 1)
  const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`
  if (dateKey === yesterdayKey) return 'Ayer'

  const diffDays = Math.round(
    (new Date(`${todayKey}T00:00:00`).getTime() - d.getTime()) / 86_400_000
  )
  if (diffDays <= 7) return format(d, 'EEEE', { locale: es })
  if (isThisYear(d)) return format(d, "d 'de' MMMM", { locale: es })
  return format(d, "d 'de' MMMM 'de' yyyy", { locale: es })
}
