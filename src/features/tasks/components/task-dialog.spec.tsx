import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FIXTURE_TASKS } from '../__fixtures__/work-queue'
import { TaskDialog } from './task-dialog'

Element.prototype.scrollIntoView = vi.fn()
Element.prototype.hasPointerCapture = vi.fn(() => false)
Element.prototype.releasePointerCapture = vi.fn()

const mocks = vi.hoisted(() => ({
  completeTask: vi.fn(),
  updateTask: vi.fn(),
  createTask: vi.fn(),
  searchCompanyMembers: vi.fn(),
}))
vi.mock('@/hooks/use-member-role', () => ({
  useMemberRole: () => ({
    role: 'agent',
    memberId: 'm-ana',
    isAdmin: false,
    canSupervise: false,
  }),
}))
vi.mock('@/services/task.service', () => ({
  completeTask: mocks.completeTask,
  updateTask: mocks.updateTask,
  createTask: mocks.createTask,
}))
vi.mock('@/services/chat.service', () => ({
  searchCompanyMembers: mocks.searchCompanyMembers,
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

function renderDialog() {
  const onOpenChange = vi.fn()
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  render(
    <TaskDialog open task={FIXTURE_TASKS[0]} onOpenChange={onOpenChange} />,
    { wrapper }
  )
  return { onOpenChange, user: userEvent.setup() }
}

describe('TaskDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.completeTask.mockResolvedValue({
      ...FIXTURE_TASKS[0],
      status: 'done',
    })
    mocks.updateTask.mockResolvedValue(FIXTURE_TASKS[0])
  })

  it('shows the task detail and completes it with a resolution', async () => {
    const { user, onOpenChange } = renderDialog()

    expect(screen.getByText(FIXTURE_TASKS[0].title)).toBeInTheDocument()
    expect(screen.getByText('Alta')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Completar' }))
    await user.type(
      screen.getByPlaceholderText(/Cómo concluyó/),
      'Factura enviada'
    )
    await user.click(screen.getByRole('button', { name: 'Completar tarea' }))

    expect(mocks.completeTask).toHaveBeenCalledWith(FIXTURE_TASKS[0].id, {
      resolution: 'Factura enviada',
    })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('switches to the edit form', async () => {
    renderDialog()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Editar' }))

    expect(screen.getByPlaceholderText('Qué hay que hacer')).toHaveValue(
      FIXTURE_TASKS[0].title
    )
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument()
  })
})
