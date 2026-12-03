import { z } from 'zod'
import { TaskTableQuerySchema } from '@chat-crm/contracts'
import { tableSearchShape } from '../workspace/search'

/** Status presets of the tasks table. `pending` = open + in progress. */
export const TASK_STATUS_FILTERS = [
  'pending',
  'open',
  'in_progress',
  'done',
  'cancelled',
  'transferred',
  'all',
] as const
export type TaskStatusFilter = (typeof TASK_STATUS_FILTERS)[number]

/**
 * URL search params of `/tasks`: table state, the tab, the supervisor scope
 * and the task whose dialog is open. Invalid values fall back instead of
 * breaking the page.
 */
export const WorkSearchSchema = z.object({
  ...tableSearchShape,
  view: z.enum(['tasks', 'signals']).optional().catch(undefined),
  scope: z.enum(['mine', 'team']).optional().catch(undefined),
  assignee: z.string().optional().catch(undefined),
  status: z.enum(TASK_STATUS_FILTERS).optional().catch(undefined),
  priority: TaskTableQuerySchema.shape.priority.catch(undefined),
  origin: TaskTableQuerySchema.shape.origin.catch(undefined),
  overdue: z.boolean().optional().catch(undefined),
  task: z.string().optional().catch(undefined),
})

export type WorkSearch = z.infer<typeof WorkSearchSchema>
