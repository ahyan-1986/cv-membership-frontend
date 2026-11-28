import { api } from './client';

export interface Post {
  id: string;
  appProjectId: string;
  authorId: string;
  authorName?: string;
  authorAvatar?: string;
  title: string;
  content: string;
  tags: string[];
  coverImageUrl?: string;
  status: 'visible' | 'hidden';
  isPinned: boolean;
  isLocked: boolean;
  likeCount: number;
  commentCount: number;
  viewCount: number;
  lastActivityAt: string;
  createdAt: string;
  updatedAt: string;
  reactionSummary?: Record<string, number>;
  userReactions?: string[];
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName?: string;
  authorAvatar?: string;
  content: string;
  isHidden: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PostFeedParams {
  sort?: 'recent' | 'trending';
  search?: string;
  tags?: string;
  page?: number;
  size?: number;
}

export const postsApi = {
  feed: (params: PostFeedParams = {}) =>
    api.get('/api/member/post/list', { params }),

  getById: (id: string) =>
    api.get(`/api/member/post/${id}`),

  create: (payload: { title: string; content: string; tags: string[] }) =>
    api.post('/api/member/post', payload),

  update: (id: string, payload: { title: string; content: string; tags: string[] }) =>
    api.patch(`/api/member/post/${id}`, payload),

  delete: (id: string) =>
    api.delete(`/api/member/post/${id}`),

  uploadCoverImage: (id: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post(`/api/member/post/${id}/cover-image`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  toggleHide: (id: string) =>
    api.patch(`/api/member/post/${id}/hide`, {}),

  togglePin: (id: string) =>
    api.patch(`/api/member/post/${id}/pin`, {}),

  toggleLock: (id: string) =>
    api.patch(`/api/member/post/${id}/lock`, {}),

  react: (id: string, reactionType: string) =>
    api.post(`/api/member/post/${id}/react`, { reactionType }),

  removeReaction: (id: string, reactionType: string) =>
    api.delete(`/api/member/post/${id}/react/${reactionType}`),

  listComments: (id: string, params: { page?: number; size?: number } = {}) =>
    api.get(`/api/member/post/${id}/comments`, { params }),

  addComment: (id: string, content: string) =>
    api.post(`/api/member/post/${id}/comment`, { content }),

  updateComment: (id: string, commentId: string, content: string) =>
    api.patch(`/api/member/post/${id}/comment/${commentId}`, { content }),

  deleteComment: (id: string, commentId: string) =>
    api.delete(`/api/member/post/${id}/comment/${commentId}`),

  hideComment: (id: string, commentId: string) =>
    api.patch(`/api/member/post/${id}/comment/${commentId}/hide`, {}),
};
