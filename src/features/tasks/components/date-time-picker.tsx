import { useState } from 'react'
import { CalendarDays, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

const pad = (value: number) => String(value).padStart(2, '0')

/** `YYYY-MM-DDTHH:mm` -> local calendar date (noon avoids DST edges). */
function parseDate(value: string): Date | undefined {
  const [year, month, day] = value.split('-').map(Number)
  return year && month && day ? new Date(year, month - 1, day, 12) : undefined
}

function toInputDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function display(value: string): string {
  const date = parseDate(value)
  if (!date) return ''
  const day = date.toLocaleDateString('es', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  return `${day} · ${value.split('T')[1] ?? ''}`
}

type Props = {
  id?: string
  /** Wall-clock `YYYY-MM-DDTHH:mm` in the company timezone. */
  value?: string
  onChange: (value: string | undefined) => void
  disabled?: boolean
  placeholder?: string
  className?: string
}

/** shadcn date picker + an optional time (defaults to the end of the day). */
export function DateTimePicker({
  id,
  value,
  onChange,
  disabled,
  placeholder = 'Elegir fecha',
  className,
}: Props) {
  const [open, setOpen] = useState(false)
  const [datePart, time = ''] = (value ?? '').split('T')
  const selected = datePart ? parseDate(datePart) : undefined

  const commit = (nextDate?: Date, nextTime?: string) => {
    const day = nextDate ? toInputDate(nextDate) : datePart
    if (!day) return onChange(undefined)
    onChange(`${day}T${nextTime || time || '18:00'}`)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className={cn('flex gap-1', className)}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type='button'
            variant='outline'
            disabled={disabled}
            className={cn(
              'w-full flex-1 justify-start font-normal',
              !value && 'text-muted-foreground'
            )}
          >
            <CalendarDays className='size-4' aria-hidden />
            <span className='truncate'>
              {value ? display(value) : placeholder}
            </span>
          </Button>
        </PopoverTrigger>
        {value && !disabled && (
          <Button
            type='button'
            variant='ghost'
            size='icon'
            aria-label='Quitar fecha'
            onClick={() => onChange(undefined)}
          >
            <X className='size-4' />
          </Button>
        )}
      </div>
      <PopoverContent className='w-auto p-0' align='start'>
        <Calendar
          mode='single'
          selected={selected}
          defaultMonth={selected}
          onSelect={(date) => {
            if (!date) return
            commit(date, time)
            setOpen(false)
          }}
        />
        <div className='flex items-end gap-3 border-t p-3'>
          <div className='space-y-1.5'>
            <Label htmlFor={id ? `${id}-time` : undefined} className='text-xs'>
              Hora
            </Label>
            <Input
              id={id ? `${id}-time` : undefined}
              type='time'
              value={time || '18:00'}
              onChange={(event) => commit(selected, event.target.value)}
              className='h-9 w-32'
            />
          </div>
          <p className='text-muted-foreground ms-auto text-xs'>
            Sin hora: fin del día
          </p>
        </div>
      </PopoverContent>
    </Popover>
  )
}
