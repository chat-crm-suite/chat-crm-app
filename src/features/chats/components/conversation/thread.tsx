import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ComponentProps,
  type KeyboardEvent,
  type TouchEvent,
  type WheelEvent,
} from 'react'
import type { ChannelType } from '@chat-crm/contracts'
import { ArrowDownIcon, Loader2, MessageSquareDashed } from 'lucide-react'
import { zonedDateKey } from '@/lib/datetime'
import { cn } from '@/lib/utils'
import { useCompanyTimezone } from '@/hooks/use-company-timezone'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '@/components/ui/message-scroller'
import { Skeleton } from '@/components/ui/skeleton'
import { chatBuilder } from '../../builders/chat.builder'
import { sortChronologically } from '../../lib/thread-state'
import type { ChatMessage } from '../../types/chat.domain'
import { initials } from './identity'
import { MessageRow, type SenderView } from './message-row'

type ThreadRow = {
  kind: 'messages'
  id: string
  /** Date marker for the first group of a day; the scroller sees only items. */
  label?: string
  messages: ChatMessage[]
}

const EMPTY_PAGE_STARTS = new Set<string>()
const LOAD_OLDER_THRESHOLD = 240
/** Keep the old cursor message this far below the viewport top after a load. */
const PREPEND_CURSOR_GAP = 24

/**
 * Sorts ascending and groups rows by date; consecutive messages from the same
 * author share one scroller item so the surface breathes like a team thread.
 * The date marker lives inside that item: the scroller only understands direct
 * item children, and the first one must move when a page is prepended.
 * `pageStarts` breaks the group at each page's oldest message so that movement
 * cannot be hidden by a merged first row.
 */
function buildRows(
  messages: ChatMessage[],
  timeZone: string,
  pageStarts: ReadonlySet<string>
): ThreadRow[] {
  const rows: ThreadRow[] = []
  const sorted = sortChronologically(messages)

  let currentDate = ''
  let pendingLabel: string | undefined
  let dateChanged = false

  for (const message of sorted) {
    const dateKey = zonedDateKey(new Date(message.timestamp), timeZone)
    if (dateKey !== currentDate) {
      currentDate = dateKey
      pendingLabel = chatBuilder.label.date(dateKey, timeZone)
      dateChanged = true
    }

    const last = rows[rows.length - 1]
    const lastMessage = last?.messages.at(-1) ?? null
    if (
      !dateChanged &&
      !pageStarts.has(message.id) &&
      last &&
      lastMessage?.sender.id === message.sender.id
    ) {
      last.messages.push(message)
    } else {
      rows.push({
        kind: 'messages',
        id: message.id,
        label: pendingLabel,
        messages: [message],
      })
      pendingLabel = undefined
      dateChanged = false
    }
  }

  return rows
}

/** Loading skeleton rows: varied widths, never a pattern. */
const SKELETON_ROWS = [
  { width: 'w-40', mine: false },
  { width: 'w-56', mine: true },
  { width: 'w-24', mine: true },
  { width: 'w-52', mine: false },
  { width: 'w-44', mine: true },
] as const

/**
 * Resolves the sender line identity for one message. Member messages are
 * "Tú" when they match the signed-in member; other teammates stay "Agente"
 * until the API can resolve real member names.
 */
function resolveSender(
  message: ChatMessage,
  {
    customerName,
    currentMemberId,
    currentMemberName,
  }: {
    customerName: string
    currentMemberId?: string
    currentMemberName?: string
  }
): SenderView {
  if (message.sender.type === 'customer') {
    return {
      name: customerName,
      initials: initials(customerName),
    }
  }

  if (message.sender.type === 'system' || message.sender.type === 'bot') {
    const name = message.sender.type === 'system' ? 'Sistema' : 'Asistente'
    return { name, initials: initials(name) }
  }

  const isMine = currentMemberId
    ? message.sender.id === currentMemberId
    : message.sender.type === 'member'

  if (isMine) {
    const memberName = currentMemberName ?? 'Tú'
    return { name: 'Tú', initials: initials(memberName) }
  }

  return { name: 'Agente', initials: initials('Agente') }
}

export function ConversationThread({
  messages,
  pageStarts = EMPTY_PAGE_STARTS,
  loading = false,
  customerName,
  currentMemberId,
  currentMemberName,
  onRetry,
  onResendSticker,
  channelType,
  hasOlder = false,
  isLoadingOlder = false,
  onLoadOlder,
  className,
}: {
  messages: ChatMessage[]
  /** Oldest id of each loaded page; starts a new group at page boundaries. */
  pageStarts?: ReadonlySet<string>
  loading?: boolean
  customerName: string
  currentMemberId?: string
  currentMemberName?: string
  onRetry: (message: ChatMessage) => void
  onResendSticker?: ComponentProps<typeof MessageRow>['onResendSticker']
  /** Channel of the conversation: picks channel-specific message views. */
  channelType?: ChannelType | null
  /** The thread has pages above the ones already loaded. */
  hasOlder?: boolean
  /** A page of older messages is on its way. */
  isLoadingOlder?: boolean
  /** Asks for the previous page; fired when the user scrolls up near the top. */
  onLoadOlder?: () => void
  className?: string
}) {
  const timeZone = useCompanyTimezone()
  const rows = useMemo(
    () => buildRows(messages, timeZone, pageStarts),
    [messages, timeZone, pageStarts]
  )
  const isEmpty = !loading && messages.length === 0

  // One older page per upward gesture: a sentinel would keep firing while the
  // content grows, so the scroll position itself is the trigger.
  const rootRef = useRef<HTMLDivElement>(null)
  const loadArmed = useRef(true)
  const touchY = useRef(0)
  /** Oldest loaded message when the request starts; the cursor of the page. */
  const pendingCursor = useRef<string | null>(null)

  useEffect(() => {
    if (!isLoadingOlder) loadArmed.current = true
  }, [isLoadingOlder])

  // The library misses the prepend, so after older rows land put their cursor
  // message a bit below the top. The scrollbar moves down and the top no
  // longer triggers another page while the user reads.
  useLayoutEffect(() => {
    const cursorId = pendingCursor.current
    if (!cursorId) return
    pendingCursor.current = null

    // An append (or a failed page) keeps the same oldest message: nothing to do.
    if (messages[0]?.id === cursorId) return

    const viewport = rootRef.current?.querySelector<HTMLElement>(
      '[data-slot="message-scroller-viewport"]'
    )
    const anchor = viewport?.querySelector<HTMLElement>(
      `[data-message-id="${cursorId}"]`
    )
    if (!viewport || !anchor) return

    const offset =
      anchor.getBoundingClientRect().top -
      viewport.getBoundingClientRect().top +
      viewport.scrollTop
    viewport.scrollTop = Math.max(0, offset - PREPEND_CURSOR_GAP)
  }, [messages])

  const triggerLoad = () => {
    if (!loadArmed.current || !hasOlder || isLoadingOlder) return
    loadArmed.current = false
    pendingCursor.current = messages[0]?.id ?? null
    onLoadOlder?.()
  }

  // Only a real upward gesture may load history: layout/anchor scrolls must
  // never chain pages.
  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (event.deltaY >= 0) return
    if (event.currentTarget.scrollTop > LOAD_OLDER_THRESHOLD) return
    triggerLoad()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowUp', 'PageUp', 'Home'].includes(event.key)) return
    if (event.currentTarget.scrollTop > LOAD_OLDER_THRESHOLD) return
    triggerLoad()
  }

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchY.current = event.touches[0]?.clientY ?? 0
  }

  const handleTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    const y = event.touches[0]?.clientY ?? 0
    const pullingDown = y > touchY.current
    touchY.current = y

    if (!pullingDown) return
    if (event.currentTarget.scrollTop > LOAD_OLDER_THRESHOLD) return
    triggerLoad()
  }

  return (
    <div
      ref={rootRef}
      className={cn('flex min-h-0 flex-1 flex-col', className)}
    >
      <div className='relative min-h-0 flex-1'>
        <MessageScrollerProvider autoScroll defaultScrollPosition='end'>
          <MessageScroller>
            <MessageScrollerViewport
              aria-label='Conversación'
              onKeyDown={handleKeyDown}
              onTouchMove={handleTouchMove}
              onTouchStart={handleTouchStart}
              onWheel={handleWheel}
              preserveScrollOnPrepend={false}
            >
              <MessageScrollerContent
                aria-busy={loading}
                className='gap-4 px-3 py-4 sm:px-6'
              >
                {loading && (
                  <div
                    aria-hidden
                    className='flex flex-1 flex-col justify-end gap-3 py-2'
                  >
                    {SKELETON_ROWS.map((row) => (
                      <Skeleton
                        key={row.width}
                        className={cn(
                          'h-9 max-w-full rounded-2xl',
                          row.width,
                          row.mine && 'self-end'
                        )}
                      />
                    ))}
                  </div>
                )}

                {isEmpty && (
                  <div className='flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center'>
                    <span className='bg-muted text-muted-foreground flex size-11 items-center justify-center rounded-full'>
                      <MessageSquareDashed className='size-5' />
                    </span>
                    <p className='text-sm font-medium'>Aún no hay mensajes</p>
                    <p className='text-muted-foreground max-w-64 text-xs'>
                      Escribe el primero para iniciar la conversación con{' '}
                      {customerName}.
                    </p>
                  </div>
                )}

                {!loading &&
                  rows.map((row, index) => (
                    <MessageScrollerItem key={row.id} messageId={row.id}>
                      <div className='flex flex-col gap-3'>
                        {row.label && (
                          <div className='text-muted-foreground flex min-h-4 w-full items-center gap-2 text-xs'>
                            <span
                              aria-hidden
                              className='bg-border h-px min-w-0 flex-1'
                            />
                            <span className='inline-flex items-center'>
                              {row.label}
                              {index === 0 && (
                                <span
                                  aria-hidden={!isLoadingOlder}
                                  className={cn(
                                    'inline-flex overflow-hidden transition-[width,margin-left,opacity] duration-200 ease-out motion-reduce:transition-none',
                                    isLoadingOlder
                                      ? 'ml-1.5 w-3 opacity-100'
                                      : 'ml-0 w-0 opacity-0'
                                  )}
                                >
                                  <Loader2
                                    className={cn(
                                      'text-muted-foreground size-3 shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none',
                                      isLoadingOlder
                                        ? 'scale-100 animate-spin'
                                        : 'scale-75'
                                    )}
                                  />
                                </span>
                              )}
                            </span>
                            <span
                              aria-hidden
                              className='bg-border h-px min-w-0 flex-1'
                            />
                          </div>
                        )}
                        {row.messages.map((message) => (
                          <MessageRow
                            key={message.id}
                            message={message}
                            sender={resolveSender(message, {
                              customerName,
                              currentMemberId,
                              currentMemberName,
                            })}
                            onRetry={onRetry}
                            onResendSticker={onResendSticker}
                            channelType={channelType}
                          />
                        ))}
                      </div>
                    </MessageScrollerItem>
                  ))}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton className='max-sm:size-11'>
              <ArrowDownIcon />
              <span className='sr-only'>Ir al final de la conversación</span>
            </MessageScrollerButton>
          </MessageScroller>
        </MessageScrollerProvider>
      </div>
    </div>
  )
}
