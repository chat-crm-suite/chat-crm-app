import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { COMPANY_PROFILE_KEY, getCompanyProfile } from '@/services/company.service'
import { useAuthStore } from '@/stores/auth-store'
import { safeTimeZone } from '@/lib/datetime'

/** Company timezone for rendering instants, with browser fallback. */
export function useCompanyTimezone(): string {
  const timeZone = useAuthStore((state) => state.auth.company.timezone)
  return safeTimeZone(timeZone)
}

/** Resolves the active company's timezone once per session and stores it. */
export function useCompanyTimezoneSync(): void {
  const companyId = useAuthStore((state) => state.auth.company.id)
  const setCompanyTimezone = useAuthStore(
    (state) => state.auth.setCompanyTimezone
  )
  const { data } = useQuery({
    queryKey: COMPANY_PROFILE_KEY,
    queryFn: getCompanyProfile,
    enabled: !!companyId,
    staleTime: 5 * 60_000,
  })

  useEffect(() => {
    if (data?.timezone) setCompanyTimezone(data.timezone)
  }, [data?.timezone, setCompanyTimezone])
}
