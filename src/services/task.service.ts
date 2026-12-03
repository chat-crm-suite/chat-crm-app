import {
  TaskPageSchema,
  TaskSchema,
  WorkQueueResponseSchema,
  type CompleteTaskInput,
  type CreateTaskInput,
  type ListTasksQuery,
  type Task,
  type TaskPage,
  type TaskTableQuery,
  type UpdateTaskInput,
  type WorkQueueQuery,
  type WorkQueueResponse,
} from '@chat-crm/contracts'
import { parseContract } from '@/lib/contract-parse'
import { withDevFixture } from '@/lib/dev-fixtures'
import { client } from '@/lib/http'

const tasks = client('/tasks')
const workQueue = client('/work-queue')

const fixtures = () => import('@/features/tasks/__fixtures__/work-queue')

/** `GET /tasks`: open first, then by due date. `scope=all` = supervision. */
export const listTasks = (
  query: Partial<ListTasksQuery> = {}
): Promise<Task[]> =>
  withDevFixture(
    async () =>
      (await fixtures()).FIXTURE_TASKS.filter(
        (task) =>
          (!query.status || task.status === query.status) &&
          (!query.conversationId ||
            task.conversation?.id === query.conversationId) &&
          (!query.customerId || task.customer?.id === query.customerId) &&
          (!query.assigneeId || task.assignee.memberId === query.assigneeId) &&
          (query.scope === 'all' || task.assignee.memberId === 'm-ana')
      ),
    async () => {
      const { data } = await tasks.get('', { params: query })
      return parseContract(TaskSchema.array(), data ?? [])
    }
  )

/** `POST /tasks/table`: server-side page of the `/tasks` table. */
export const getTasksTable = (
  query: TaskTableQuery
): Promise<TaskPage> =>
  withDevFixture(
    async () => {
      const all = (await fixtures()).FIXTURE_TASKS.filter(
        (task) =>
          (!query.status?.length || query.status.includes(task.status)) &&
          (!query.priority?.length || query.priority.includes(task.priority)) &&
          (!query.origin?.length || query.origin.includes(task.origin)) &&
          (!query.assigneeId || task.assignee.memberId === query.assigneeId) &&
          (query.scope === 'all' || task.assignee.memberId === 'm-ana') &&
          (!query.q ||
            task.title.toLowerCase().includes(query.q.toLowerCase()))
      )
      const start = (query.page - 1) * query.perPage
      return {
        items: all.slice(start, start + query.perPage),
        meta: {
          totalItems: all.length,
          itemCount: all.slice(start, start + query.perPage).length,
          itemsPerPage: query.perPage,
          totalPages: Math.max(1, Math.ceil(all.length / query.perPage)),
          currentPage: query.page,
        },
      }
    },
    async () => {
      const { data } = await tasks.post('/table', query)
      return parseContract(TaskPageSchema, data)
    }
  )

export const getTask = async (id: string): Promise<Task> => {
  const { data } = await tasks.get(`/${id}`)
  return parseContract(TaskSchema, data)
}

export const createTask = async (input: CreateTaskInput): Promise<Task> => {
  const { data } = await tasks.post('', input)
  return parseContract(TaskSchema, data)
}

export const updateTask = async (
  id: string,
  input: UpdateTaskInput
): Promise<Task> => {
  const { data } = await tasks.patch(`/${id}`, input)
  return parseContract(TaskSchema, data)
}

export const completeTask = async (
  id: string,
  input: CompleteTaskInput = {}
): Promise<Task> => {
  const { data } = await tasks.post(`/${id}/complete`, input)
  return parseContract(TaskSchema, data)
}

/** Own tasks + derived signals + counts (never 404, zeros when empty). */
export const getWorkQueue = (
  query: Partial<WorkQueueQuery> = {}
): Promise<WorkQueueResponse> =>
  withDevFixture(
    async () => (await fixtures()).FIXTURE_WORK_QUEUE,
    async () => {
      const { data } = await workQueue.get('', { params: query })
      return parseContract(WorkQueueResponseSchema, data)
    }
  )
