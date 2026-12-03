import { useEffect, useState } from 'react'
import * as chrono from 'chrono-node'
import { es as dayPickerLocale } from 'date-fns/locale'
import { CalendarIcon, X } from 'lucide-react'
import { toZonedInputValue } from '@/lib/datetime'
import { Calendar } from '@/components/ui/calendar'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { copy } from '../copy'

const pad = (value: number) => String(value).padStart(2, '0')

/** `YYYY-MM-DDTHH:mm` -> local calendar date (noon avoids DST edges). */
function toCalendarDate(value?: string): Date | undefined {
  if (!value) return undefined
  const [datePart] = value.split('T')
  const [year, month, day] = datePart.split('-').map(Number)
  return year && month && day ? new Date(year, month - 1, day, 12) : undefined
}

function toInputDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function currentTime(value?: string): string {
  return value?.split('T')[1]?.slice(0, 5) || '18:00'
}

function formatValue(value?: string): string {
  const date = toCalendarDate(value)
  if (!date) return ''
  const [time = '18:00'] = value?.split('T').slice(1) ?? []
  return `${date.toLocaleDateString('es', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })}, ${time}`
}

const HAS_TIME = /\d{1,2}:\d{2}|\b(?:am|pm|a\.m\.|p\.m\.)\b/i

function parseNatural(raw: string): Date | null {
  return chrono.es.parseDate(raw) ?? chrono.parseDate(raw)
}

type Props = {
  id?: string
  /** Wall-clock `YYYY-MM-DDTHH:mm` in the company timezone. */
  value?: string
  onChange: (value: string | undefined) => void
  timeZone: string
  disabled?: boolean
}

/**
 * Natural-language due date (shadcn pattern): type "mañana", "en 2 días",
 * "15 dic 10:00" or pick it from the calendar. The form keeps a wall-clock
 * string in the company timezone.
 */
export function NaturalDatePicker({
  id,
  value,
  onChange,
  timeZone,
  disabled,
}: Props) {
  const [open, setOpen] = useState(false)
  const [typing, setTyping] = useState(false)
  const [text, setText] = useState(() => formatValue(value))

  useEffect(() => {
    if (!typing) setText(formatValue(value))
  }, [value, typing])

  const commit = (raw: string) => {
    setText(raw)
    if (!raw.trim()) {
      onChange(undefined)
      return
    }

    const parsed = parseNatural(raw)
    if (!parsed) return

    const wall = toZonedInputValue(parsed, timeZone)
    onChange(
      HAS_TIME.test(raw)
        ? wall
        : `${wall.split('T')[0]}T${currentTime(value)}`
    )
  }

  const finish = () => {
    setTyping(false)
    const parsed = text.trim() ? parseNatural(text) : null
    if (!parsed) {
      setText(formatValue(value))
      return
    }
    const wall = toZonedInputValue(parsed, timeZone)
    const next = HAS_TIME.test(text)
      ? wall
      : `${wall.split('T')[0]}T${currentTime(value)}`
    onChange(next)
    setText(formatValue(next))
  }

  const chooseDate = (date: Date | undefined) => {
    if (!date) {
      onChange(undefined)
      setText('')
      setOpen(false)
      return
    }
    const next = `${toInputDate(date)}T${currentTime(value)}`
    onChange(next)
    setText(formatValue(next))
    setTyping(false)
    setOpen(false)
  }

  return (
    <div className='space-y-1.5'>
      <InputGroup data-disabled={disabled || undefined}>
        <InputGroupInput
          id={id}
          value={text}
          placeholder={copy.formDuePlaceholder}
          disabled={disabled}
          onChange={(event) => commit(event.target.value)}
          onFocus={() => setTyping(true)}
          onBlur={finish}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setOpen(true)
            }
          }}
        />
        <InputGroupAddon align='inline-end'>
          {value && !disabled && (
            <InputGroupButton
              variant='ghost'
              size='icon-xs'
              aria-label={copy.clearDate}
              onClick={() => {
                onChange(undefined)
                setText('')
              }}
            >
              <X />
            </InputGroupButton>
          )}
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <InputGroupButton
                variant='ghost'
                size='icon-xs'
                aria-label={copy.pickDate}
                disabled={disabled}
              >
                <CalendarIcon />
              </InputGroupButton>
            </PopoverTrigger>
            <PopoverContent
              className='w-auto overflow-hidden p-0'
              align='end'
              sideOffset={8}
            >
              <Calendar
                mode='single'
                locale={dayPickerLocale}
                selected={toCalendarDate(value)}
                captionLayout='dropdown'
                defaultMonth={toCalendarDate(value)}
                onSelect={chooseDate}
              />
            </PopoverContent>
          </Popover>
        </InputGroupAddon>
      </InputGroup>
      <p className='text-muted-foreground px-1 text-xs'>
        {value ? copy.duePreview(formatValue(value)) : copy.dueEmptyPreview}
      </p>
    </div>
  )
}
