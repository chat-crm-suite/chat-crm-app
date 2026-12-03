import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  TASK_PRIORITIES,
  type Task,
  type TaskPage,
  type TaskPriority,
  type TaskStatus,
} from '@chat-crm/contracts'
import { Clock, ListTodo, Plus } from 'lucide-react'
import { searchCompanyMembers } from '@/services/chat.service'
import { getTasksTable } from '@/services/task.service'
import { useCompanyTimezone } from '@/hooks/use-company-timezone'
import { useMemberRole } from '@/hooks/use-member-role'
import { useServerTable } from '@/hooks/use-server-table'
import { formatInZone } from '@/lib/datetime'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  DataGrid,
  DataGridPagination,
  DataGridToolbar,
  FacetFilter,
  GridEmpty,
  type ActiveFilter,
} from '@/components/data-grid'
import { LoadError } from '@/features/workspace/components/load-error'
import { memberDisplayName } from '@/features/chats/hooks/use-conversation-lifecycle'
import { SignalsPanel } from './components/signals-panel'
import { TaskDialog } from './components/task-dialog'
import { useTasksColumns } from './components/use-tasks-columns'
import {
  TASK_ORIGIN_LABEL,
  TASK_PRIORITY_LABEL,
  TASK_STATUS_LABEL,
  copy,
} from './copy'
import type { TaskStatusFilter, WorkSearch } from './search'
import {
  taskKeys,
  useCompleteTask,
  useTask,
  useUpdateTask,
  useWorkQueue,
} from './task-queries'

const FILTER_KEYS = ['status', 'priority', 'assignee', 'origin', 'overdue'] as const

const STATUS_OPTIONS: { value: TaskStatusFilter; label: string }[] = [
  { value: 'pending', label: copy.statusPending },
  { value: 'open', label: TASK_STATUS_LABEL.open },
  { value: 'in_progress', label: TASK_STATUS_LABEL.in_progress },
  { value: 'done', label: TASK_STATUS_LABEL.done },
  { value: 'cancelled', label: TASK_STATUS_LABEL.cancelled },
  { value: 'transferred', label: TASK_STATUS_LABEL.transferred },
  { value: 'all', label: copy.allStatuses },
]

/** `pending` is the default view: open + in progress. */
function statusesOf(status: TaskStatusFilter | undefined): TaskStatus[] | undefined {
  if (!status || status === 'pending') return ['open', 'in_progress']
  if (status === 'all') return undefined
  return [status]
}

type Props = {
  search: WorkSearch
  onSearchChange: (patch: Partial<WorkSearch>) => void
}

/**
 * Body of Tareas: the tasks table (server-side, URL state) and the Avisos tab
 * with the live chat signals. Supervisors switch between their own work and
 * the whole team; row click opens the task dialog.
 */
export function WorkScreen({ search, onSearchChange }: Props) {
  const { canSupervise } = useMemberRole()
  const view = search.view ?? 'tasks'
  const team = canSupervise && search.scope === 'team'
  const statusFilter = search.status ?? 'pending'

  const complete = useCompleteTask()
  const update = useUpdateTask()

  const tableSearch = useMemo<WorkSearch>(
    () => ({
      ...search,
      view: undefined,
      task: undefined,
      new: undefined,
      scope: team ? 'team' : 'mine',
      assignee: team ? search.assignee : undefined,
      // `pending` is the default view: leave it out so it does not count as a filter.
      status: statusFilter === 'pending' ? undefined : statusFilter,
    }),
    [search, team, statusFilter]
  )

  const members = useQuery({
    queryKey: ['company-members', 'all'],
    queryFn: () => searchCompanyMembers(''),
    enabled: team,
    staleTime: 60_000,
  })

  const columns = useTasksColumns({
    showAssignee: team,
    busy: complete.isPending || update.isPending,
    onComplete: (task) => complete.mutate({ id: task.id }),
    onReopen: (task) =>
      update.mutate({ id: task.id, input: { status: 'open' } }),
  })

  const grid = useServerTable<Task, WorkSearch, TaskPage>({
    queryKey: taskKeys.tables,
    fetchPage: (params) =>
      getTasksTable({
        page: params.page,
        perPage: params.perPage,
        sort: params.sort,
        ...(params.q ? { q: params.q } : {}),
        ...(params.priority?.length ? { priority: params.priority } : {}),
        ...(params.origin?.length ? { origin: params.origin } : {}),
        ...(params.overdue ? { overdue: true } : {}),
        ...(params.scope === 'team' && params.assignee
          ? { assigneeId: params.assignee }
          : {}),
        scope: params.scope === 'team' ? 'all' : 'mine',
        ...(statusesOf(params.status)
          ? { status: statusesOf(params.status) }
          : {}),
      }),
    columns,
    search: tableSearch,
    onSearchChange,
    filterKeys: FILTER_KEYS,
    getRowId: (row) => row.id,
  })

  const queue = useWorkQueue(
    team ? 'all' : 'mine',
    team ? search.assignee : undefined
  )

  // Deep link `?task=<id>`: the loaded page first, else a direct lookup.
  const selectedId = search.task
  const inPage = selectedId
    ? grid.items.find((task) => task.id === selectedId)
    : undefined
  const lookup = useTask(selectedId, !inPage && !grid.isLoading)
  const selected = inPage ?? lookup.data
  const dialogOpen = !!search.new || !!selected

  const closeDialog = () => onSearchChange({ task: undefined, new: undefined })

  const priorities = (search.priority ?? []) as TaskPriority[]
  const origins = (search.origin ?? []) as ('ticket' | 'manual')[]
  const assigneeName = (id: string) => {
    const member = members.data?.find((m) => m.id === id)
    return member ? memberDisplayName(member) : copy.filterAssignee
  }

  const activeFilters: ActiveFilter[] = [
    ...(statusFilter !== 'pending'
      ? [
          {
            key: 'status',
            label: `${copy.filterStatus}: ${
              STATUS_OPTIONS.find((option) => option.value === statusFilter)
                ?.label ?? statusFilter
            }`,
            onRemove: () => grid.setFilter('status', undefined),
          },
        ]
      : []),
    ...priorities.map((priority) => ({
      key: `priority-${priority}`,
      label: `${copy.filterPriority}: ${TASK_PRIORITY_LABEL[priority]}`,
      onRemove: () =>
        grid.setFilter(
          'priority',
          priorities.filter((value) => value !== priority)
        ),
    })),
    ...(team && search.assignee
      ? [
          {
            key: 'assignee',
            label: `${copy.filterAssignee}: ${assigneeName(search.assignee)}`,
            onRemove: () => grid.setFilter('assignee', undefined),
          },
        ]
      : []),
    ...origins.map((origin) => ({
      key: `origin-${origin}`,
      label: `${copy.filterOrigin}: ${TASK_ORIGIN_LABEL[origin]}`,
      onRemove: () =>
        grid.setFilter(
          'origin',
          origins.filter((value) => value !== origin)
        ),
    })),
    ...(search.overdue
      ? [
          {
            key: 'overdue',
            label: copy.filterOverdue,
            onRemove: () => grid.setFilter('overdue', undefined),
          },
        ]
      : []),
  ]

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-end justify-between gap-4'>
        <div className='space-y-1'>
          <h1 className='text-2xl font-semibold tracking-tight'>{copy.title}</h1>
          <p className='text-muted-foreground max-w-prose text-sm'>
            {team ? copy.teamDescription : copy.description}
          </p>
        </div>
        <Button
          className='h-11 sm:h-9'
          onClick={() => onSearchChange({ new: true, task: undefined })}
        >
          <Plus className='size-4' aria-hidden />
          {copy.newTask}
        </Button>
      </div>

      <div className='flex flex-wrap items-center gap-3'>
        <Tabs
          value={view}
          onValueChange={(value) =>
            onSearchChange({
              view: value === 'signals' ? 'signals' : undefined,
            })
          }
        >
          <TabsList>
            <TabsTrigger value='tasks'>{copy.tabTasks}</TabsTrigger>
            <TabsTrigger value='signals'>{copy.tabSignals}</TabsTrigger>
          </TabsList>
        </Tabs>

        {canSupervise && (
          <Tabs
            value={team ? 'team' : 'mine'}
            onValueChange={(value) =>
              onSearchChange({
                scope: value === 'team' ? 'team' : undefined,
                assignee: undefined,
              })
            }
          >
            <TabsList>
              <TabsTrigger value='mine'>{copy.scopeMine}</TabsTrigger>
              <TabsTrigger value='team'>{copy.scopeTeam}</TabsTrigger>
            </TabsList>
          </Tabs>
        )}
      </div>

      {view === 'signals' ? (
        <SignalsPanel
          signals={queue.data?.signals ?? []}
          counts={queue.data?.counts}
          loading={queue.isPending}
          error={queue.isError}
          onRetry={() => void queue.refetch()}
          showAssignee={team}
        />
      ) : grid.isError ? (
        <LoadError
          title={copy.tasksError}
          onRetry={() => void grid.query.refetch()}
        />
      ) : (
        <div className='space-y-4'>
          <DataGridToolbar
            search={grid.params.q ?? ''}
            onSearchChange={grid.setSearchText}
            searchPlaceholder={copy.searchPlaceholder}
            filters={
              <>
                <FacetFilter
                  title={copy.filterStatus}
                  options={STATUS_OPTIONS}
                  selected={[statusFilter]}
                  single
                  onChange={(next) =>
                    grid.setFilter(
                      'status',
                      (next[0] as TaskStatusFilter) ?? undefined
                    )
                  }
                />
                <FacetFilter
                  title={copy.filterPriority}
                  selected={priorities}
                  onChange={(next) =>
                    grid.setFilter('priority', next as TaskPriority[])
                  }
                  options={TASK_PRIORITIES.map((priority) => ({
                    value: priority,
                    label: TASK_PRIORITY_LABEL[priority],
                  }))}
                />
                <FacetFilter
                  title={copy.filterOrigin}
                  selected={origins}
                  onChange={(next) =>
                    grid.setFilter('origin', next as ('ticket' | 'manual')[])
                  }
                  options={(['ticket', 'manual'] as const).map((origin) => ({
                    value: origin,
                    label: TASK_ORIGIN_LABEL[origin],
                  }))}
                />
                {team && (
                  <FacetFilter
                    title={copy.filterAssignee}
                    selected={search.assignee ? [search.assignee] : []}
                    single
                    onChange={(next) =>
                      grid.setFilter('assignee', next[0] ?? undefined)
                    }
                    options={(members.data ?? []).map((member) => ({
                      value: member.id,
                      label: memberDisplayName(member),
                    }))}
                  />
                )}
                <Button
                  type='button'
                  variant={search.overdue ? 'secondary' : 'outline'}
                  size='sm'
                  className='h-9'
                  aria-pressed={!!search.overdue}
                  onClick={() =>
                    grid.setFilter('overdue', search.overdue ? undefined : true)
                  }
                >
                  <Clock className='size-4' aria-hidden />
                  {copy.filterOverdue}
                </Button>
              </>
            }
            activeFilters={activeFilters}
            onReset={grid.reset}
            summary={`${grid.meta?.totalItems ?? 0} ${
              (grid.meta?.totalItems ?? 0) === 1 ? copy.task : copy.title
            }`}
          />

          <DataGrid
            table={grid.table}
            isLoading={grid.isLoading}
            isFetching={grid.isFetching}
            isFiltered={grid.isFiltered}
            onClearFilters={grid.reset}
            onRowClick={(row) => onSearchChange({ task: row.original.id })}
            getRowLabel={(row) => row.original.title}
            emptyState={
              <GridEmpty
                icon={<ListTodo className='size-5' aria-hidden />}
                title={grid.isFiltered ? copy.tableEmpty : copy.tasksEmpty}
                description={
                  grid.isFiltered ? copy.tableEmptyHint : copy.tasksEmptyHint
                }
                action={
                  <Button
                    size='sm'
                    onClick={() => onSearchChange({ new: true })}
                  >
                    <Plus className='size-4' aria-hidden />
                    {copy.newTask}
                  </Button>
                }
              />
            }
            mobileRow={(row) => (
              <TaskMobileRow
                task={row.original}
                showAssignee={team}
                busy={complete.isPending || update.isPending}
                onComplete={(task) => complete.mutate({ id: task.id })}
                onReopen={(task) =>
                  update.mutate({ id: task.id, input: { status: 'open' } })
                }
              />
            )}
          />
          <DataGridPagination
            page={grid.params.page}
            pageSize={grid.params.perPage}
            total={grid.meta?.totalItems ?? 0}
            onPageChange={grid.setPage}
            onPageSizeChange={grid.setPageSize}
          />
        </div>
      )}

      <TaskDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) closeDialog()
        }}
        task={selected}
      />
    </div>
  )
}

const ACTIVE_STATUSES: TaskStatus[] = ['open', 'in_progress']

function TaskMobileRow({
  task,
  showAssignee,
  busy,
  onComplete,
  onReopen,
}: {
  task: Task
  showAssignee: boolean
  busy?: boolean
  onComplete: (task: Task) => void
  onReopen: (task: Task) => void
}) {
  const active = ACTIVE_STATUSES.includes(task.status)
  const timeZone = useCompanyTimezone()
  return (
    <div className='flex min-w-0 flex-1 items-start gap-3'>
      <span className='pt-1'>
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
      </span>
      <div className='flex min-w-0 flex-1 flex-col gap-1'>
        <div className='flex items-center gap-2'>
          <span
            className={
              active
                ? 'truncate text-sm font-medium'
                : 'text-muted-foreground truncate text-sm font-medium line-through'
            }
          >
            {task.title}
          </span>
          <span className='text-muted-foreground shrink-0 text-[10px] uppercase'>
            {TASK_ORIGIN_LABEL[task.origin]}
          </span>
        </div>
        <div className='text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-xs'>
          <span>{TASK_STATUS_LABEL[task.status]}</span>
          <span>·</span>
          <span>{TASK_PRIORITY_LABEL[task.priority]}</span>
          {task.dueAt && (
            <>
              <span>·</span>
              <span className={task.overdue ? 'text-destructive' : undefined}>
                {formatInZone(task.dueAt, timeZone, {
                  day: 'numeric',
                  month: 'short',
                })}
              </span>
            </>
          )}
          {showAssignee && (
            <>
              <span>·</span>
              <span>{task.assignee.name}</span>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
