import { api } from './client';

export interface ActivityLogListRequest {
  search?: string;
  module?: string;
  actorRole?: string;
  dateFrom?: string;
  dateTo?: string;
  page: number;
  pageSize: number;
}

export const activityApi = {
  list: (body: ActivityLogListRequest) =>
    api.post('/api/member/activity-log/list', body),
};
