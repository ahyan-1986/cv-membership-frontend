import { api } from './client';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface WhatsAppConfig {
  id: string;
  appProjectId: string;
  phoneNumberId: string;
  businessId: string;
  displayPhone: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SaveWhatsAppConfigPayload {
  phoneNumberId: string;
  businessId: string;
  accessToken: string;
  displayPhone: string;
  webhookVerifyToken: string;
  enabled: boolean;
}

export interface WhatsAppTemplate {
  id: string;
  appProjectId: string;
  metaTemplateId: string;
  name: string;
  language: string;
  category: string;
  status: string;
  headerText?: string;
  bodyText: string;
  footerText?: string;
  buttonsJson?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWhatsAppTemplatePayload {
  name: string;
  language: string;
  category: string;
  headerText?: string;
  bodyText: string;
  footerText?: string;
  buttonsJson?: string;
  headerExamples?: string[];
  bodyExamples?: string[];
}

export interface WhatsAppBlast {
  id: string;
  appProjectId: string;
  templateId: string;
  templateName: string;
  status: string;
  totalCount: number;
  sentCount: number;
  failedCount: number;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  recipients?: WhatsAppBlastRecipient[];
}

export interface WhatsAppBlastRecipient {
  id: string;
  blastId: string;
  projectMemberId: string;
  phone: string;
  status: string;
  metaMessageId?: string;
  errorMessage?: string;
  sentAt?: string;
  createdAt: string;
}

export interface TemplateParam {
  source: 'member_name' | 'member_first_name' | 'member_last_name' | 'member_email' | 'member_phone' | 'member_no' | 'custom';
  value?: string;
}

export interface SendBlastPayload {
  templateId: string;
  memberIds: string[];
  parameters?: TemplateParam[];
}

// ── API ────────────────────────────────────────────────────────────────────────

export const whatsappApi = {
  // Config
  saveConfig: (payload: SaveWhatsAppConfigPayload) =>
    api.post<{ data: WhatsAppConfig }>('/api/member/whatsapp/config', payload),

  getConfig: () =>
    api.get<{ data: WhatsAppConfig }>('/api/member/whatsapp/config'),

  // Templates
  createTemplate: (payload: CreateWhatsAppTemplatePayload) =>
    api.post<{ data: WhatsAppTemplate }>('/api/member/whatsapp/template', payload),

  listTemplates: (params?: { page?: number; size?: number }) =>
    api.get('/api/member/whatsapp/template', { params }),

  syncTemplateStatus: (id: string) =>
    api.post(`/api/member/whatsapp/template/${id}/sync`),

  syncAllTemplates: () =>
    api.post('/api/member/whatsapp/template/sync-all'),

  deleteTemplate: (id: string) =>
    api.delete(`/api/member/whatsapp/template/${id}`),

  // Blasts
  sendBlast: (payload: SendBlastPayload) =>
    api.post('/api/member/whatsapp/blast', payload),

  listBlasts: (params?: { page?: number; size?: number }) =>
    api.get('/api/member/whatsapp/blast', { params }),

  getBlast: (id: string) =>
    api.get<{ data: WhatsAppBlast }>(`/api/member/whatsapp/blast/${id}`),
};
