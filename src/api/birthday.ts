import { api } from './client';
import type { ClaimItemRecord } from './spin';

export interface BirthdayVoucherSettingsResponse {
  enabled: boolean;
  amount: number;
  minSpend: number;
  daysBefore: number;
  daysAfter: number;
  testMode: boolean;
  testPhones: string;
}

export interface BirthdayVoucherSettingsRequest {
  enabled?: boolean;
  amount?: number;
  minSpend?: number;
  daysBefore?: number;
  daysAfter?: number;
  testMode?: boolean;
  testPhones?: string;
}

export interface BirthdayJobDetail {
  projectId: string;
  memberId: string;
  memberName: string;
  memberPhone: string;
  dateOfBirth: string;
  status: string;
  claimCode?: string;
  message?: string;
}

export interface BirthdayJobSummary {
  executedAt: string;
  projectsCount: number;
  eligibleCount: number;
  issuedCount: number;
  skippedCount: number;
  errorCount: number;
  details: BirthdayJobDetail[];
}

export interface BirthdayEligibilityResponse {
  projectMemberId: string;
  memberName: string;
  memberPhone: string;
  dateOfBirth: string;
  hasDateOfBirth: boolean;
  alreadyIssuedYear?: number;
  isEligible: boolean;
  reason?: string;
  birthdayThisYear?: string;
  windowStart?: string;
  windowEnd?: string;
  existingVoucher?: ClaimItemRecord;
}

export type BirthdayEligibility = BirthdayEligibilityResponse;

export interface BirthdayVoucherLog {
  id: string;
  appProjectId: string;
  projectMemberId: string;
  spinResultId: string;
  memberName: string;
  memberPhone: string;
  claimCode: string;
  voucherLabel: string;
  voucherAmount: number;
  validFrom?: string;
  validTo?: string;
  triggerType: 'AUTO_JOB' | 'MANUAL' | 'RESEND' | string;
  triggeredBy: string;
  whatsappStatus: 'SENT' | 'FAILED' | 'SKIPPED' | string;
  errorMessage?: string;
  sentAt: string;
  createdAt: string;
}

export interface BirthdayVoucherLogsResponse {
  data: BirthdayVoucherLog[];
  totalItems: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const birthdayApi = {
  getSettings: () =>
    api.get<{ data: BirthdayVoucherSettingsResponse }>('/api/birthday/settings'),

  updateSettings: (data: BirthdayVoucherSettingsRequest) =>
    api.post<{ data: BirthdayVoucherSettingsResponse }>('/api/birthday/settings', data),

  runJob: () =>
    api.post<{ data: BirthdayJobSummary }>('/api/birthday/run-job'),

  manualIssue: (projectMemberId: string) =>
    api.post<{ data: ClaimItemRecord }>('/api/birthday/manual-issue', { projectMemberId }),

  checkEligibility: (memberId: string) =>
    api.get<{ data: BirthdayEligibilityResponse }>(`/api/birthday/eligibility/${memberId}`),

  listLogs: (params?: { search?: string; page?: number; pageSize?: number }) =>
    api.get<{ data: BirthdayVoucherLogsResponse }>('/api/birthday/logs', { params }),

  resendLog: (logId: string) =>
    api.post<{ data: BirthdayVoucherLog }>(`/api/birthday/logs/${logId}/resend`),
};
