import { useQuery } from '@tanstack/react-query'
import { MessageCircleWarning } from 'lucide-react'

import { isChannelSendable } from '@chat-crm/contracts'

import { getSetupStatus } from '@/services/setup.service'
import { getConfig } from '@/services/whatsapp.service'
import { useAuthStore } from '@/stores/auth-store'

export type WhatsappBannerReason =
  | 'sending'
  | 'webhook'
  | 'both'
  | 'unknown'

const MESSAGES: Record<WhatsappBannerReason, string> = {
  sending: 'WhatsApp no puede enviar mensajes: falta el token de acceso.',
  webhook: 'WhatsApp no puede recibir mensajes: falta la conexión del webhook.',
  both: 'WhatsApp no está conectado: faltan el token de envío y la conexión del webhook.',
  unknown: 'WhatsApp todavía no está conectado.',
}

export function WhatsappBanner({
  visible,
  reason = 'unknown',
}: {
  visible: boolean
  reason?: WhatsappBannerReason
}) {
  if (!visible) return null

  return (
    <div className='border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900'>
      <div className='flex flex-wrap items-center justify-center gap-2'>
        <MessageCircleWarning aria-hidden className='size-4 shrink-0' />
        <span>{MESSAGES[reason]}</span>
        <a
          href='/settings/integrations/whatsapp'
          className='font-medium underline underline-offset-4'
        >
          Conectar ahora
        </a>
      </div>
    </div>
  )
}

export function WhatsappSetupBanner() {
  const businessId = useAuthStore((state) => state.auth.company?.id)

  const { data: setup } = useQuery({
    queryKey: ['setup', 'status'],
    queryFn: getSetupStatus,
    staleTime: 60 * 1000,
  })

  const { data: config, isLoading } = useQuery({
    queryKey: ['whatsapp', 'config', businessId],
    queryFn: () => getConfig(businessId ?? undefined),
    enabled: !!businessId,
    staleTime: 60 * 1000,
  })

  // No active company yet: fall back to the setup status only.
  if (!businessId) {
    const visible = Boolean(setup?.initialized && !setup.hasWhatsapp)
    return <WhatsappBanner visible={visible} reason='unknown' />
  }

  // Avoid flashing a false positive while the channel config loads.
  if (isLoading) return null

  if (!setup?.initialized) return null

  const sendingMissing =
    !config || !config.hasCredentials || !isChannelSendable(config.status)
  const webhookMissing = !config?.webhookUrl?.trim()

  if (!sendingMissing && !webhookMissing && setup.hasWhatsapp) {
    return <WhatsappBanner visible={false} />
  }

  const reason: WhatsappBannerReason =
    sendingMissing && webhookMissing
      ? 'both'
      : sendingMissing
        ? 'sending'
        : webhookMissing
          ? 'webhook'
          : 'unknown'

  return <WhatsappBanner visible reason={reason} />
}