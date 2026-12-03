import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Check, UserRoundPlus, UserRoundSearch, X } from 'lucide-react'
import { toast } from 'sonner'
import type { CreateCustomerInput, CustomerResponse } from '@chat-crm/contracts'
import {
  createCustomer,
  customerConflictOf,
  getCustomerRow,
  searchCustomers,
} from '@/services/customers.service'
import { getApiErrorMessage } from '@/lib/api-error'
import { useDebouncedCallback } from '@/hooks/use-debounced-callback'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { MonogramAvatar } from '@/components/data-grid'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { copy } from '../copy'

export type CustomerRef = { id: string; name: string }

const nameOf = (customer: {
  displayName?: string | null
  firstName?: string | null
  lastName?: string | null
  phoneNumber?: string | null
}) => {
  const full = [customer.firstName, customer.lastName].filter(Boolean).join(' ')
  return customer.displayName || full || customer.phoneNumber || 'Cliente'
}

type Props = {
  customerId?: string | null
  customerName?: string | null
  onChange: (customer: CustomerRef | null) => void
  disabled?: boolean
  className?: string
}

/**
 * Typeahead over `GET /customers/search` (name, phone or email). Only an
 * existing customer can be linked; a new one is created inline and selected.
 */
export function CustomerPicker({
  customerId,
  customerName,
  onChange,
  disabled,
  className,
}: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [term, setTerm] = useState('')
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')

  const debouncedSetTerm = useDebouncedCallback((value: string) => {
    setTerm(value)
  }, 300)

  const search = (value: string) => {
    setQuery(value)
    debouncedSetTerm(value)
  }

  const matches = useQuery({
    queryKey: ['customers', 'search', term],
    queryFn: () => searchCustomers(term),
    enabled: open && !creating,
    staleTime: 30_000,
  })

  const pick = (customer: { id: string; displayName?: string | null } & Record<string, unknown>) => {
    onChange({ id: customer.id, name: nameOf(customer) })
    setOpen(false)
    setCreating(false)
    setQuery('')
    setTerm('')
  }

  const create = useMutation({
    mutationFn: (input: CreateCustomerInput) => createCustomer(input),
    onSuccess: (result) => {
      toast.success('Cliente creado')
      pick(result.customer)
    },
    onError: async (error) => {
      const conflict = customerConflictOf(error)
      if (conflict) {
        try {
          pick(await getCustomerRow(conflict.customerId))
          toast.info(copy.customerExists)
          return
        } catch {
          // Fall through to the generic error.
        }
      }
      toast.error(getApiErrorMessage(error, copy.customerSearchError))
    },
  })

  const startCreating = () => {
    setCreating(true)
    setNewName(query.trim())
    setNewPhone('')
  }

  const submitCreate = () => {
    if (!newName.trim()) return
    create.mutate({
      displayName: newName.trim(),
      ...(newPhone.trim() ? { phoneNumber: newPhone.trim() } : {}),
    })
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) {
          setCreating(false)
          setQuery('')
          setTerm('')
        }
      }}
    >
      <div className={cn('flex gap-1', className)}>
        <PopoverTrigger asChild>
          <Button
            type='button'
            variant='outline'
            disabled={disabled}
            className={cn(
              'w-full flex-1 justify-start font-normal',
              !customerName && 'text-muted-foreground'
            )}
          >
            <UserRoundSearch className='size-4' aria-hidden />
            <span className='truncate'>
              {customerName ?? copy.chooseCustomer}
            </span>
          </Button>
        </PopoverTrigger>
        {customerId && !disabled && (
          <Button
            type='button'
            variant='ghost'
            size='icon'
            aria-label='Quitar cliente'
            onClick={() => onChange(null)}
          >
            <X className='size-4' />
          </Button>
        )}
      </div>
      <PopoverContent align='start' className='w-[22rem] p-0'>
        {creating ? (
          <div className='space-y-3 p-4'>
            <p className='text-sm font-medium'>{copy.createCustomer}</p>
            <div className='space-y-1.5'>
              <Label htmlFor='new-customer-name'>{copy.newCustomerName}</Label>
              <Input
                id='new-customer-name'
                autoFocus
                value={newName}
                maxLength={200}
                onChange={(event) => setNewName(event.target.value)}
              />
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='new-customer-phone'>{copy.newCustomerPhone}</Label>
              <Input
                id='new-customer-phone'
                value={newPhone}
                maxLength={20}
                inputMode='tel'
                onChange={(event) => setNewPhone(event.target.value)}
              />
            </div>
            <div className='flex justify-end gap-2'>
              <Button
                type='button'
                variant='ghost'
                size='sm'
                onClick={() => setCreating(false)}
              >
                Cancelar
              </Button>
              <Button
                type='button'
                size='sm'
                disabled={!newName.trim() || create.isPending}
                onClick={submitCreate}
              >
                {copy.newCustomerCreate}
              </Button>
            </div>
          </div>
        ) : (
          <Command shouldFilter={false}>
            <CommandInput
              value={query}
              onValueChange={search}
              placeholder={copy.searchCustomer}
              className='h-9 py-0'
            />
            <CommandList>
              {matches.isPending ? (
                <div className='text-muted-foreground px-3 py-6 text-sm'>
                  Buscando…
                </div>
              ) : (
                <>
                  <CommandEmpty>{copy.noCustomerResults}</CommandEmpty>
                  {(matches.data ?? []).length > 0 && (
                    <CommandGroup>
                      {(matches.data ?? []).map((customer: CustomerResponse) => (
                        <CommandItem
                          key={customer.id}
                          value={customer.id}
                          onSelect={() => pick(customer)}
                        >
                          <MonogramAvatar
                            size='sm'
                            name={nameOf(customer)}
                            tintKey={customer.id}
                            src={customer.avatarUrl ?? undefined}
                          />
                          <div className='min-w-0 flex-1'>
                            <span className='block truncate'>
                              {nameOf(customer)}
                            </span>
                            {customer.phoneNumber && (
                              <span className='text-muted-foreground block truncate text-xs'>
                                {customer.phoneNumber}
                              </span>
                            )}
                          </div>
                          <Check
                            className={cn(
                              'ms-auto size-4',
                              customer.id === customerId
                                ? 'opacity-100'
                                : 'opacity-0'
                            )}
                          />
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  )}
                  {query.trim().length > 0 && (
                    <CommandGroup>
                      <CommandItem value='__create' onSelect={startCreating}>
                        <UserRoundPlus className='size-4' />
                        {copy.createCustomer} «{query.trim()}»
                      </CommandItem>
                    </CommandGroup>
                  )}
                </>
              )}
            </CommandList>
          </Command>
        )}
      </PopoverContent>
    </Popover>
  )
}
