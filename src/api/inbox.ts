import { api } from './client';

export interface Conversation {
  id: string;
  appProjectId: string;
  memberId: string;
  memberName: string;
  subject: string;
  status: 'open' | 'resolved';
  createdAt: string;
  updatedAt: string;
  messages?: ConversationMessage[];
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderRole: 'member' | 'admin';
  content: string;
  createdAt: string;
}

export interface PagedConversations {
  data: Conversation[];
  totalItems: number;
  totalPages: number;
  page: number;
  pageSize: number;
}

export const inboxApi = {
  /** Open a new support thread (any member). */
  open: (payload: { subject: string; message: string }) =>
    api.post<Conversation>('/api/member/inbox', payload),

  /** My own conversations (member view). */
  myList: (params: { page?: number; size?: number } = {}) =>
    api.get<PagedConversations>('/api/member/inbox/my', { params }),

  /** All conversations in the project (admin view). */
  adminList: (params: { status?: string; page?: number; size?: number } = {}) =>
    api.get<PagedConversations>('/api/member/inbox/admin', { params }),

  /** Single thread with messages. */
  getThread: (id: string) =>
    api.get<Conversation>(`/api/member/inbox/${id}`),

  /** Post a reply. */
  reply: (id: string, content: string) =>
    api.post<ConversationMessage>(`/api/member/inbox/${id}/reply`, { content }),

  /** Mark resolved (admin). */
  resolve: (id: string) =>
    api.patch(`/api/member/inbox/${id}/resolve`),

  /** Reopen (admin). */
  reopen: (id: string) =>
    api.patch(`/api/member/inbox/${id}/reopen`),

  /** Admin initiates a new conversation with a specific member. */
  adminStart: (payload: { targetMemberId: string; subject: string; message: string }) =>
    api.post<Conversation>('/api/member/inbox/admin/start', payload),
};
