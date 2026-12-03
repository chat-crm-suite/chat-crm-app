import { useEffect, useState, type ReactNode } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Link } from '@tanstack/react-router'
import {
  CreateTaskSchema,
  TASK_MUTABLE_STATUSES,
  TASK_PRIORITIES,
  UpdateTaskSchema,
  type CreateTaskInput,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '@chat-crm/contracts'
import { MessageSquare, Pencil, RotateCcw, XCircle } from 'lucide-react'
import {
  fromZonedInputValue,
  formatInZone,
  toZonedInputValue,
} from '@/lib/datetime'
import { useCompanyTimezone } from '@/hooks/use-company-timezone'
import { useMemberRole } from '@/hooks/use-member-role'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { StatusDot, type Tone } from '@/components/data-grid'
import { Field } from '@/components/form-kit'
import { OwnerPicker } from '@/features/customers/components/owner-picker'
import { contractResolver } from '@/features/workspace/form-utils'
import {
  TASK_ORIGIN_LABEL,
  TASK_PRIORITY_LABEL,
  TASK_STATUS_LABEL,
  copy,
} from '../copy'
import { useCompleteTask, useCreateTask, useUpdateTask } from '../task-queries'
import { CustomerPicker } from './customer-picker'
import { NaturalDatePicker } from './date-picker-natural'

type EditableStatus = (typeof TASK_MUTABLE_STATUSES)[number]

const STATUS_TONE: Record<TaskStatus, Tone> = {
  open: 'neutral',
  in_progress: 'info',
  done: 'positive',
  cancelled: 'neutral',
  transferred: 'neutral',
}

const ACTIVE: TaskStatus[] = ['open', 'in_progress']

type FormValues = {
  title: string
  description: string
  priority: TaskPriority
  status: TaskStatus
  dueAt: string
  assigneeMemberId: string
  customerId: string
  customerName: string
}

const fromTask = (task: Task, timeZone: string): FormValues => ({
  title: task.title,
  description: task.description ?? '',
  priority: task.priority,
  status: task.status,
  dueAt: task.dueAt ? toZonedInputValue(task.dueAt, timeZone) : '',
  assigneeMemberId: task.assignee.memberId,
  customerId: task.customer?.id ?? '',
  customerName:
    task.customer?.displayName ?? task.conversation?.customerName ?? '',
})

export type TaskDialogLink = {
  conversationId?: string
  customerId?: string
  /** Shown as context ("Vinculada al chat con Rosa"). */
  customerName?: string | null
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Present = open this task; absent = create one. */
  task?: Task | null
  /** Link of a new task (from a chat's ⋮ menu or rail). */
  link?: TaskDialogLink
}

/**
 * One shadcn dialog: read-only detail with actions (complete, reopen, cancel,
 * open chat) and the same dialog switched to the edit form. Chat tickets keep
 * their assignee and customer: transferring the chat is what moves them.
 */
export function TaskDialog({ open, onOpenChange, task, link }: Props) {
  const { canSupervise, memberId } = useMemberRole()
  const create = useCreateTask()
  const update = useUpdateTask()
  const complete = useCompleteTask()
  const timeZone = useCompanyTimezone()

  const [mode, setMode] = useState<'view' | 'edit'>('view')
  const [completing, setCompleting] = useState(false)
  const [resolution, setResolution] = useState('')

  const form = useForm<FormValues>({
    resolver: contractResolver<FormValues>(CreateTaskSchema),
    defaultValues: {
      title: '',
      description: '',
      priority: 'medium',
      status: 'open',
      dueAt: '',
      assigneeMemberId: memberId ?? '',
      customerId: link?.customerId ?? '',
      customerName: link?.customerName ?? '',
    },
  })
  const { reset } = form

  useEffect(() => {
    if (!open) return
    setMode(task ? 'view' : 'edit')
    setCompleting(false)
    setResolution(task?.resolution ?? '')
    reset(
      task
        ? fromTask(task, timeZone)
        : {
            title: '',
            description: '',
            priority: 'medium',
            status: 'open',
            dueAt: '',
            assigneeMemberId: memberId ?? '',
            customerId: link?.customerId ?? '',
            customerName: link?.customerName ?? '',
          }
    )
  }, [
    open,
    task,
    memberId,
    reset,
    timeZone,
    link?.customerId,
    link?.customerName,
  ])

  const submit = form.handleSubmit(async () => {
    const values = form.getValues()
    try {
      if (task) {
        const input = UpdateTaskSchema.parse({
          title: values.title,
          description: values.description.trim() || null,
          priority: values.priority,
          ...(task.status !== 'transferred' && values.status !== task.status
            ? { status: values.status as EditableStatus }
            : {}),
          dueAt: values.dueAt
            ? (fromZonedInputValue(values.dueAt, timeZone) ??
              new Date(values.dueAt))
            : null,
          ...(task.origin === 'manual' &&
          values.customerId !== (task.customer?.id ?? '')
            ? { customerId: values.customerId || null }
            : {}),
          ...(canSupervise &&
          task.origin === 'manual' &&
          values.assigneeMemberId !== task.assignee.memberId
            ? { assigneeMemberId: values.assigneeMemberId }
            : {}),
        })
        await update.mutateAsync({ id: task.id, input })
      } else {
        const input: CreateTaskInput = CreateTaskSchema.parse({
          title: values.title,
          ...(values.description.trim()
            ? { description: values.description.trim() }
            : {}),
          priority: values.priority,
          ...(values.dueAt
            ? {
                dueAt:
                  fromZonedInputValue(values.dueAt, timeZone) ??
                  new Date(values.dueAt),
              }
            : {}),
          ...(canSupervise &&
          values.assigneeMemberId &&
          values.assigneeMemberId !== memberId
            ? { assigneeMemberId: values.assigneeMemberId }
            : {}),
          ...(values.customerId ? { customerId: values.customerId } : {}),
          ...(link?.conversationId
            ? { conversationId: link.conversationId }
            : {}),
        })
        await create.mutateAsync(input)
      }
      onOpenChange(false)
    } catch {
      // The mutation already toasted the API error; keep the form open.
    }
  })

  const confirmComplete = async () => {
    if (!task) return
    try {
      await complete.mutateAsync({
        id: task.id,
        ...(resolution.trim() ? { resolution: resolution.trim() } : {}),
      })
      onOpenChange(false)
    } catch {
      // The mutation already toasted the error.
    }
  }

  const reopen = async () => {
    if (!task) return
    try {
      await update.mutateAsync({ id: task.id, input: { status: 'open' } })
      onOpenChange(false)
    } catch {
      // The mutation already toasted the error.
    }
  }

  const cancelTask = async () => {
    if (!task) return
    try {
      await update.mutateAsync({ id: task.id, input: { status: 'cancelled' } })
      onOpenChange(false)
    } catch {
      // The mutation already toasted the error.
    }
  }

  const errors = form.formState.errors
  const active = task ? ACTIVE.includes(task.status) : false
  const isTicket = task?.origin === 'ticket'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[92vh] overflow-y-auto sm:max-w-xl'>
        {mode === 'view' && task ? (
          <>
            <DialogHeader>
              <DialogTitle className='text-start text-lg leading-7'>
                {task.title}
              </DialogTitle>
              <DialogDescription className='flex flex-wrap items-center gap-2'>
                <StatusDot tone={STATUS_TONE[task.status]}>
                  {TASK_STATUS_LABEL[task.status]}
                </StatusDot>
                <Badge variant='outline' className='font-normal'>
                  {TASK_ORIGIN_LABEL[task.origin]}
                </Badge>
                {task.overdue && (
                  <span className='text-destructive font-medium'>
                    {copy.overdue}
                  </span>
                )}
              </DialogDescription>
            </DialogHeader>

            {task.description && (
              <p className='text-sm whitespace-pre-wrap'>{task.description}</p>
            )}

            <dl className='grid gap-4 text-sm sm:grid-cols-2'>
              <Row label={copy.priority}>
                <span className='font-medium'>
                  {TASK_PRIORITY_LABEL[task.priority]}
                </span>
              </Row>
              <Row label={copy.assignee}>{task.assignee.name}</Row>
              <Row label={copy.due}>
                {task.dueAt
                  ? formatInZone(task.dueAt, timeZone, {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      hourCycle: 'h23',
                    })
                  : copy.noDue}
              </Row>
              <Row label={copy.createdAt}>
                {formatInZone(task.createdAt, timeZone, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </Row>
              <Row label={copy.columnCustomer}>
                {task.conversation ? (
                  <Link
                    to='/chats'
                    search={{ conversation: task.conversation.id }}
                    className='hover:text-foreground inline-flex items-center gap-1 underline-offset-2 hover:underline'
                  >
                    <MessageSquare className='size-4' aria-hidden />
                    {task.conversation.customerName ?? 'Chat'}
                  </Link>
                ) : task.customer ? (
                  <Link
                    to='/customers'
                    search={{ customer: task.customer.id }}
                    className='hover:text-foreground underline-offset-2 hover:underline'
                  >
                    {task.customer.displayName ?? 'Cliente'}
                  </Link>
                ) : (
                  <span className='text-muted-foreground'>{copy.noLink}</span>
                )}
              </Row>
              <Row label={copy.completedBy}>
                {task.completedBy?.name ?? '—'}
              </Row>
            </dl>

            {task.resolution && (
              <>
                <Separator />
                <div className='space-y-1'>
                  <p className='text-muted-foreground text-xs font-medium uppercase'>
                    {copy.resolution}
                  </p>
                  <p className='text-sm whitespace-pre-wrap'>
                    {task.resolution}
                  </p>
                </div>
              </>
            )}

            {isTicket && (
              <p className='bg-muted/60 text-muted-foreground rounded-md p-3 text-xs'>
                {copy.transferHint}
              </p>
            )}

            {completing ? (
              <div className='space-y-3 rounded-md border p-3'>
                <p className='text-sm font-medium'>{copy.completePrompt}</p>
                <Textarea
                  autoFocus
                  value={resolution}
                  maxLength={2000}
                  placeholder={copy.resolutionPlaceholder}
                  onChange={(event) => setResolution(event.target.value)}
                />
                <p className='text-muted-foreground text-xs'>
                  {copy.resolutionHint}
                </p>
                <div className='flex justify-end gap-2'>
                  <Button
                    type='button'
                    variant='ghost'
                    size='sm'
                    onClick={() => setCompleting(false)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type='button'
                    size='sm'
                    disabled={complete.isPending}
                    onClick={() => void confirmComplete()}
                  >
                    {copy.confirmComplete}
                  </Button>
                </div>
              </div>
            ) : (
              <div className='flex flex-wrap items-center gap-2'>
                {active && (
                  <Button
                    type='button'
                    size='sm'
                    onClick={() => setCompleting(true)}
                  >
                    {copy.complete}
                  </Button>
                )}
                {!isTicket &&
                  (task.status === 'done' || task.status === 'cancelled') && (
                    <Button
                      type='button'
                      size='sm'
                      variant='outline'
                      onClick={() => void reopen()}
                    >
                      <RotateCcw className='size-4' aria-hidden />
                      {copy.reopen}
                    </Button>
                  )}
                {active && !isTicket && (
                  <Button
                    type='button'
                    size='sm'
                    variant='ghost'
                    onClick={() => void cancelTask()}
                  >
                    <XCircle className='size-4' aria-hidden />
                    {copy.cancel}
                  </Button>
                )}
                <Button
                  type='button'
                  size='sm'
                  variant='outline'
                  className='ms-auto'
                  onClick={() => {
                    setMode('edit')
                    setCompleting(false)
                  }}
                >
                  <Pencil className='size-4' aria-hidden />
                  {copy.editTaskShort}
                </Button>
              </div>
            )}
          </>
        ) : (
          <form noValidate onSubmit={submit} className='space-y-5'>
            <DialogHeader>
              <DialogTitle className='text-start text-lg'>
                {task ? copy.editTask : copy.newTask}
              </DialogTitle>
              {!task && link?.customerName && (
                <DialogDescription>
                  {copy.formLinkedChat(link.customerName)}
                </DialogDescription>
              )}
            </DialogHeader>

            <div className='flex gap-3'>
              <Field
                className='w-full'
                label={copy.formTitle}
                error={errors.title?.message}
              >
                <Input
                  {...form.register('title')}
                  placeholder={copy.formTitlePlaceholder}
                  maxLength={160}
                  autoFocus
                />
              </Field>
              <Field className='min-w-34' label={copy.status}>
                {task?.status === 'transferred' ? (
                  <Input value={TASK_STATUS_LABEL.transferred} disabled />
                ) : (
                  <Controller
                    control={form.control}
                    name='status'
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger className='w-full'>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TASK_MUTABLE_STATUSES.map((status) => (
                            <SelectItem key={status} value={status}>
                              {TASK_STATUS_LABEL[status]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                )}
              </Field>
            </div>
            <Field label={copy.formDescription} optional>
              <Textarea {...form.register('description')} maxLength={2000} />
            </Field>
            <div className='grid gap-5 sm:grid-cols-2'>
              <Field className="w-1/3" label={copy.formPriority}>
                <Controller
                  control={form.control}
                  name='priority'
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className='w-full'>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TASK_PRIORITIES.map((priority) => (
                          <SelectItem key={priority} value={priority}>
                            {TASK_PRIORITY_LABEL[priority]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              <Field className="w-full" label={copy.formDue} optional error={errors.dueAt?.message}>
                <Controller
                  control={form.control}
                  name='dueAt'
                  render={({ field }) => (
                    <NaturalDatePicker
                      value={field.value}
                      onChange={(value) => field.onChange(value ?? '')}
                      timeZone={timeZone}
                    />
                  )}
                />
              </Field>
            </div>

            <div className="grid justify-center gap-5 *:w-full sm:grid-cols-2">
              {canSupervise && (
                <Field label={copy.formAssignee}>
                  <Controller
                    control={form.control}
                    name='assigneeMemberId'
                    render={({ field }) => (
                      <OwnerPicker
                        value={field.value}
                        valueLabel={task?.assignee.name ?? copy.me}
                        placeholder={copy.formAssignee}
                        disabled={isTicket}
                        aria-label={copy.formAssignee}
                        onChange={(id) => field.onChange(id ?? '')}
                      />
                    )}
                  />
                </Field>
              )}

              <Field label={copy.customerLabel} optional>
                <Controller
                  control={form.control}
                  name='customerId'
                  render={({ field }) => (
                    <CustomerPicker
                      customerId={field.value || null}
                      customerName={form.getValues('customerName') || null}
                      disabled={
                        isTicket ||
                        !!task?.conversation ||
                        !!link?.conversationId
                      }
                      onChange={(value) => {
                        field.onChange(value?.id ?? '')
                        form.setValue('customerName', value?.name ?? '', {
                          shouldDirty: true,
                        })
                      }}
                    />
                  )}
                />
              </Field>

            </div>

            <div className='flex justify-end gap-2 border-t pt-4'>
              <Button
                type='button'
                variant='ghost'
                onClick={() => (task ? setMode('view') : onOpenChange(false))}
              >
                Cancelar
              </Button>
              <Button
                type='submit'
                disabled={create.isPending || update.isPending}
              >
                {task ? copy.save : copy.create}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='space-y-0.5'>
      <dt className='text-muted-foreground text-xs'>{label}</dt>
      <dd className='truncate'>{children}</dd>
    </div>
  )
}
