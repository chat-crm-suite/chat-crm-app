import {
  ConversationMessagesPageSchema,
  StagedUploadSchema,
  type AttachmentType,
  type StagedUpload,
} from '@chat-crm/contracts'
import { client } from '@/lib/http'
import type { ChatMessage, MessagesPage } from '../types/chat.domain'
import { parseContract } from '@/lib/contract-parse'

const conversations = client('/conversations')

/**
 * One page of the thread, newest first. Omit `before` for the latest page and
 * pass the previous page's `nextCursor` to walk towards the start.
 */
export const getMessagesByConversationId = async (
  conversationId: string,
  before?: string | null
): Promise<MessagesPage> => {
  const { data } = await conversations.get<unknown>(
    `/${conversationId}/messages`,
    { params: before ? { before } : undefined }
  )
  const page = parseContract(ConversationMessagesPageSchema, data ?? {
    items: [],
    nextCursor: null,
  })

  return { items: page.items as ChatMessage[], nextCursor: page.nextCursor }
}

export interface UploadOptions {
  /** Upload progress in [0, 1]. */
  onProgress?: (progress: number) => void
  signal?: AbortSignal
}

/**
 * Stages a file to send in a conversation (`POST /conversations/:id/uploads`).
 * The API checks it against the channel and answers the `uploadId` a send
 * then references.
 */
export const uploadAttachment = async (
  conversationId: string,
  upload: { file: File; kind: AttachmentType; durationMs?: number | null },
  { onProgress, signal }: UploadOptions = {}
): Promise<StagedUpload> => {
  const form = new FormData()
  form.append('kind', upload.kind)
  if (upload.durationMs) form.append('durationMs', String(Math.round(upload.durationMs)))
  form.append('file', upload.file, upload.file.name)

  const { data } = await conversations.post<unknown>(`/${conversationId}/uploads`, form, {
    signal,
    onUploadProgress: (event) => {
      if (event.total) onProgress?.(event.loaded / event.total)
    },
  })

    return parseContract(StagedUploadSchema, data)
}
