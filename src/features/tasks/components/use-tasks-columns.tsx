import { useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import type { ColumnDef } from '@tanstack/react-table'
import type { Task, TaskStatus } from '@chat-crm/contracts'
import { cn } from '@/lib/utils'
import { useCompanyTimezone } from '@/hooks/use-company-timezone'
import { formatInZone } from '@/lib/datetime'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import {
  RelativeTime,
  StatusDot,
  type Tone,
} from '@/components/data-grid'
import { ChannelIcon } from '@/features/chats/components/channel-icon'
import {
  PRIORITY_TINT,
  TASK_ORIGIN_LABEL,
  TASK_PRIORITY_LABEL,
  TASK_STATUS_LABEL,
  copy,
} from '../copy'

const STATUS_TONE: Record<TaskStatus, Tone> = {
  open: 'neutral',
  in_progress: 'info',
  done: 'positive',
  cancelled: 'neutral',
  transferred: 'neutral',
}

const ACTIVE: TaskStatus[] = ['open', 'in_progress']

function Due({ task }: { task: Task }) {
  const timeZone = useCompanyTimezone()
  if (!task.dueAt)
    return <span className='text-muted-foreground'>{copy.noDue}</span>
  return (
    <span
      className={cn(
        'tabular-nums',
        task.overdue ? 'text-destructive font-medium' : 'text-foreground'
      )}
    >
      {formatInZone(task.dueAt, timeZone, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })}
      {task.overdue && <span className='sr-only'> ({copy.overdue})</span>}
    </span>
  )
}

function Linked({ task }: { task: Task }) {
  if (task.conversation) {
    return (
      <Link
        to='/chats'
        search={{ conversation: task.conversation.id }}
        data-no-row-click
        className='hover:text-foreground text-muted-foreground inline-flex max-w-56 items-center gap-1 underline-offset-2 hover:underline'
      >
        <ChannelIcon type={task.conversation.channelType} />
        <span className='truncate'>
          {task.conversation.customerName ??
            task.customer?.displayName ??
            'Chat'}
        </span>
      </Link>
    )
  }
  if (task.customer) {
    return (
      <Link
        to='/customers'
        search={{ customer: task.customer.id }}
        data-no-row-click
        className='text-muted-foreground hover:text-foreground truncate underline-offset-2 hover:underline'
      >
        {task.customer.displayName ?? 'Cliente'}
      </Link>
    )
  }
  return <span className='text-muted-foreground'>{copy.noLink}</span>
}

export type TasksColumnsContext = {
  showAssignee: boolean
  busy?: boolean
  onComplete: (task: Task) => void
  onReopen: (task: Task) => void
}

/** Columns of the `/tasks` server table. Row click opens the task dialog. */
export function useTasksColumns({
  showAssignee,
  busy,
  onComplete,
  onReopen,
}: TasksColumnsContext) {
  return useMemo<ColumnDef<Task>[]>(() => {
    const columns: ColumnDef<Task>[] = [
      {
        id: 'complete',
        size: 44,
        enableSorting: false,
        header: () => <span className='sr-only'>{copy.complete}</span>,
        cell: ({ row }) => {
          const task = row.original
          return (
            <div data-no-row-click>
              <Checkbox
                className='max-sm:size-5'
                checked={task.status === 'done'}
                disabled={busy || task.status === 'cancelled' || task.status === 'transferred'}
                aria-label={
                  task.status === 'done'
                    ? `${copy.reopen}: ${task.title}`
                    : `${copy.complete}: ${task.title}`
                }
                onCheckedChange={(checked) =>
                  checked ? onComplete(task) : onReopen(task)
                }
              />
            </div>
          )
        },
      },
      {
        accessorKey: 'title',
        header: copy.task,
        cell: ({ row }) => {
          const task = row.original
          const terminal = !ACTIVE.includes(task.status)
          return (
            <div className='min-w-0 max-w-96'>
              <div className='flex items-center gap-2'>
                <span
                  className={cn(
                    'truncate font-medium',
                    terminal && 'text-muted-foreground line-through'
                  )}
                >
                  {task.title}
                </span>
                <Badge
                  variant='outline'
                  className='text-muted-foreground h-5 shrink-0 px-1.5 text-[10px] font-normal'
                >
                  {TASK_ORIGIN_LABEL[task.origin]}
                </Badge>
              </div>
              {task.description && (
                <p className='text-muted-foreground truncate text-xs'>
                  {task.description}
                </p>
              )}
            </div>
          )
        },
      },
      {
        id: 'customer',
        header: copy.columnCustomer,
        enableSorting: false,
        cell: ({ row }) => <Linked task={row.original} />,
      },
      {
        id: 'priority',
        accessorKey: 'priority',
        header: copy.priority,
        cell: ({ row }) => (
          <span className={PRIORITY_TINT[row.original.priority]}>
            {TASK_PRIORITY_LABEL[row.original.priority]}
          </span>
        ),
      },
      {
        id: 'status',
        accessorKey: 'status',
        header: copy.status,
        cell: ({ row }) => (
          <StatusDot tone={STATUS_TONE[row.original.status]}>
            {TASK_STATUS_LABEL[row.original.status]}
          </StatusDot>
        ),
      },
      {
        id: 'dueAt',
        accessorKey: 'dueAt',
        header: copy.due,
        cell: ({ row }) => <Due task={row.original} />,
      },
      {
        id: 'updatedAt',
        accessorKey: 'updatedAt',
        header: copy.columnUpdated,
        cell: ({ row }) => <RelativeTime date={row.original.updatedAt} />,
      },
    ]
    if (showAssignee) {
      columns.splice(6, 0, {
        id: 'assignee',
        header: copy.assignee,
        enableSorting: false,
        cell: ({ row }) => (
          <span className='truncate'>{row.original.assignee.name}</span>
        ),
      })
    }
    return columns
  }, [showAssignee, busy, onComplete, onReopen])
}
