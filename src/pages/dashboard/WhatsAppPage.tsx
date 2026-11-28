import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Settings,
  FileText,
  Send,
  Plus,
  Trash2,
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import {
  whatsappApi,
  type SaveWhatsAppConfigPayload,
  type CreateWhatsAppTemplatePayload,
  type WhatsAppTemplate,
  type WhatsAppBlast,
  type TemplateParam,
} from '@/api/whatsapp';
import { membersApi } from '@/api/members';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';

const PAGE_SIZE = 10;
const TABS = ['Config', 'Templates', 'Blasts'] as const;
type Tab = (typeof TABS)[number];

// ── Status helpers ─────────────────────────────────────────────────────────────
const TEMPLATE_STATUS: Record<string, { label: string; color: string }> = {
  APPROVED: { label: 'Approved', color: 'bg-green-100 text-green-800' },
  PENDING: { label: 'Pending', color: 'bg-yellow-100 text-yellow-800' },
  REJECTED: { label: 'Rejected', color: 'bg-red-100 text-red-800' },
};

const BLAST_STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pending', color: 'bg-yellow-100 text-yellow-800' },
  processing: { label: 'Processing', color: 'bg-blue-100 text-blue-800' },
  completed: { label: 'Completed', color: 'bg-green-100 text-green-800' },
  failed: { label: 'Failed', color: 'bg-red-100 text-red-800' },
};

function StatusBadge({ status, map }: { status: string; map: Record<string, { label: string; color: string }> }) {
  const s = map[status] ?? { label: status, color: 'bg-gray-100 text-gray-500' };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${s.color}`}>
      {s.label}
    </span>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Config Tab
// ═══════════════════════════════════════════════════════════════════════════════
function ConfigTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data, isLoading } = useQuery({
    queryKey: ['whatsapp-config'],
    queryFn: () => whatsappApi.getConfig(),
  });
  const config = data?.data?.data;

  const [form, setForm] = useState<SaveWhatsAppConfigPayload>({
    phoneNumberId: '',
    businessId: '',
    accessToken: '',
    displayPhone: '',
    webhookVerifyToken: '',
    enabled: true,
  });
  const [initialized, setInitialized] = useState(false);

  if (!isLoading && config && !initialized) {
    setForm({
      phoneNumberId: config.phoneNumberId || '',
      businessId: config.businessId || '',
      accessToken: '', // never returned from API
      displayPhone: config.displayPhone || '',
      webhookVerifyToken: '',
      enabled: config.enabled ?? true,
    });
    setInitialized(true);
  }

  const saveMut = useMutation({
    mutationFn: () => whatsappApi.saveConfig(form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['whatsapp-config'] });
      toast('Configuration saved');
    },
    onError: () => toast('Failed to save configuration', 'error'),
  });

  if (isLoading) return <p className="text-sm text-[var(--text-3)]">Loading...</p>;

  return (
    <Card>
      <CardHeader>
        <h3 className="text-lg font-semibold text-[var(--text-1)]">WhatsApp Business API Configuration</h3>
        <p className="text-sm text-[var(--text-3)]">Connect your Meta WhatsApp Business Account</p>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-4 max-w-lg"
          onSubmit={(e) => {
            e.preventDefault();
            saveMut.mutate();
          }}
        >
          <div>
            <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Phone Number ID</label>
            <Input value={form.phoneNumberId} onChange={(e) => setForm({ ...form, phoneNumberId: e.target.value })} required />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Business ID</label>
            <Input value={form.businessId} onChange={(e) => setForm({ ...form, businessId: e.target.value })} required />
            <p className="text-xs text-[var(--text-3)] mt-0.5">Required for creating and managing message templates</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Access Token</label>
            <Input
              type="password"
              value={form.accessToken}
              onChange={(e) => setForm({ ...form, accessToken: e.target.value })}
              placeholder={config ? '••••••••  (leave blank to keep current)' : ''}
              required={!config}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Webhook Verify Token</label>
            <Input
              value={form.webhookVerifyToken}
              onChange={(e) => setForm({ ...form, webhookVerifyToken: e.target.value })}
              placeholder="e.g. cv_whatsapp_verify_token_2026"
            />
            <p className="text-xs text-[var(--text-3)] mt-0.5">Secret token entered in Meta Webhooks dashboard</p>
          </div>
          <Button type="submit" disabled={saveMut.isPending}>
            {saveMut.isPending ? 'Saving...' : 'Save Configuration'}
          </Button>
        </form>

        {/* Meta Webhook Setup Instructions Card */}
        <div className="mt-6 p-4 rounded-2xl bg-gradient-to-r from-amber-50/80 to-yellow-50/50 dark:from-amber-950/20 dark:to-neutral-900 border border-amber-200/80 dark:border-amber-900/40 space-y-3 shadow-2xs">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-sm">
            <span>⚡</span> Meta Webhook Configuration Details
          </div>
          <p className="text-xs text-[var(--text-3)] leading-relaxed">
            Copy and paste these exact values into your Meta Developer Dashboard under <strong>WhatsApp → Configuration → Edit Webhooks</strong>:
          </p>
          <div className="space-y-2 text-xs text-[var(--text-2)]">
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
              <span className="font-semibold text-[var(--text-1)] min-w-28">Callback URL:</span>
              <code className="px-2.5 py-1 rounded-lg bg-white dark:bg-neutral-900 border border-[var(--border-subtle)] font-mono text-emerald-600 dark:text-emerald-400 font-bold select-all">
                https://cv-membership-demo-api.containerverse.cloud/api/public/whatsapp/webhook
              </code>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
              <span className="font-semibold text-[var(--text-1)] min-w-28">Verify Token:</span>
              <code className="px-2.5 py-1 rounded-lg bg-white dark:bg-neutral-900 border border-[var(--border-subtle)] font-mono text-amber-600 dark:text-amber-400 font-bold select-all">
                {form.webhookVerifyToken || 'cv_whatsapp_verify_token_2026'}
              </code>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Templates Tab
// ═══════════════════════════════════════════════════════════════════════════════
function TemplatesTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const defaultForm: CreateWhatsAppTemplatePayload = {
    name: '',
    language: 'en',
    category: 'MARKETING',
    headerText: 'Special Discount Offer',
    bodyText: 'Hi {{1}}, we have an exclusive offer just for you! Use code {{2}} to enjoy a special discount on your next purchase. Don\'t miss out!',
    footerText: 'Reply STOP to opt out',
    buttonsJson: JSON.stringify([
      { type: 'URL', text: 'Shop now', url: 'https://example.com' },
      { type: 'COPY_CODE', text: 'Copy code' },
    ]),
    bodyExamples: ['John', 'HEALTH'],
  };
  const [form, setForm] = useState<CreateWhatsAppTemplatePayload>(defaultForm);
  const buttons: Array<{ type: string; text: string; url?: string; phoneNumber?: string; example?: string[] }> = (() => {
    try { return form.buttonsJson ? JSON.parse(form.buttonsJson) : []; } catch { return []; }
  })();
  const setButtons = (b: typeof buttons) => setForm({ ...form, buttonsJson: b.length ? JSON.stringify(b) : '' });

  const { data, isLoading } = useQuery({
    queryKey: ['whatsapp-templates', page],
    queryFn: () => whatsappApi.listTemplates({ page, size: PAGE_SIZE }),
  });
  const templates: WhatsAppTemplate[] = data?.data?.data ?? [];
  const total: number = data?.data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE) || 1;

  const createMut = useMutation({
    mutationFn: () => whatsappApi.createTemplate(form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['whatsapp-templates'] });
      setShowCreate(false);
      setForm(defaultForm);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error || 'Failed to create template';
      toast(msg, 'error');
    },
  });

  const syncMut = useMutation({
    mutationFn: (id: string) => whatsappApi.syncTemplateStatus(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['whatsapp-templates'] }),
  });

  const syncAllMut = useMutation({
    mutationFn: () => whatsappApi.syncAllTemplates(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['whatsapp-templates'] });
      toast('Templates synced from Meta');
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error || 'Failed to sync templates';
      toast(msg, 'error');
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => whatsappApi.deleteTemplate(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['whatsapp-templates'] }),
    onError: () => toast('Failed to delete template', 'error'),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-[var(--text-1)]">Message Templates</h3>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => syncAllMut.mutate()} disabled={syncAllMut.isPending}>
            <RefreshCw size={14} className={`mr-1 ${syncAllMut.isPending ? 'animate-spin' : ''}`} />
            {syncAllMut.isPending ? 'Syncing...' : 'Sync from Meta'}
          </Button>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus size={14} className="mr-1" /> New Template
          </Button>
        </div>
      </div>

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowCreate(false)}>
          <div className="bg-[var(--bg-surface)] rounded-xl shadow-xl w-full max-w-2xl mx-4 p-6 border border-[var(--border-default)] max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h4 className="text-lg font-semibold text-[var(--text-1)] mb-1">Create Template</h4>
            <p className="text-xs text-[var(--text-3)] mb-4">Templates must be approved by Meta before they can be used to send messages. Review usually takes a few minutes to 24 hours.</p>

            {/* Guidelines */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 text-xs text-blue-800 space-y-1">
              <p className="font-semibold">Meta Template Guidelines:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                <li><strong>Marketing</strong> — Promotions, offers. Supports header, body, footer, and buttons (URL, copy code).</li>
                <li><strong>Utility</strong> — Order updates, confirmations. Body + optional buttons. No header.</li>
                <li><strong>Authentication</strong> — OTP / verification codes. Body only — no header, footer, or buttons.</li>
                <li><strong>Body text</strong> — Use <code className="bg-blue-100 px-1 rounded">{`{{1}}`}</code>, <code className="bg-blue-100 px-1 rounded">{`{{2}}`}</code> for variables. Max 1024 characters.</li>
                <li><strong>Buttons</strong> — Max 3. Types: URL, Quick Reply, Phone, Copy Code.</li>
              </ul>
            </div>

            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                createMut.mutate();
              }}
            >
              <div>
                <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Category</label>
                <select
                  className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-3 text-sm text-[var(--text-1)]"
                  value={form.category}
                  onChange={(e) => {
                    const cat = e.target.value;
                    const defaults: Record<string, { header: string; body: string; footer: string; buttons: Array<{ type: string; text: string; url?: string }>; headerExamples: string[]; bodyExamples: string[] }> = {
                      MARKETING: {
                        header: 'Special Discount Offer',
                        body: 'Hi {{1}}, we have an exclusive offer just for you! Use code {{2}} to enjoy a special discount on your next purchase. Don\'t miss out!',
                        footer: 'Reply STOP to opt out',
                        buttons: [
                          { type: 'URL', text: 'Shop now', url: 'https://example.com' },
                          { type: 'COPY_CODE', text: 'Copy code' },
                        ],
                        headerExamples: [],
                        bodyExamples: ['John', 'HEALTH'],
                      },
                      UTILITY: {
                        header: '',
                        body: 'Good news! Your order {{1}} has shipped!\n\nHere\'s your tracking information, please check link below.',
                        footer: '',
                        buttons: [
                          { type: 'URL', text: 'Track shipment', url: 'https://example.com/track/{{1}}' },
                        ],
                        headerExamples: [],
                        bodyExamples: ['23KFEJJ2312'],
                      },
                      AUTHENTICATION: {
                        header: '',
                        body: '{{1}} is your verification code. For your security, do not share this code.',
                        footer: '',
                        buttons: [],
                        headerExamples: [],
                        bodyExamples: ['123456'],
                      },
                    };
                    const d = defaults[cat] ?? { header: '', body: '', footer: '', buttons: [], headerExamples: [], bodyExamples: [] };
                    setForm({ ...form, category: cat, headerText: d.header, bodyText: d.body, footerText: d.footer, buttonsJson: d.buttons.length ? JSON.stringify(d.buttons) : '', headerExamples: d.headerExamples, bodyExamples: d.bodyExamples });
                  }}
                >
                  <option value="MARKETING">Marketing</option>
                  <option value="UTILITY">Utility</option>
                  <option value="AUTHENTICATION">Authentication</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Template Name</label>
                  <Input
                    value={form.name}
                    onChange={(e) => {
                      const sanitized = e.target.value.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
                      setForm({ ...form, name: sanitized });
                    }}
                    placeholder="e.g. welcome_message"
                    required
                  />
                  <p className="text-xs text-[var(--text-3)] mt-0.5">Lowercase, letters, numbers, underscores only</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Language</label>
                  <select
                    className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-3 text-sm text-[var(--text-1)]"
                    value={form.language}
                    onChange={(e) => setForm({ ...form, language: e.target.value })}
                  >
                    <option value="en">English</option>
                    <option value="ms">Malay</option>
                    <option value="zh_CN">Chinese (Simplified)</option>
                    <option value="zh_TW">Chinese (Traditional)</option>
                    <option value="ta">Tamil</option>
                  </select>
                </div>
              </div>
              {form.category === 'MARKETING' && (
              <div>
                <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Header Text <span className="text-[var(--text-4)] font-normal">(optional, max 60 chars)</span></label>
                <Input value={form.headerText} onChange={(e) => setForm({ ...form, headerText: e.target.value })} maxLength={60} placeholder="e.g. Welcome to Our Community!" />
                {form.headerText && <p className="text-xs text-[var(--text-4)] mt-0.5 text-right">{form.headerText.length}/60</p>}
              </div>
              )}
              <div>
                <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Body Text <span className="text-[var(--text-4)] font-normal">(max 1024 chars)</span></label>
                <textarea
                  className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--text-1)] placeholder:text-[var(--text-4)] min-h-[100px] focus:outline-none focus:ring-2 focus:ring-[var(--brand-hex)] focus:border-transparent"
                  value={form.bodyText}
                  onChange={(e) => setForm({ ...form, bodyText: e.target.value })}
                  maxLength={1024}
                  placeholder={'e.g. Hello {{1}}, welcome to {{2}}! We\'re glad to have you.'}
                  required
                />
                <p className="text-xs text-[var(--text-4)] mt-0.5 text-right">{form.bodyText.length}/1024</p>
              </div>
              {form.category !== 'AUTHENTICATION' && (
              <div>
                <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Footer Text <span className="text-[var(--text-4)] font-normal">(optional, max 60 chars)</span></label>
                <Input value={form.footerText} onChange={(e) => setForm({ ...form, footerText: e.target.value })} maxLength={60} placeholder="e.g. Reply STOP to unsubscribe" />
                {form.footerText && <p className="text-xs text-[var(--text-4)] mt-0.5 text-right">{form.footerText.length}/60</p>}
              </div>
              )}
              {/* ── Buttons (Marketing & Utility) ── */}
              {form.category !== 'AUTHENTICATION' && (
              <div>
                <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Buttons <span className="text-[var(--text-4)] font-normal">(optional, max 3)</span></label>
                <div className="space-y-2">
                  {buttons.map((btn, i) => (
                    <div key={i} className="space-y-1">
                      <div className="flex items-center gap-2">
                        <select
                          className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-2 text-xs text-[var(--text-1)] w-32 shrink-0"
                          value={btn.type}
                          onChange={(e) => {
                            const nb = [...buttons];
                            nb[i] = { ...nb[i], type: e.target.value, url: e.target.value === 'URL' ? (nb[i].url || 'https://') : undefined, example: undefined };
                            setButtons(nb);
                          }}
                        >
                          <option value="URL">URL</option>
                          <option value="QUICK_REPLY">Quick Reply</option>
                          <option value="PHONE_NUMBER">Phone</option>
                          <option value="COPY_CODE">Copy Code</option>
                        </select>
                        <Input
                          className="flex-1"
                          value={btn.text}
                          onChange={(e) => { const nb = [...buttons]; nb[i] = { ...nb[i], text: e.target.value }; setButtons(nb); }}
                          placeholder="Button label"
                          maxLength={25}
                        />
                        {btn.type === 'URL' && (
                          <Input
                            className="flex-1"
                            value={btn.url || ''}
                            onChange={(e) => { const nb = [...buttons]; nb[i] = { ...nb[i], url: e.target.value }; setButtons(nb); }}
                            placeholder="https://example.com"
                          />
                        )}
                        {btn.type === 'PHONE_NUMBER' && (
                          <Input
                            className="flex-1"
                            value={btn.phoneNumber || ''}
                            onChange={(e) => { const nb = [...buttons]; nb[i] = { ...nb[i], phoneNumber: e.target.value }; setButtons(nb); }}
                            placeholder="+60123456789"
                          />
                        )}
                        <button type="button" className="text-red-400 hover:text-red-600 text-lg leading-none px-1" onClick={() => { const nb = buttons.filter((_, j) => j !== i); setButtons(nb); }}>&times;</button>
                      </div>
                      {btn.type === 'URL' && btn.url && /\{\{\d+\}\}/.test(btn.url) && (
                        <div className="flex items-center gap-2 ml-34">
                          <span className="text-xs text-amber-700">Sample URL:</span>
                          <Input
                            className="flex-1"
                            value={btn.example?.[0] || ''}
                            onChange={(e) => { const nb = [...buttons]; nb[i] = { ...nb[i], example: [e.target.value] }; setButtons(nb); }}
                            placeholder={btn.url.replace(/\{\{\d+\}\}/g, 'example')}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                  {buttons.length < 3 && (
                    <button
                      type="button"
                      className="text-xs text-[var(--brand-hex)] hover:underline"
                      onClick={() => setButtons([...buttons, { type: 'URL', text: '', url: 'https://' }])}
                    >
                      + Add button
                    </button>
                  )}
                </div>
              </div>
              )}
              {/* ── Sample Values for Variables ── */}
              {(() => {
                const headerVars = (form.headerText || '').match(/\{\{\d+\}\}/g) ?? [];
                const bodyVars = (form.bodyText || '').match(/\{\{\d+\}\}/g) ?? [];
                if (headerVars.length === 0 && bodyVars.length === 0) return null;

                const headerExamples = form.headerExamples ?? [];
                const bodyExamples = form.bodyExamples ?? [];

                return (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
                    <p className="text-xs font-semibold text-amber-800">Sample values <span className="font-normal">(required by Meta for template review)</span></p>
                    {headerVars.length > 0 && (
                      <div>
                        <p className="text-xs text-amber-700 mb-1">Header variables:</p>
                        <div className="flex flex-wrap gap-2">
                          {headerVars.map((v, i) => (
                            <div key={`h-${i}`} className="flex items-center gap-1">
                              <span className="text-xs text-amber-700 font-mono">{v}</span>
                              <Input
                                className="w-32"
                                value={headerExamples[i] ?? ''}
                                onChange={(e) => {
                                  const ex = [...headerExamples];
                                  ex[i] = e.target.value;
                                  setForm({ ...form, headerExamples: ex });
                                }}
                                placeholder={`e.g. Sample ${i + 1}`}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {bodyVars.length > 0 && (
                      <div>
                        <p className="text-xs text-amber-700 mb-1">Body variables:</p>
                        <div className="flex flex-wrap gap-2">
                          {bodyVars.map((v, i) => (
                            <div key={`b-${i}`} className="flex items-center gap-1">
                              <span className="text-xs text-amber-700 font-mono">{v}</span>
                              <Input
                                className="w-32"
                                value={bodyExamples[i] ?? ''}
                                onChange={(e) => {
                                  const ex = [...bodyExamples];
                                  ex[i] = e.target.value;
                                  setForm({ ...form, bodyExamples: ex });
                                }}
                                placeholder={`e.g. Sample ${i + 1}`}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" type="button" onClick={() => setShowCreate(false)}>Cancel</Button>
                <Button type="submit" disabled={createMut.isPending}>
                  {createMut.isPending ? 'Creating...' : 'Create Template'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Templates list */}
      {isLoading ? (
        <p className="text-sm text-[var(--text-3)]">Loading...</p>
      ) : templates.length === 0 ? (
        <Card>
          <CardContent>
            <div className="text-center py-8 text-[var(--text-3)]">
              <FileText size={40} className="mx-auto mb-2 opacity-40" />
              <p>No templates yet. Create one to get started.</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {templates.map((t) => (
            <Card key={t.id}>
              <CardContent>
                <div className="flex items-center justify-between py-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-[var(--text-1)] truncate">{t.name}</p>
                      <StatusBadge status={t.status} map={TEMPLATE_STATUS} />
                    </div>
                    <p className="text-xs text-[var(--text-3)] mt-0.5">
                      {t.category} &middot; {t.language} &middot; Created {new Date(t.createdAt).toLocaleDateString()}
                    </p>
                    {t.bodyText && (
                      <p className="text-sm text-[var(--text-2)] mt-1 line-clamp-2">{t.bodyText}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      title="Sync status"
                      onClick={() => syncMut.mutate(t.id)}
                      disabled={syncMut.isPending}
                    >
                      <RefreshCw size={14} className={syncMut.isPending ? 'animate-spin' : ''} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      title="Delete"
                      onClick={() => {
                        if (confirm(`Delete template "${t.name}"?`)) deleteMut.mutate(t.id);
                      }}
                    >
                      <Trash2 size={14} className="text-red-500" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft size={14} />
              </Button>
              <span className="text-sm text-[var(--text-3)]">{page} / {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                <ChevronRight size={14} />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Blasts Tab
// ═══════════════════════════════════════════════════════════════════════════════
function BlastsTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [showSend, setShowSend] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [viewingBlast, setViewingBlast] = useState<WhatsAppBlast | null>(null);
  const [paramMappings, setParamMappings] = useState<TemplateParam[]>([]);

  // Available templates (only APPROVED)
  const { data: tplData } = useQuery({
    queryKey: ['whatsapp-templates-approved'],
    queryFn: () => whatsappApi.listTemplates({ size: 100 }),
    enabled: showSend,
  });
  const approvedTemplates: WhatsAppTemplate[] = (tplData?.data?.data ?? []).filter(
    (t: WhatsAppTemplate) => t.status === 'APPROVED'
  );

  // Detect variables in selected template body + button URLs and build param mappings
  const selectedTemplate = approvedTemplates.find((t) => t.id === selectedTemplateId);
  const detectedVars: number[] = [];
  const varSources: Record<number, string> = {};
  if (selectedTemplate) {
    // Scan body
    for (const m of selectedTemplate.bodyText.matchAll(/\{\{(\d+)\}\}/g)) {
      const idx = parseInt(m[1], 10);
      if (!detectedVars.includes(idx)) { detectedVars.push(idx); varSources[idx] = 'Body'; }
    }
    // Scan button URLs
    try {
      const btns: Array<{ type: string; text: string; url?: string }> =
        selectedTemplate.buttonsJson ? JSON.parse(selectedTemplate.buttonsJson) : [];
      for (const btn of btns) {
        if (btn.type?.toUpperCase() === 'URL' && btn.url) {
          for (const m of btn.url.matchAll(/\{\{(\d+)\}\}/g)) {
            const idx = parseInt(m[1], 10);
            if (!detectedVars.includes(idx)) detectedVars.push(idx);
            varSources[idx] = `Button: ${btn.text}`;
          }
        }
      }
    } catch {}
    detectedVars.sort((a, b) => a - b);
  }

  const handleTemplateChange = (id: string) => {
    setSelectedTemplateId(id);
    const tpl = approvedTemplates.find((t) => t.id === id);
    if (!tpl) { setParamMappings([]); return; }
    const vars: number[] = [];
    for (const m of tpl.bodyText.matchAll(/\{\{(\d+)\}\}/g)) {
      const idx = parseInt(m[1], 10);
      if (!vars.includes(idx)) vars.push(idx);
    }
    try {
      const btns: Array<{ type: string; url?: string }> =
        tpl.buttonsJson ? JSON.parse(tpl.buttonsJson) : [];
      for (const btn of btns) {
        if (btn.type?.toUpperCase() === 'URL' && btn.url) {
          for (const m of btn.url.matchAll(/\{\{(\d+)\}\}/g)) {
            const idx = parseInt(m[1], 10);
            if (!vars.includes(idx)) vars.push(idx);
          }
        }
      }
    } catch {}
    vars.sort((a, b) => a - b);
    setParamMappings(vars.map(() => ({ source: 'custom' as const, value: '' })));
  };

  // Member search
  const { data: memberData } = useQuery({
    queryKey: ['members-for-blast', memberSearch],
    queryFn: () => membersApi.listMembers({ search: memberSearch, pageSize: 50 }),
    enabled: showSend,
  });
  const memberList = memberData?.data?.data;
  const members = Array.isArray(memberList) ? memberList : (memberList?.data ?? []);

  // Blasts list
  const { data: blastData, isLoading } = useQuery({
    queryKey: ['whatsapp-blasts', page],
    queryFn: () => whatsappApi.listBlasts({ page, size: PAGE_SIZE }),
  });
  const blasts: WhatsAppBlast[] = blastData?.data?.data ?? [];
  const total: number = blastData?.data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE) || 1;

  // Blast detail
  const { data: blastDetail } = useQuery({
    queryKey: ['whatsapp-blast', viewingBlast?.id],
    queryFn: () => whatsappApi.getBlast(viewingBlast!.id),
    enabled: !!viewingBlast,
  });
  const detailData = blastDetail?.data?.data;

  const sendMut = useMutation({
    mutationFn: () => whatsappApi.sendBlast({
      templateId: selectedTemplateId,
      memberIds: selectedMembers,
      parameters: paramMappings.length > 0 ? paramMappings : undefined,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['whatsapp-blasts'] });
      setShowSend(false);
      setSelectedTemplateId('');
      setSelectedMembers([]);
      setParamMappings([]);
      toast('Blast started! Messages are being sent in the background.');
    },
    onError: () => toast('Failed to start blast', 'error'),
  });

  const toggleMember = (id: string) => {
    setSelectedMembers((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  };

  const selectAll = () => {
    const ids = members.map((m: { id: string }) => m.id);
    setSelectedMembers((prev) => {
      const newSet = new Set(prev);
      ids.forEach((id: string) => newSet.add(id));
      return Array.from(newSet);
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-[var(--text-1)]">Message Blasts</h3>
        <Button size="sm" onClick={() => setShowSend(true)}>
          <Send size={14} className="mr-1" /> New Blast
        </Button>
      </div>

      {/* Send modal */}
      {showSend && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowSend(false)}>
          <div
            className="bg-[var(--bg-surface)] rounded-xl shadow-xl w-full max-w-2xl mx-4 p-6 max-h-[85vh] overflow-y-auto border border-[var(--border-default)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-lg font-semibold text-[var(--text-1)] mb-4">Send Message Blast</h4>

            {/* Template select */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Select Template</label>
              {approvedTemplates.length === 0 ? (
                <p className="text-sm text-[var(--text-3)]">No approved templates available. Create and wait for Meta approval.</p>
              ) : (
                <select
                  className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-3 text-sm text-[var(--text-1)]"
                  value={selectedTemplateId}
                  onChange={(e) => handleTemplateChange(e.target.value)}
                >
                  <option value="">-- Choose a template --</option>
                  {approvedTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.language})
                    </option>
                  ))}
                </select>
              )}

              {/* Template preview */}
              {selectedTemplate && (
                <div className="mt-2 bg-[var(--hover-bg)] rounded-lg p-3 text-xs text-[var(--text-2)]">
                  <p className="font-medium mb-1">Template body:</p>
                  <p className="whitespace-pre-wrap">{selectedTemplate.bodyText}</p>
                  {(() => {
                    try {
                      const btns: Array<{ type: string; text: string; url?: string }> =
                        selectedTemplate.buttonsJson ? JSON.parse(selectedTemplate.buttonsJson) : [];
                      if (!btns.length) return null;
                      return (
                        <div className="mt-2 pt-2 border-t border-[var(--border-default)]">
                          <p className="font-medium mb-1">Buttons:</p>
                          <div className="space-y-1">
                            {btns.map((btn, i) => (
                              <div key={i} className="flex items-start gap-1">
                                <span className="text-[var(--text-3)] shrink-0">[{btn.type}]</span>
                                <span>{btn.text}</span>
                                {btn.url && <span className="text-[var(--text-3)] break-all"> — {btn.url}</span>}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    } catch { return null; }
                  })()}
                </div>
              )}
            </div>

            {/* Variable mappings */}
            {detectedVars.length > 0 && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-[var(--text-2)] mb-2">
                  Template Variables
                </label>
                <p className="text-xs text-[var(--text-3)] mb-2">
                  Map each variable to a member field or enter a fixed value.
                </p>
                <div className="space-y-2">
                  {detectedVars.map((varNum, idx) => (
                    <div key={varNum} className="flex items-center gap-2">
                      <div className="shrink-0 w-28">
                        <span className="text-xs font-mono text-[var(--text-2)]">{`{{${varNum}}}`}</span>
                        {varSources[varNum] && (
                          <p className="text-[10px] text-[var(--text-3)] leading-tight">{varSources[varNum]}</p>
                        )}
                      </div>
                      <select
                        className="flex-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-2 text-sm text-[var(--text-1)]"
                        value={paramMappings[idx]?.source ?? 'custom'}
                        onChange={(e) => {
                          const newMappings = [...paramMappings];
                          newMappings[idx] = { source: e.target.value as TemplateParam['source'], value: newMappings[idx]?.value ?? '' };
                          setParamMappings(newMappings);
                        }}
                      >
                        <option value="custom">Custom Text</option>
                        <option value="member_name">Member Full Name</option>
                        <option value="member_first_name">Member First Name</option>
                        <option value="member_last_name">Member Last Name</option>
                        <option value="member_email">Member Email</option>
                        <option value="member_phone">Member Phone</option>
                        <option value="member_no">Member No.</option>
                      </select>
                      {paramMappings[idx]?.source === 'custom' && (
                        <Input
                          className="flex-1"
                          placeholder="Enter fixed value..."
                          value={paramMappings[idx]?.value ?? ''}
                          onChange={(e) => {
                            const newMappings = [...paramMappings];
                            newMappings[idx] = { ...newMappings[idx], value: e.target.value };
                            setParamMappings(newMappings);
                          }}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Member select */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-[var(--text-2)]">
                  Select Members ({selectedMembers.length} selected)
                </label>
                <Button variant="ghost" size="sm" onClick={selectAll} type="button">
                  Select All
                </Button>
              </div>
              <div className="relative mb-2">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-3)]" />
                <Input
                  className="pl-9"
                  placeholder="Search members..."
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                />
              </div>
              <div className="border border-[var(--border-default)] rounded-lg max-h-48 overflow-y-auto">
                {members.length === 0 ? (
                  <p className="text-sm text-[var(--text-3)] p-3">No members found</p>
                ) : (
                  members.map((m: { id: string; firstName?: string; lastName?: string; email?: string; phone?: string }) => (
                    <label key={m.id} className="flex items-center gap-2 px-3 py-2 hover:bg-[var(--hover-bg)] cursor-pointer text-sm">
                      <input
                        type="checkbox"
                        checked={selectedMembers.includes(m.id)}
                        onChange={() => toggleMember(m.id)}
                        className="rounded"
                      />
                      <span className="text-[var(--text-1)]">
                        {m.firstName} {m.lastName}
                      </span>
                      {m.phone && <span className="text-[var(--text-3)] text-xs">({m.phone})</span>}
                    </label>
                  ))
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowSend(false)}>Cancel</Button>
              <Button
                onClick={() => sendMut.mutate()}
                disabled={!selectedTemplateId || selectedMembers.length === 0 || sendMut.isPending}
              >
                {sendMut.isPending ? (
                  <>
                    <Loader2 size={14} className="mr-1 animate-spin" /> Sending...
                  </>
                ) : (
                  <>Send to {selectedMembers.length} member{selectedMembers.length !== 1 ? 's' : ''}</>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Blast detail modal */}
      {viewingBlast && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setViewingBlast(null)}>
          <div
            className="bg-[var(--bg-surface)] rounded-xl shadow-xl w-full max-w-2xl mx-4 p-6 max-h-[85vh] overflow-y-auto border border-[var(--border-default)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-lg font-semibold text-[var(--text-1)]">Blast Details</h4>
              <Button variant="ghost" size="sm" onClick={() => setViewingBlast(null)}>Close</Button>
            </div>
            <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
              <div>
                <span className="text-[var(--text-3)]">Template:</span>{' '}
                <span className="text-[var(--text-1)] font-medium">{viewingBlast.templateName}</span>
              </div>
              <div>
                <span className="text-[var(--text-3)]">Status:</span>{' '}
                <StatusBadge status={viewingBlast.status} map={BLAST_STATUS} />
              </div>
              <div>
                <span className="text-[var(--text-3)]">Total:</span>{' '}
                <span className="text-[var(--text-1)]">{viewingBlast.totalCount}</span>
              </div>
              <div>
                <span className="text-[var(--text-3)]">Sent:</span>{' '}
                <span className="text-green-600">{viewingBlast.sentCount}</span>
                {viewingBlast.failedCount > 0 && (
                  <span className="text-red-500 ml-2">Failed: {viewingBlast.failedCount}</span>
                )}
              </div>
            </div>
            {detailData?.recipients && detailData.recipients.length > 0 && (
              <div>
                <h5 className="text-sm font-medium text-[var(--text-2)] mb-2">Recipients</h5>
                <div className="border border-[var(--border-default)] rounded-lg max-h-60 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border-default)] text-left text-[var(--text-3)]">
                        <th className="px-3 py-2">Phone</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Sent At</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailData.recipients.map((r) => (
                        <tr key={r.id} className="border-b border-[var(--border-default)] last:border-0">
                          <td className="px-3 py-2 text-[var(--text-1)]">{r.phone}</td>
                          <td className="px-3 py-2">
                            {r.status === 'sent' ? (
                              <CheckCircle2 size={14} className="text-green-500 inline" />
                            ) : r.status === 'failed' ? (
                              <span className="flex items-center gap-1">
                                <XCircle size={14} className="text-red-500" />
                                <span className="text-xs text-red-500 truncate max-w-[150px]">{r.errorMessage}</span>
                              </span>
                            ) : (
                              <Clock size={14} className="text-yellow-500 inline" />
                            )}
                          </td>
                          <td className="px-3 py-2 text-[var(--text-3)]">
                            {r.sentAt ? new Date(r.sentAt).toLocaleString() : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Blasts list */}
      {isLoading ? (
        <p className="text-sm text-[var(--text-3)]">Loading...</p>
      ) : blasts.length === 0 ? (
        <Card>
          <CardContent>
            <div className="text-center py-8 text-[var(--text-3)]">
              <Send size={40} className="mx-auto mb-2 opacity-40" />
              <p>No blasts yet. Send your first message blast.</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {blasts.map((b) => (
            <Card key={b.id}>
              <CardContent>
                <div className="flex items-center justify-between py-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-[var(--text-1)]">{b.templateName}</p>
                      <StatusBadge status={b.status} map={BLAST_STATUS} />
                    </div>
                    <p className="text-xs text-[var(--text-3)] mt-0.5">
                      {new Date(b.createdAt).toLocaleString()} &middot; {b.sentCount}/{b.totalCount} sent
                      {b.failedCount > 0 && ` · ${b.failedCount} failed`}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" title="View details" onClick={() => setViewingBlast(b)}>
                    <Eye size={14} />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft size={14} />
              </Button>
              <span className="text-sm text-[var(--text-3)]">{page} / {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                <ChevronRight size={14} />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main Page
// ═══════════════════════════════════════════════════════════════════════════════
export default function WhatsAppPage() {
  const { activeMemberRole } = useProject();
  const [tab, setTab] = useState<Tab>('Templates');

  const isProjectAdmin = activeMemberRole === 'project_admin';

  const { data: configData, isLoading: configLoading } = useQuery({
    queryKey: ['whatsapp-config'],
    queryFn: () => whatsappApi.getConfig(),
  });
  const hasConfig = !!configData?.data?.data?.phoneNumberId;

  if (!isProjectAdmin && activeMemberRole !== 'admin') {
    return (
      <div className="text-center py-12 text-[var(--text-3)]">
        <p>You don't have access to this page.</p>
      </div>
    );
  }

  const tabIcons: Record<Tab, typeof Settings> = {
    Config: Settings,
    Templates: FileText,
    Blasts: Send,
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-[var(--text-1)]">WhatsApp</h2>

      {/* Demo mode hold banner */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-900 flex items-start gap-3">
        <span className="text-base leading-none mt-0.5">⏸️</span>
        <div>
          <p className="font-semibold">WhatsApp Outbound Sending Is On Hold (Demo Mode)</p>
          <p className="text-xs text-amber-800/90 mt-0.5">
            All outbound Meta WhatsApp Cloud API calls (notifications, blasts, and template syncs) are paused on the backend to prevent misusing client Meta Business accounts. Set <code className="px-1 py-0.5 rounded bg-amber-100 font-mono text-[11px]">WHATSAPP_SEND_ENABLED=true</code> when ready for production.
          </p>
        </div>
      </div>

      {/* Tab nav */}
      <div className="flex gap-1 border-b border-[var(--border-default)]">
        {TABS.map((t) => {
          // Only project_admin can see Config tab
          if (t === 'Config' && !isProjectAdmin) return null;
          const Icon = tabIcons[t];
          return (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                tab === t
                  ? 'border-[var(--brand-hex)] text-[var(--brand-hex)]'
                  : 'border-transparent text-[var(--text-3)] hover:text-[var(--text-1)]'
              }`}
            >
              <Icon size={14} />
              {t}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {tab === 'Config' && isProjectAdmin && <ConfigTab />}
      {tab !== 'Config' && !configLoading && !hasConfig ? (
        <Card>
          <CardContent>
            <div className="text-center py-12 text-[var(--text-3)]">
              <Settings size={40} className="mx-auto mb-3 opacity-40" />
              <p className="font-medium text-[var(--text-2)] mb-1">Configuration Required</p>
              <p className="text-sm">Please complete the WhatsApp configuration first before using this feature.</p>
              {isProjectAdmin && (
                <Button size="sm" className="mt-4" onClick={() => setTab('Config')}>Go to Config</Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {tab === 'Templates' && <TemplatesTab />}
          {tab === 'Blasts' && <BlastsTab />}
        </>
      )}
    </div>
  );
}
