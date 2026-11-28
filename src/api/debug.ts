import { api } from './client';

export type LogLevel = 'info' | 'warn' | 'error';

export interface LogEntry {
  time: string;
  level: LogLevel;
  message: string;
}

export interface GetLogsResponse {
  data: LogEntry[];
  total: number;
  size: number;
}

export interface GetLogsParams {
  limit?: number;
  search?: string;
  level?: string;
}

export const debugApi = {
  getLogs: (params?: GetLogsParams) =>
    api.get<GetLogsResponse>('/api/system/debug/logs', { params }),

  clearLogs: () =>
    api.delete<{ message: string }>('/api/system/debug/logs'),
};
