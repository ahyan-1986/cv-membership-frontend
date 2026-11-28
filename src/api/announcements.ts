import { api } from './client';

export interface Announcement {
  id: string;
  appProjectId: string;
  title: string;
  content: string;
  status: 'draft' | 'published' | 'archived';
  isPinned: boolean;
  publishedAt?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  createdById: string;
  createdByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAnnouncementPayload {
  title: string;
  content: string;
  status: 'draft' | 'published';
  isPinned: boolean;
}

export interface UpdateAnnouncementPayload {
  title: string;
  content: string;
  status: 'draft' | 'published' | 'archived';
  isPinned: boolean;
}

export interface AnnouncementListParams {
  status?: string;
  search?: string;
  page?: number;
  size?: number;
}

export const announcementsApi = {
  list: (params: AnnouncementListParams = {}) =>
    api.get('/api/member/announcement/list', { params }),

  getById: (id: string) =>
    api.get(`/api/member/announcement/${id}`),

  create: (payload: CreateAnnouncementPayload) =>
    api.post('/api/member/announcement', payload),

  update: (id: string, payload: UpdateAnnouncementPayload) =>
    api.patch(`/api/member/announcement/${id}`, payload),

  delete: (id: string) =>
    api.delete(`/api/member/announcement/${id}`),

  uploadAttachment: (id: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post(`/api/member/announcement/${id}/attachment`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  togglePin: (id: string) =>
    api.patch(`/api/member/announcement/${id}/pin`, {}),
};
