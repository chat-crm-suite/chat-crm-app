import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FIXTURE_MEMBERS } from '@/features/chats/__fixtures__/conversations'
import {
  FIXTURE_TASKS,
  FIXTURE_WORK_QUEUE,
} from './__fixtures__/work-queue'
import type { WorkSearch } from './search'
import { WorkScreen } from './work-screen'

// jsdom: Radix Select asks about pointer capture.
Element.prototype.scrollIntoView = vi.fn()
Element.prototype.hasPointerCapture = vi.fn(() => false)
Element.prototype.releasePointerCapture = vi.fn()

const mocks = vi.hoisted(() => ({
  role: {
    role: 'agent',
    memberId: 'm-ana',
    isAdmin: false,
    canSupervise: false,
  },
  listTasks: vi.fn(),
  getTasksTable: vi.fn(),
  getTask: vi.fn(),
  getWorkQueue: vi.fn(),
  completeTask: vi.fn(),
  updateTask: vi.fn(),
  createTask: vi.fn(),
  searchCompanyMembers: vi.fn(),
  claimChat: vi.fn(),
}))
vi.mock('@/hooks/use-member-role', () => ({ useMemberRole: () => mocks.role }))
vi.mock('@/services/task.service', () => ({
  listTasks: mocks.listTasks,
  getTasksTable: mocks.getTasksTable,
  getTask: mocks.getTask,
  getWorkQueue: mocks.getWorkQueue,
  completeTask: mocks.completeTask,
  updateTask: mocks.updateTask,
  createTask: mocks.createTask,
}))
vi.mock('@/services/chat.service', () => ({
  searchCompanyMembers: mocks.searchCompanyMembers,
  claimChat: mocks.claimChat,
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    search,
    ...props
  }: {
    children: ReactNode
    to: string
    search?: Record<string, string>
  }) => (
    <a href={`${to}?${new URLSearchParams(search).toString()}`} {...props}>
      {children}
    </a>
  ),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const OPEN = FIXTURE_TASKS.filter(
  (task) => task.status === 'open' || task.status === 'in_progress'
)

const page = {
  items: OPEN,
  meta: {
    totalItems: OPEN.length,
    itemCount: OPEN.length,
    itemsPerPage: 10,
    totalPages: 1,
    currentPage: 1,
  },
}

function renderScreen(search: WorkSearch = {}) {
  const onSearchChange = vi.fn()
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  render(<WorkScreen search={search} onSearchChange={onSearchChange} />, {
    wrapper,
  })
  return { onSearchChange, user: userEvent.setup() }
}

describe('WorkScreen (Tareas)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.role.canSupervise = false
    mocks.role.role = 'agent'
    mocks.getTasksTable.mockResolvedValue(page)
    mocks.getWorkQueue.mockResolvedValue(FIXTURE_WORK_QUEUE)
    mocks.searchCompanyMembers.mockResolvedValue(FIXTURE_MEMBERS)
  })

  it('renders the tasks table with the pending filter by default', async () => {
    renderScreen()

    expect((await screen.findAllByText(OPEN[0].title))[0]).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Tareas' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Avisos' })).toBeInTheDocument()
    expect(screen.getByText('Pendientes')).toBeInTheDocument()
    expect(mocks.getTasksTable).toHaveBeenCalledWith(
      expect.objectContaining({ status: ['open', 'in_progress'], scope: 'mine' })
    )
  })

  it('shows the live signals in the Avisos tab', async () => {
    const { user } = renderScreen({ view: 'signals' })

    expect((await screen.findAllByText('Rosa Medina'))[0]).toBeInTheDocument()
    expect(screen.getAllByText(/Sin asignar/)[0]).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Tareas' }))
  })

  it('switches to Avisos through the URL', async () => {
    const { user, onSearchChange } = renderScreen()
    await screen.findAllByText(OPEN[0].title)

    await user.click(screen.getByRole('tab', { name: 'Avisos' }))
    expect(onSearchChange).toHaveBeenCalledWith({ view: 'signals' })
  })

  it('opens the task dialog when a row is clicked', async () => {
    const { user, onSearchChange } = renderScreen()
    const title = (await screen.findAllByText(OPEN[0].title))[0]
    await user.click(title)

    expect(onSearchChange).toHaveBeenCalledWith({ task: OPEN[0].id })
  })

  it('completes an active task from the checkbox', async () => {
    const { user } = renderScreen()
    const boxes = await screen.findAllByRole('checkbox', {
      name: `Completar: ${OPEN[0].title}`,
    })
    await user.click(boxes[0])

    expect(mocks.completeTask).toHaveBeenCalledWith(OPEN[0].id, undefined)
  })

  it('gives supervisors the team scope', async () => {
    mocks.role.canSupervise = true
    mocks.role.role = 'supervisor'
    renderScreen({ scope: 'team' })

    expect(screen.getByRole('tab', { name: 'Equipo' })).toBeInTheDocument()
    await screen.findAllByText(OPEN[0].title)
    expect(mocks.getTasksTable).toHaveBeenCalledWith(
      expect.objectContaining({ scope: 'all' })
    )
  })
})
