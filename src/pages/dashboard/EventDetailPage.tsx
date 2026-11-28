import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, Calendar, MapPin, Users, Ticket, Plus, Pencil,
  Trash2, Check, X, CreditCard, Coins, Wallet, Camera, ClipboardList, Tag,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import {
  getEvent, saveTicketType, deleteTicketType, purchaseTicket,
  createPayPalOrder, capturePayPalOrder, uploadEventBanner, getTicketsByEvent,
} from '@/api/events';
import { walletApi } from '@/api/wallet';
import { vouchersApi, type ValidateVoucherResponse } from '@/api/vouchers';
import type { TicketTypeDetail, SaveTicketTypeRequest, PaymentMethod, PurchaseTicketRequest } from '@/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardContent } from '@/components/ui/Card';
import { getApiErrorMessage } from '@/lib/apiError';

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: 'short', month: 'long', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

const STATUS_STYLES: Record<string, string> = {
  draft:     'bg-yellow-100 text-yellow-800',
  published: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-700',
  ended:     'bg-gray-100 text-gray-600',
};

const PAYMENT_METHOD_ICONS: Record<string, React.ReactNode> = {
  free:    <Check size={14} />,
  wallet:  <Wallet size={14} />,
  points:  <Coins size={14} />,
  online:  <CreditCard size={14} />,
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  free: 'Free', wallet: 'Wallet', points: 'Points', online: 'Online Payment',
};

// ─── Ticket Type Form ─────────────────────────────────────────────────────────

type TTFormData = Omit<SaveTicketTypeRequest, 'id'>;

const EMPTY_TT_FORM: TTFormData = {
  name: '', description: '', price: 0, pointsPrice: 0,
  paymentMethods: ['free'], maxQuantity: 0, isActive: true, voucherEnabled: true, sortOrder: 0,
  allowedRankings: [], allowedWalletTypeId: undefined, currency: 'MYR',
};

const ALL_PAYMENT_METHODS: PaymentMethod[] = ['free', 'wallet', 'points', 'online'];

function TicketTypeFormModal({
  initial,
  onSave,
  onClose,
  isSaving,
  saveError,
}: {
  initial: TTFormData & { id?: string };
  onSave: (data: SaveTicketTypeRequest) => void;
  onClose: () => void;
  isSaving: boolean;
  saveError?: string;
}) {
  const { activeProject } = useProject();
  const [form, setForm] = useState<TTFormData & { id?: string }>(initial);

  // Load wallet types to allow admin to pick which wallet type can be used
  const { data: walletTypesRes } = useQuery({
    queryKey: ['walletTypes', activeProject?.id],
    queryFn: () => walletApi.listWalletTypes(activeProject!.id),
    enabled: !!activeProject,
  });
  const walletTypes: Array<{ id: string; name: string; currency: string }> = walletTypesRes?.data?.data ?? walletTypesRes?.data ?? [];

  function toggleMethod(m: string) {
    setForm((f) => {
      const next = f.paymentMethods.includes(m)
        ? f.paymentMethods.filter((x) => x !== m)
        : [...f.paymentMethods, m];
      // Clear wallet type restriction if wallet method is disabled
      return {
        ...f,
        paymentMethods: next,
        allowedWalletTypeId: next.includes('wallet') ? f.allowedWalletTypeId : undefined,
      };
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave(form);
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-lg font-semibold">{form.id ? 'Edit Ticket Type' : 'New Ticket Type'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="e.g. General Admission" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/30"
              placeholder="What's included?"
            />
          </div>

          {/* Payment methods */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Payment Methods *</label>
            <div className="flex flex-wrap gap-2">
              {ALL_PAYMENT_METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => toggleMethod(m)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm transition-all border ${
                    form.paymentMethods.includes(m)
                      ? 'bg-[#3b5bdb] text-white border-[#3b5bdb]'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-[#3b5bdb]'
                  }`}
                >
                  {PAYMENT_METHOD_ICONS[m]} {PAYMENT_METHOD_LABELS[m]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Monetary Price</label>
              <Input
                type="number" min="0" step="0.01"
                value={form.price === 0 ? '' : String(form.price)}
                onChange={(e) => setForm({ ...form, price: e.target.value === '' ? 0 : parseFloat(e.target.value) || 0 })}
                onFocus={(e) => e.currentTarget.select()}
                disabled={form.paymentMethods.includes('free') && form.paymentMethods.length === 1}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Points Price</label>
              <Input
                type="number" min="0"
                value={form.pointsPrice === 0 ? '' : String(form.pointsPrice)}
                onChange={(e) => setForm({ ...form, pointsPrice: e.target.value === '' ? 0 : parseInt(e.target.value, 10) || 0 })}
                onFocus={(e) => e.currentTarget.select()}
                disabled={!form.paymentMethods.includes('points')}
              />
            </div>
          </div>

          {/* Wallet type restriction — only shown when wallet payment is enabled */}
          {form.paymentMethods.includes('wallet') && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Accepted Wallet Type <span className="text-red-500">*</span>
              </label>
              <select
                value={form.allowedWalletTypeId ?? ''}
                onChange={(e) => setForm({ ...form, allowedWalletTypeId: e.target.value || undefined })}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/30"
                required
              >
                <option value="">Select wallet type…</option>
                {walletTypes.map((wt) => (
                  <option key={wt.id} value={wt.id}>{wt.name} ({wt.currency})</option>
                ))}
              </select>
              <p className="text-xs text-gray-400 mt-1">Members must pay using this specific wallet type.</p>
              {(() => {
                const ticketCurrency = form.currency || activeProject?.defaultCurrency || 'MYR';
                const selectedWt = form.allowedWalletTypeId ? walletTypes.find(w => w.id === form.allowedWalletTypeId) : null;
                if (selectedWt && selectedWt.currency && ticketCurrency && selectedWt.currency.toUpperCase() !== ticketCurrency.toUpperCase()) {
                  return (
                    <p className="text-xs text-amber-600 mt-1 flex items-center gap-1">
                      ⚠️ Wallet currency ({selectedWt.currency}) does not match ticket currency ({ticketCurrency}). Members will be blocked from paying.
                    </p>
                  );
                }
                return null;
              })()}
            </div>
          )}

          {/* Currency — shown when online payment is enabled or price > 0 */}
          {(form.paymentMethods.includes('online') || form.price > 0) && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
              <select
                value={form.currency || activeProject?.defaultCurrency || 'MYR'}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/30"
              >
                <option value="MYR">MYR — Malaysian Ringgit</option>
                <option value="USD">USD — US Dollar</option>
                <option value="SGD">SGD — Singapore Dollar</option>
                <option value="IDR">IDR — Indonesian Rupiah</option>
                <option value="THB">THB — Thai Baht</option>
                <option value="PHP">PHP — Philippine Peso</option>
                <option value="AUD">AUD — Australian Dollar</option>
                <option value="GBP">GBP — British Pound</option>
                <option value="EUR">EUR — Euro</option>
              </select>
              <p className="text-xs text-gray-400 mt-1">Used for online (PayPal) payments.</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Max Quantity (0 = unlimited)</label>
              <Input
                type="number" min="0"
                value={form.maxQuantity === 0 ? '' : String(form.maxQuantity)}
                onChange={(e) => setForm({ ...form, maxQuantity: e.target.value === '' ? 0 : parseInt(e.target.value, 10) || 0 })}
                onFocus={(e) => e.currentTarget.select()}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Sort Order</label>
              <Input
                type="number" min="0"
                value={form.sortOrder === 0 ? '' : String(form.sortOrder)}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value === '' ? 0 : parseInt(e.target.value, 10) || 0 })}
                onFocus={(e) => e.currentTarget.select()}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="w-4 h-4 rounded accent-[#3b5bdb]"
            />
            <span className="text-sm text-gray-700">Active (members can purchase)</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.voucherEnabled ?? true}
              onChange={(e) => setForm({ ...form, voucherEnabled: e.target.checked })}
              className="w-4 h-4 rounded accent-[#3b5bdb]"
            />
            <span className="text-sm text-gray-700">Accept Voucher</span>
            <span className="text-xs text-gray-400 ml-1">{form.voucherEnabled ?? true ? '— vouchers can be applied' : '— no vouchers allowed'}</span>
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={
              isSaving ||
              form.paymentMethods.length === 0 ||
              (form.paymentMethods.includes('wallet') && !form.allowedWalletTypeId)
            }>
              {isSaving ? 'Saving…' : 'Save Ticket Type'}
            </Button>
          </div>
          {saveError && (
            saveError.startsWith('SUBSCRIPTION_EXPIRED:') ? (
              <div className="flex items-start gap-2 mt-3 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                <span className="font-semibold">Subscription expired — </span>
                {saveError.replace('SUBSCRIPTION_EXPIRED: ', '')}{' '}
                <a href="/dashboard/settings?section=subscription" className="underline font-semibold ml-1">Renew now</a>
              </div>
            ) : (
              <p className="text-sm text-red-500 mt-3">{saveError}</p>
            )
          )}
        </form>
      </div>
    </div>
  );
}

// ─── Purchase Modal ────────────────────────────────────────────────────────────

function PurchaseModal({
  ticketType,
  eventId,
  onClose,
  onSuccess,
}: {
  ticketType: TicketTypeDetail;
  eventId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { activeProject } = useProject();
  const qc = useQueryClient();

  const methods = ticketType.paymentMethodList ?? [];
  const [method, setMethod] = useState<PaymentMethod>(methods[0] as PaymentMethod ?? 'free');
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState('');
  const [voucherCode, setVoucherCode] = useState('');
  const [voucher, setVoucher] = useState<ValidateVoucherResponse | null>(null);
  const [voucherError, setVoucherError] = useState('');
  const [applyingVoucher, setApplyingVoucher] = useState(false);

  // For wallet: auto-use the restricted wallet type; only query all types if no restriction
  const restrictedWalletTypeId = ticketType.allowedWalletTypeId;
  const { data: walletTypesRes } = useQuery({
    queryKey: ['walletTypes', activeProject?.id],
    queryFn: () => walletApi.listWalletTypes(activeProject!.id),
    enabled: method === 'wallet' && !!activeProject,
  });
  const walletTypes: Array<{ id: string; name: string; currency: string }> = walletTypesRes?.data?.data ?? walletTypesRes?.data ?? [];
  const [walletTypeId, setWalletTypeId] = useState(restrictedWalletTypeId ?? '');

  const purchaseMut = useMutation({
    mutationFn: purchaseTicket,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['myTickets'] });
      onSuccess();
    },
    onError: (err: unknown) => setError(getApiErrorMessage(err, 'Ticket purchase failed.')),
  });

  const paypalRedirectMut = useMutation({
    mutationFn: createPayPalOrder,
    onSuccess: (res) => { window.location.href = res.approveUrl; },
    onError: (e: unknown) => setError(getApiErrorMessage(e, 'Failed to initiate PayPal payment')),
  });

  const ticketCurrency = ticketType.currency || 'MYR';
  const basePrice = method === 'points'
    ? ticketType.pointsPrice * quantity
    : ticketType.price * quantity;
  const discountAmount = voucher && method !== 'points' && method !== 'free' ? voucher.discountAmount : 0;
  const finalPrice = basePrice - discountAmount;
  const totalPrice = method === 'points'
    ? `${basePrice} pts`
    : method === 'free'
    ? 'Free'
    : `${ticketCurrency} ${finalPrice.toFixed(2)}`;

  async function handleApplyVoucher() {
    if (!voucherCode.trim()) return;
    setVoucherError('');
    setVoucher(null);
    setApplyingVoucher(true);
    try {
      const res = await vouchersApi.validate({
        code: voucherCode.trim().toUpperCase(),
        orderAmount: ticketType.price * quantity,
        applicableTo: 'TICKET',
      });
      if (res.valid) {
        setVoucher(res);
      } else {
        setVoucherError(res.message);
      }
    } catch (e) {
      setVoucherError(getApiErrorMessage(e, 'Failed to validate voucher'));
    } finally {
      setApplyingVoucher(false);
    }
  }

  function handleConfirm() {
    setError('');
    const req: PurchaseTicketRequest = {
      eventId,
      ticketTypeId: ticketType.id,
      quantity,
      paymentMethod: method,
      walletTypeId: method === 'wallet' ? (walletTypeId || undefined) : undefined,
      voucherCode: voucher ? voucherCode.trim().toUpperCase() : undefined,
    };
    purchaseMut.mutate(req);
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-lg font-semibold">Purchase Ticket</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <p className="font-medium text-gray-900">{ticketType.name}</p>
            {ticketType.description && <p className="text-sm text-gray-500 mt-0.5">{ticketType.description}</p>}
          </div>

          {/* Quantity */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Quantity</label>
            <Input
              type="number" min="1" max="10"
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Math.min(10, parseInt(e.target.value) || 1)))}
            />
          </div>

          {/* Payment Method */}
          {methods.length > 1 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Pay with</label>
              <div className="flex flex-wrap gap-2">
                {methods.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => { setMethod(m as PaymentMethod); setError(''); }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border transition-all ${
                      method === m
                        ? 'bg-[#3b5bdb] text-white border-[#3b5bdb]'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-[#3b5bdb]'
                    }`}
                  >
                    {PAYMENT_METHOD_ICONS[m]} {PAYMENT_METHOD_LABELS[m]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Wallet type — auto-filled if restricted, selectable otherwise */}
          {method === 'wallet' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Wallet</label>
              {restrictedWalletTypeId ? (
                <p className="text-sm text-gray-600 bg-gray-50 rounded-xl px-3 py-2">
                  {walletTypes.find((w) => w.id === restrictedWalletTypeId)?.name ?? 'Project Wallet'}
                  <span className="ml-2 text-xs text-gray-400">(pre-configured by admin)</span>
                </p>
              ) : (
                <select
                  value={walletTypeId}
                  onChange={(e) => setWalletTypeId(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/30"
                >
                  <option value="">Select wallet…</option>
                  {walletTypes.map((wt) => (
                    <option key={wt.id} value={wt.id}>{wt.name}</option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Voucher code — only for non-free, non-points payments */}
          {ticketType.voucherEnabled && method !== 'free' && method !== 'points' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                <Tag size={13} className="text-indigo-500" /> Voucher Code
              </label>
              <div className="flex gap-2">
                <input
                  value={voucherCode}
                  onChange={(e) => {
                    setVoucherCode(e.target.value.replace(/\s/g, '').toUpperCase());
                    setVoucher(null);
                    setVoucherError('');
                  }}
                  placeholder="Enter voucher code"
                  className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/30"
                />
                <button
                  type="button"
                  onClick={handleApplyVoucher}
                  disabled={!voucherCode.trim() || applyingVoucher}
                  className="px-3 py-2 rounded-xl text-sm font-medium bg-indigo-500 text-white hover:bg-indigo-600 disabled:opacity-50 transition-colors"
                >
                  {applyingVoucher ? '…' : 'Apply'}
                </button>
              </div>
              {voucherError && <p className="text-xs text-red-500 mt-1">{voucherError}</p>}
              {voucher && (
                <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                  <Check size={12} /> Voucher applied — you save {ticketCurrency} {voucher.discountAmount.toFixed(2)}
                </p>
              )}
            </div>
          )}

          {/* Total */}
          <div className="bg-gray-50 rounded-xl p-3 space-y-1">
            {voucher && discountAmount > 0 && (
              <div className="flex items-center justify-between text-sm text-gray-500">
                <span>Subtotal</span>
                <span>{ticketCurrency} {basePrice.toFixed(2)}</span>
              </div>
            )}
            {voucher && discountAmount > 0 && (
              <div className="flex items-center justify-between text-sm text-green-600">
                <span>Voucher discount</span>
                <span>− {ticketCurrency} {discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Total</span>
              <span className="font-semibold text-gray-900">{totalPrice}</span>
            </div>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          {method === 'online' ? (
            <div className="space-y-2">
              <p className="text-xs text-gray-500 text-center">You'll be redirected to PayPal to complete payment securely.</p>
              <button
                disabled={paypalRedirectMut.isPending}
                onClick={() => {
                  const origin = window.location.origin;
                  const base = `${origin}/dashboard/events/${eventId}`;
                  const vc = voucher ? voucherCode.trim().toUpperCase() : undefined;
                  if (vc) localStorage.setItem('pp_ticket_voucher', vc);
                  else localStorage.removeItem('pp_ticket_voucher');
                  paypalRedirectMut.mutate({
                    eventId,
                    ticketTypeId: ticketType.id,
                    quantity,
                    returnUrl: `${base}?pp_return=1&ttId=${encodeURIComponent(ticketType.id)}&qty=${quantity}`,
                    cancelUrl: `${base}?pp_cancel=1`,
                    voucherCode: vc,
                  });
                }}
                className="w-full bg-[#003087] hover:bg-[#002070] disabled:opacity-60 text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {paypalRedirectMut.isPending ? 'Redirecting…' : (
                  <>
                    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M7.076 21.337H2.47a.641.641 0 0 1-.633-.74L4.944.901C5.026.382 5.474 0 5.998 0h7.46c2.57 0 4.578.543 5.69 1.81 1.01 1.15 1.304 2.42 1.012 4.287-.023.143-.047.288-.077.437-.983 5.05-4.349 6.797-8.647 6.797h-2.19c-.524 0-.968.382-1.05.9l-1.12 7.106zm14.146-14.42a3.35 3.35 0 0 0-.607-.541c-.013.076-.026.175-.041.254-.93 4.778-4.005 7.201-9.138 7.201h-2.19a.563.563 0 0 0-.556.479l-1.187 7.527h-.506l-.24 1.516a.56.56 0 0 0 .554.647h3.882c.46 0 .85-.334.922-.788.06-.26.76-4.852.816-5.09a.932.932 0 0 1 .923-.788h.58c3.76 0 6.705-1.528 7.565-5.946.36-1.847.174-3.388-.777-4.471z"/></svg>
                    Pay with PayPal
                  </>
                )}
              </button>
              <Button variant="outline" className="w-full" onClick={onClose}>Cancel</Button>
            </div>
          ) : (
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
              <Button
                className="flex-1"
                onClick={handleConfirm}
                disabled={purchaseMut.isPending || (method === 'wallet' && !walletTypeId)}
              >
                {purchaseMut.isPending ? 'Processing…' : 'Confirm Purchase'}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { activeMemberRole, activeProject } = useProject();
  const qc = useQueryClient();

  const canWrite = activeMemberRole === 'project_admin' || activeMemberRole === 'admin';

  const { data: event, isLoading } = useQuery({
    queryKey: ['event', id],
    queryFn: () => getEvent(id!),
    enabled: !!id,
  });

  const [activeTab, setActiveTab] = useState<'overview' | 'attendees'>('overview');
  const [showTTForm, setShowTTForm] = useState(false);
  const [ttSaveError, setTtSaveError] = useState('');
  const [editingTT, setEditingTT] = useState<(TTFormData & { id?: string }) | null>(null);
  const [purchasingTT, setPurchasingTT] = useState<TicketTypeDetail | null>(null);
  const [purchaseSuccess, setPurchaseSuccess] = useState(false);

  // PayPal redirect-flow return handling
  const [paypalState, setPaypalState] = useState<'idle' | 'capturing' | 'success' | 'error'>('idle');
  const [paypalError, setPaypalError] = useState('');
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const ppReturn = sp.get('pp_return');
    const ppToken  = sp.get('token');
    const ppTtId   = sp.get('ttId');
    const ppQty    = sp.get('qty');
    if (ppReturn && ppToken && ppTtId && ppQty && id) {
      setPaypalState('capturing');
      window.history.replaceState({}, '', window.location.pathname);
      const savedVoucher = localStorage.getItem('pp_ticket_voucher') || undefined;
      localStorage.removeItem('pp_ticket_voucher');
      capturePayPalOrder({
        paypalOrderId: ppToken,
        eventId: id,
        ticketTypeId: ppTtId,
        quantity: parseInt(ppQty, 10),
        paymentMethod: 'online',
        voucherCode: savedVoucher,
      })
        .then(() => {
          setPaypalState('success');
          qc.invalidateQueries({ queryKey: ['myTickets'] });
          qc.invalidateQueries({ queryKey: ['myOrders'] });
        })
        .catch((e: unknown) => {
          setPaypalState('error');
          setPaypalError(getApiErrorMessage(e, 'Payment capture failed'));
        });
    } else if (sp.get('pp_cancel')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Attendees tab state
  const [attendeePage, setAttendeePage] = useState(1);
  const { data: ticketsData, isLoading: ticketsLoading } = useQuery({
    queryKey: ['eventTickets', id, attendeePage],
    queryFn: () => getTicketsByEvent(id!, { page: attendeePage, size: 50 }),
    enabled: !!id && activeTab === 'attendees' && canWrite,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['event', id] });

  const uploadBannerMut = useMutation({
    mutationFn: (file: File) => uploadEventBanner(id!, file),
    onSuccess: invalidate,
  });

  const saveTTMut = useMutation({
    mutationFn: (payload: SaveTicketTypeRequest) => saveTicketType(id!, payload),
    onSuccess: () => { invalidate(); setShowTTForm(false); setEditingTT(null); setTtSaveError(''); },
    onError: (err: unknown) => setTtSaveError(getApiErrorMessage(err, 'Failed to save ticket type.')),
  });

  const deleteTTMut = useMutation({
    mutationFn: deleteTicketType,
    onSuccess: invalidate,
  });

  if (isLoading) {
    return <div className="p-8 text-center text-gray-400">Loading event…</div>;
  }

  if (!event) {
    return <div className="p-8 text-center text-gray-400">Event not found.</div>;
  }

  const TICKET_STATUS_STYLES: Record<string, string> = {
    valid:     'bg-green-100 text-green-700',
    used:      'bg-blue-100 text-blue-700',
    cancelled: 'bg-red-100 text-red-600',
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Back */}
      <button
        onClick={() => navigate('/dashboard/events')}
        className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800 transition-colors"
      >
        <ArrowLeft size={16} /> Back to Events
      </button>

      {/* Banner */}
      <div className="relative group">
        {event.bannerUrl ? (
          <img
            src={event.bannerUrl}
            alt={event.title}
            className="w-full h-48 object-cover rounded-2xl"
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
        ) : canWrite ? (
          <div className="w-full h-48 rounded-2xl bg-gray-100 flex flex-col items-center justify-center gap-2 text-gray-400 border-2 border-dashed border-gray-200">
            <Camera size={32} />
            <span className="text-sm">No banner — click to upload</span>
          </div>
        ) : null}
        {canWrite && (
          <label className={`absolute inset-0 flex items-center justify-center rounded-2xl cursor-pointer transition-all ${event.bannerUrl ? 'opacity-0 group-hover:opacity-100 bg-black/40' : 'opacity-100'}`}>
            <div className="flex items-center gap-2 bg-white/90 text-gray-800 text-sm font-medium px-4 py-2 rounded-full shadow">
              <Camera size={15} />
              {uploadBannerMut.isPending ? 'Uploading…' : event.bannerUrl ? 'Change Banner' : 'Upload Banner'}
            </div>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadBannerMut.mutate(f); e.target.value = ''; }}
            />
          </label>
        )}
      </div>

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">{event.title}</h1>
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[event.status] ?? 'bg-gray-100 text-gray-500'}`}>
              {event.status}
            </span>
          </div>
          {event.description && <p className="text-gray-600 text-sm max-w-xl">{event.description}</p>}
          <div className="flex flex-wrap gap-4 text-sm text-gray-500 mt-2">
            {event.location && (
              <div className="flex items-center gap-1.5"><MapPin size={14} />{event.location}</div>
            )}
            <div className="flex items-center gap-1.5"><Calendar size={14} />{formatDate(event.startAt)} → {formatDate(event.endAt)}</div>
            {event.maxCapacity > 0 && (
              <div className="flex items-center gap-1.5"><Users size={14} />{event.totalSoldCount} / {event.maxCapacity} capacity</div>
            )}
          </div>
        </div>
      </div>

      {/* Capacity bar */}
      {event.maxCapacity > 0 && (
        <div className="bg-gray-100 rounded-full h-2 w-full">
          <div
            className="bg-[#3b5bdb] h-2 rounded-full transition-all"
            style={{ width: `${Math.min(100, (event.totalSoldCount / event.maxCapacity) * 100)}%` }}
          />
        </div>
      )}

      {/* PayPal return banners — shown above tabs so always visible */}
      {paypalState === 'capturing' && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center gap-3">
          <div className="w-4 h-4 rounded-full border-2 border-blue-400 border-t-transparent animate-spin shrink-0" />
          <p className="text-sm text-blue-700">Completing your PayPal payment…</p>
        </div>
      )}
      {paypalState === 'success' && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-3">
          <Check size={18} className="text-green-600 shrink-0" />
          <div>
            <p className="font-medium text-green-800">Payment successful! Your ticket has been issued.</p>
            <p className="text-sm text-green-600">
              View it in{' '}
              <button onClick={() => navigate('/dashboard/my-tickets')} className="underline">My Tickets</button>.
            </p>
          </div>
          <button onClick={() => setPaypalState('idle')} className="ml-auto text-green-500 hover:text-green-700"><X size={16} /></button>
        </div>
      )}
      {paypalState === 'error' && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
          <X size={18} className="text-red-600 shrink-0" />
          <p className="text-sm text-red-700">{paypalError}</p>
          <button onClick={() => setPaypalState('idle')} className="ml-auto text-red-400 hover:text-red-600"><X size={16} /></button>
        </div>
      )}

      {/* Tabs — Attendees tab visible to admins only */}
      {canWrite && (
        <div className="flex gap-1 border-b border-gray-100">
          {[
            { key: 'overview', label: 'Overview', icon: <Ticket size={15} /> },
            { key: 'attendees', label: 'Attendees', icon: <ClipboardList size={15} /> },
          ].map(({ key, label, icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key as 'overview' | 'attendees')}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-all -mb-px ${
                activeTab === key
                  ? 'border-[#3b5bdb] text-[#3b5bdb]'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              {icon} {label}
            </button>
          ))}
        </div>
      )}

      {/* ── Overview Tab ────────────────────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <>
          {/* Purchase success banner */}
          {purchaseSuccess && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-3">
              <Check size={18} className="text-green-600" />
              <div>
                <p className="font-medium text-green-800">Ticket purchased!</p>
                <p className="text-sm text-green-600">
                  Check your tickets in{' '}
                  <button onClick={() => navigate('/dashboard/my-tickets')} className="underline">My Tickets</button>.
                </p>
              </div>
              <button onClick={() => setPurchaseSuccess(false)} className="ml-auto text-green-500 hover:text-green-700"><X size={16} /></button>
            </div>
          )}

          {/* Ticket Types */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-gray-900">Tickets</h2>
              {canWrite && event.status !== 'cancelled' && event.status !== 'ended' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { setEditingTT({ ...EMPTY_TT_FORM, currency: activeProject?.defaultCurrency ?? 'MYR' }); setShowTTForm(true); }}
                  className="flex items-center gap-1.5"
                >
                  <Plus size={14} /> Add Ticket Type
                </Button>
              )}
            </div>

            {event.ticketTypes?.length === 0 ? (
              <div className="text-center py-10 text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
                <Ticket size={32} className="mx-auto mb-2 opacity-40" />
                <p>No ticket types yet</p>
              </div>
            ) : (
              <div className="grid gap-3">
                {event.ticketTypes?.map((tt) => (
                  <TicketTypeCard
                    key={tt.id}
                    tt={tt}
                    canWrite={canWrite}
                    canPurchase={event.status === 'published' && tt.isActive && !event.isAtCapacity}
                    onEdit={() => {
                      setEditingTT({
                        id: tt.id,
                        name: tt.name,
                        description: tt.description,
                        price: tt.price,
                        pointsPrice: tt.pointsPrice,
                        paymentMethods: tt.paymentMethodList ?? [],
                        maxQuantity: tt.maxQuantity,
                        isActive: tt.isActive,
                        voucherEnabled: tt.voucherEnabled ?? true,
                        sortOrder: tt.sortOrder,
                        allowedRankings: tt.allowedRankings?.map((r) => r.memberRankingId) ?? [],
                        allowedWalletTypeId: tt.allowedWalletTypeId,
                        currency: tt.currency ?? 'MYR',
                      });
                      setShowTTForm(true);
                    }}
                    onDelete={() => {
                      if (confirm('Delete this ticket type?')) deleteTTMut.mutate(tt.id);
                    }}
                    onPurchase={() => setPurchasingTT(tt)}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* ── Attendees Tab ────────────────────────────────────────────────────── */}
      {activeTab === 'attendees' && canWrite && (
        <div className="space-y-4">
          {ticketsLoading ? (
            <div className="text-center py-10 text-gray-400">Loading attendees…</div>
          ) : ticketsData ? (
            <>
              {/* Summary stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Total Issued', value: ticketsData.total, color: 'text-gray-700' },
                  { label: 'Checked In', value: ticketsData.checkedIn, color: 'text-blue-600' },
                  { label: 'Valid', value: ticketsData.valid, color: 'text-green-600' },
                  { label: 'Cancelled', value: ticketsData.cancelled, color: 'text-red-500' },
                ].map(({ label, value, color }) => (
                  <div key={label} className="bg-white rounded-xl border border-gray-100 p-4 text-center">
                    <p className={`text-2xl font-bold ${color}`}>{value}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{label}</p>
                  </div>
                ))}
              </div>

              {/* Ticket table */}
              {ticketsData.data.length === 0 ? (
                <div className="text-center py-10 text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
                  <ClipboardList size={32} className="mx-auto mb-2 opacity-40" />
                  <p>No tickets issued yet</p>
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-100 bg-gray-50">
                          <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Ticket No.</th>
                          <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Type</th>
                          <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Status</th>
                          <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Checked-in At</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {ticketsData.data.map((ticket) => (
                          <tr key={ticket.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-4 py-3 font-mono text-xs text-gray-700">{ticket.ticketNo}</td>
                            <td className="px-4 py-3 text-gray-700">{ticket.ticketType?.name ?? '—'}</td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${TICKET_STATUS_STYLES[ticket.status] ?? 'bg-gray-100 text-gray-600'}`}>
                                {ticket.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-gray-500 text-xs">
                              {ticket.checkedInAt
                                ? new Date(ticket.checkedInAt).toLocaleString()
                                : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  {ticketsData.total > 50 && (
                    <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between text-sm text-gray-500">
                      <span>Page {attendeePage} · {ticketsData.total} total</span>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" disabled={attendeePage <= 1} onClick={() => setAttendeePage((p) => p - 1)}>Prev</Button>
                        <Button size="sm" variant="outline" disabled={attendeePage * 50 >= ticketsData.total} onClick={() => setAttendeePage((p) => p + 1)}>Next</Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : null}
        </div>
      )}

      {/* Ticket type form modal */}
      {showTTForm && editingTT && (
        <TicketTypeFormModal
          initial={editingTT}
          onSave={(data) => saveTTMut.mutate(data)}
          onClose={() => { setShowTTForm(false); setEditingTT(null); setTtSaveError(''); }}
          isSaving={saveTTMut.isPending}
          saveError={ttSaveError}
        />
      )}

      {/* Purchase modal */}
      {purchasingTT && (
        <PurchaseModal
          ticketType={purchasingTT}
          eventId={event.id}
          onClose={() => setPurchasingTT(null)}
          onSuccess={() => { setPurchasingTT(null); setPurchaseSuccess(true); }}
        />
      )}
    </div>
  );
}

// ─── TicketTypeCard ───────────────────────────────────────────────────────────

function TicketTypeCard({
  tt, canWrite, canPurchase, onEdit, onDelete, onPurchase,
}: {
  tt: TicketTypeDetail;
  canWrite: boolean;
  canPurchase: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onPurchase: () => void;
}) {
  const methods = tt.paymentMethodList ?? [];
  const available = tt.maxQuantity === 0 ? null : tt.maxQuantity - tt.soldCount;

  return (
    <Card className={`transition-all ${!tt.isActive ? 'opacity-50' : ''}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-medium text-gray-900">{tt.name}</h3>
              {!tt.isActive && (
                <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">Inactive</span>
              )}
            </div>
            {tt.description && <p className="text-sm text-gray-500 mt-0.5">{tt.description}</p>}

            <div className="flex flex-wrap gap-2 mt-2">
              {/* Payment methods */}
              {methods.map((m) => (
                <span
                  key={m}
                  className="flex items-center gap-1 text-xs bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-full text-gray-600"
                >
                  {PAYMENT_METHOD_ICONS[m]}
                  {m === 'free' ? 'Free' : m === 'points' ? `${tt.pointsPrice} pts` : m === 'wallet' ? `${tt.price.toFixed(2)}` : 'Online'}
                </span>
              ))}

              {/* Availability */}
              {available !== null && (
                <span className={`text-xs px-2 py-0.5 rounded-full ${available === 0 ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700'}`}>
                  {available === 0 ? 'Sold out' : `${available} left`}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canPurchase && available !== 0 && (
              <Button size="sm" onClick={onPurchase} className="flex items-center gap-1">
                <Ticket size={13} /> Get Ticket
              </Button>
            )}
            {canWrite && (
              <>
                <button onClick={onEdit} className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100 transition-colors">
                  <Pencil size={14} />
                </button>
                <button onClick={onDelete} className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors">
                  <Trash2 size={14} />
                </button>
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
