import { beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'

import type { ChatMessage } from '../../types/chat.domain'
import { ConversationThread } from './thread'

function makeMessage(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: 'm-1',
    conversationId: 'c-1',
    timestamp: new Date('2026-10-06T09:12:00'),
    status: 'read',
    sender: { id: 'customer-1', type: 'customer' },
    clientMessageId: null,
    msg: { type: 'text', text: 'Hola' },
    ...overrides,
  }
}

const renderThread = (
  props: Partial<ComponentProps<typeof ConversationThread>> = {}
) =>
  render(
    <ConversationThread
      messages={[]}
      customerName='Rosa Medina'
      onRetry={vi.fn()}
      {...props}
    />
  )

describe('ConversationThread', () => {
  beforeAll(() => {
    // jsdom has no layout, so the scroller's smooth scroll hits this stub.
    Element.prototype.scrollTo = vi.fn()
  })

  it('guides the user when the conversation has no messages', () => {
    renderThread()

    expect(screen.getByText('Aún no hay mensajes')).toBeInTheDocument()
    expect(screen.getByText(/Rosa Medina/)).toBeInTheDocument()
  })

  it('shows skeletons while the history loads', () => {
    renderThread({ loading: true })

    const viewport = screen.getByLabelText('Conversación')
    const content = viewport.querySelector(
      '[data-slot="message-scroller-content"]'
    )

    expect(content).toHaveAttribute('aria-busy', 'true')
    expect(document.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0)
    expect(screen.queryByText('Aún no hay mensajes')).not.toBeInTheDocument()
  })

  it('resolves sender names and only ticks outbound messages', () => {
    renderThread({
      messages: [
        makeMessage({ id: 'm-1' }),
        makeMessage({
          id: 'm-2',
          sender: { id: 'member-1', type: 'member' },
        }),
        makeMessage({
          id: 'm-3',
          sender: { id: 'member-2', type: 'member' },
        }),
        makeMessage({
          id: 'm-4',
          sender: { id: 'system', type: 'system' },
        }),
      ],
      currentMemberId: 'member-1',
      currentMemberName: 'Aron Chancan',
    })

    expect(screen.getByText('Rosa Medina')).toBeInTheDocument()
    expect(screen.getByText('Tú')).toBeInTheDocument()
    expect(screen.getByText('Agente')).toBeInTheDocument()
    expect(screen.getByText('Sistema')).toBeInTheDocument()
    expect(screen.getAllByLabelText('Leído')).toHaveLength(2)
  })

  it('separates days with a date marker', () => {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    yesterday.setHours(15, 40, 0, 0)

    renderThread({
      messages: [
        makeMessage({ id: 'm-1', timestamp: yesterday }),
        makeMessage({ id: 'm-2', timestamp: new Date() }),
      ],
    })

    expect(screen.getByText('Ayer')).toBeInTheDocument()
    expect(screen.getByText('Hoy')).toBeInTheDocument()
  })

  it('keeps only message items as direct content children', () => {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    yesterday.setHours(15, 40, 0, 0)

    renderThread({
      messages: [
        makeMessage({ id: 'm-1', timestamp: yesterday }),
        makeMessage({ id: 'm-2', timestamp: new Date() }),
      ],
      hasOlder: true,
    })

    const viewport = screen.getByLabelText('Conversación')
    const content = viewport.querySelector(
      '[data-slot="message-scroller-content"]'
    ) as HTMLElement
    const children = Array.from(content.children).filter(
      (child) => !child.hasAttribute('data-message-scroller-spacer')
    )

    expect(children.length).toBeGreaterThan(0)
    expect(
      children.every(
        (child) => child.getAttribute('data-slot') === 'message-scroller-item'
      )
    ).toBe(true)
  })

  it('starts a new group at each page boundary', () => {
    const messages = [
      makeMessage({ id: 'm-1' }),
      makeMessage({ id: 'm-2' }),
    ]
    const view = renderThread({ messages })

    expect(
      view.container.querySelectorAll('[data-slot="message-scroller-item"]')
    ).toHaveLength(1)

    view.rerender(
      <ConversationThread
        messages={messages}
        customerName='Rosa Medina'
        onRetry={vi.fn()}
        pageStarts={new Set(['m-2'])}
      />
    )

    expect(
      view.container.querySelectorAll('[data-slot="message-scroller-item"]')
    ).toHaveLength(2)
  })

  it('loads one older page per upward wheel gesture', () => {
    const onLoadOlder = vi.fn()
    const messages = [makeMessage({ id: 'm-1' })]
    const view = renderThread({ messages, hasOlder: true, onLoadOlder })
    const viewport = screen.getByLabelText('Conversación')

    viewport.scrollTop = 100
    fireEvent.wheel(viewport, { deltaY: -100 })
    expect(onLoadOlder).toHaveBeenCalledTimes(1)

    fireEvent.wheel(viewport, { deltaY: -100 })
    expect(onLoadOlder).toHaveBeenCalledTimes(1)

    const props = {
      messages,
      customerName: 'Rosa Medina',
      onRetry: vi.fn(),
      hasOlder: true,
      onLoadOlder,
    }
    view.rerender(<ConversationThread {...props} isLoadingOlder />)
    view.rerender(<ConversationThread {...props} isLoadingOlder={false} />)

    viewport.scrollTop = 50
    fireEvent.wheel(viewport, { deltaY: -100 })
    expect(onLoadOlder).toHaveBeenCalledTimes(2)
  })

  it('anchors the previous cursor below the top after loading older', () => {
    const onLoadOlder = vi.fn()
    const newest = makeMessage({
      id: 'm-2',
      timestamp: new Date('2026-10-06T10:00:00'),
    })
    const oldest = makeMessage({
      id: 'm-1',
      timestamp: new Date('2026-10-06T09:00:00'),
    })
    const view = renderThread({
      messages: [newest],
      hasOlder: true,
      onLoadOlder,
    })
    const viewport = screen.getByLabelText('Conversación')

    viewport.scrollTop = 100
    fireEvent.wheel(viewport, { deltaY: -100 })
    expect(onLoadOlder).toHaveBeenCalledTimes(1)

    const rect = (top: number) =>
      ({
        top,
        bottom: top + 40,
        left: 0,
        right: 100,
        width: 100,
        height: 40,
        x: 0,
        y: top,
        toJSON: () => ({}),
      }) as DOMRect

    const spy = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: Element) {
        if (this === viewport) return rect(0)
        if ((this as HTMLElement).dataset.messageId === 'm-2') return rect(500)
        return rect(0)
      })

    view.rerender(
      <ConversationThread
        messages={[oldest, newest]}
        pageStarts={new Set(['m-2'])}
        customerName='Rosa Medina'
        onRetry={vi.fn()}
        hasOlder
        onLoadOlder={onLoadOlder}
      />
    )

    // Cursor top in content coords = 500 - 0 + 100; leave a 24px gap.
    expect(viewport.scrollTop).toBe(576)
    spy.mockRestore()
  })
})
