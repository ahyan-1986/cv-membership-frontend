import { api } from './client';

export interface AppNotification {
  id: string;
  appProjectId: string;
  projectMemberId: string;
  type: 'inbox_new_message' | 'inbox_reply' | 'inbox_admin_pm';
  title: string;
  body?: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export const notificationsApi = {
  list: (params: { page?: number; size?: number } = {}) =>
    api.get<{ data: AppNotification[]; totalItems: number; totalPages: number; page: number; pageSize: number }>(
      '/api/member/notification/list',
      { params }
    ),

  unreadCount: () =>
    api.get<{ count: number }>('/api/member/notification/unread-count'),

  markRead: (id: string) =>
    api.patch(`/api/member/notification/${id}/read`),

  markAllRead: () =>
    api.patch('/api/member/notification/read-all'),
};
