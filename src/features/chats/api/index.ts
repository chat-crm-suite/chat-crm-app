import { searchClient } from './client.operations'
import {
  getMessagesByConversationId,
  uploadAttachment,
} from './message.operations'

export const api = {
  queries: {
    clients: {
      search: searchClient,
    },
    messages: {
      get: (conversationId: string, before?: string | null) =>
        getMessagesByConversationId(conversationId, before),
    },
  },
  commands: {
    messages: {
      upload: uploadAttachment,
    },
  },
}
