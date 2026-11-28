import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Trophy, Plus, Trash2, Edit3, Play, X, Search,
  Loader2, AlertCircle, History, Settings2, Sparkles, CheckCircle2,
  Gift, Layers, Ticket, Eye, ExternalLink,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { spinApi, type SpinPrize, type SaveSpinPrizeRequest, type SpinConfig, type TopUpTier, type ClaimItemRecord } from '@/api/spin';
import { creditApi, type CustomerLookupResponse } from '@/api/credit';
import RedeemItemModal from '@/components/spin/RedeemItemModal';
import { useBackdropClose } from '@/hooks/useBackdropClose';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const safeFixed = (v: number | undefined | null, d = 2) =>
  typeof v === 'number' && isFinite(v) ? v.toFixed(d) : '0.00';

const normalizeType = (t: string) => {
  if (!t) return 'credits_pct';
  const lc = t.toUpperCase();
  if (lc === 'CREDIT_PCT' || lc === 'CREDITS_PCT' || lc === 'PERCENTAGE') return 'credits_pct';
  if (lc === 'CREDIT' || lc === 'CREDITS') return 'credits';
  if (lc === 'VOUCHER') return 'voucher';
  if (lc === 'PHYSICAL' || lc === 'MERCHANDISE') return 'merchandise';
  if (lc === 'NONE' || lc === 'NO_PRIZE') return 'no_prize';
  return t.toLowerCase();
};

// ─── Prize Form Modal ─────────────────────────────────────────────────────────
function PrizeFormModal({ prize, tiers, defaultTierId, isManualOnly, onClose, onSaved }: {
  prize: SpinPrize | null;
  tiers: TopUpTier[];
  defaultTierId?: string;
  isManualOnly?: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isManualOnlyMode = prize?.isManualOnly ?? isManualOnly ?? false;
  const backdropCloseProps = useBackdropClose(onClose);

  const initPrizeValue = typeof prize?.prizeValue === 'number' ? prize.prizeValue
    : typeof prize?.creditAmount === 'number' ? prize.creditAmount : (isManualOnlyMode ? 0 : 10);

  const [form, setForm] = useState<SaveSpinPrizeRequest>({
    name: prize?.name ?? prize?.label ?? '',
    prizeType: prize ? normalizeType(prize.prizeType) : (isManualOnlyMode ? 'merchandise' : 'credits_pct'),
    prizeValue: initPrizeValue,
    creditAmount: initPrizeValue,
    probability: isManualOnlyMode ? 0 : (typeof prize?.probability === 'number' ? prize.probability
      : typeof prize?.weight === 'number' ? prize.weight : 100),
    wheelSlices: isManualOnlyMode ? 1 : (prize?.wheelSlices ?? 1),
    color: prize?.color ?? (isManualOnlyMode ? '#8b5cf6' : '#10b981'),
    sortOrder: prize?.sortOrder ?? 0,
    isActive: prize?.isActive !== false,
    topUpTierId: isManualOnlyMode ? undefined : (prize?.topUpTierId ?? defaultTierId ?? undefined),
    isManualOnly: isManualOnlyMode,
    ...(prize?.id ? { id: prize.id } : {}),
  });
  const [error, setError] = useState('');

  const saveMutation = useMutation({
    mutationFn: () => spinApi.savePrize({
      ...form,
      label: form.name,
      isManualOnly: isManualOnlyMode,
      topUpTierId: isManualOnlyMode ? undefined : form.topUpTierId,
      weight: isManualOnlyMode ? 0 : form.probability,
      probability: isManualOnlyMode ? 0 : form.probability,
      wheelSlices: isManualOnlyMode ? 1 : (form.wheelSlices ?? 1),
    }),
    onSuccess: () => { onSaved(); onClose(); },
    onError: (err: any) => setError(
      err?.response?.data?.error ?? err?.response?.data?.detail ?? err?.response?.data?.message ?? 'Failed to save prize.'
    ),
  });

  const PRIZE_TYPES = isManualOnlyMode
    ? [
        { value: 'merchandise', label: '🎁 Merchandise / Gift / Food Item' },
        { value: 'voucher', label: '🎟️ Service / Dining Voucher' },
      ]
    : [
        { value: 'credits_pct', label: '📊 Percentage of Top-Up (%)' },
        { value: 'credits', label: '💰 Fixed Cash Credit (RM)' },
        { value: 'voucher', label: '🎟️ Voucher' },
        { value: 'merchandise', label: '🎁 Merchandise / Gift / Food' },
        { value: 'no_prize', label: '😔 No Prize (Try Again)' },
      ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" {...backdropCloseProps}>
      <div className="w-full max-w-md bg-[var(--bg-surface)] rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)] sticky top-0 bg-[var(--bg-surface)] z-10">
          <h3 className="font-bold text-[var(--text-1)]">
            {isManualOnlyMode ? (prize ? 'Edit Manual Voucher' : 'Add Manual Voucher') : (prize ? 'Edit Prize' : 'Add Prize')}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--hover-bg)] cursor-pointer"><X size={16} /></button>
        </div>
        <div className="p-5 space-y-4">
          {isManualOnlyMode && (
            <div className="p-3 bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 rounded-xl text-xs text-purple-800 dark:text-purple-300">
              🎟️ <strong>Manual Voucher Setup</strong>: This voucher is exclusively for manual assignment to members in the Vouchers module. It will <strong>never</strong> appear on the lucky draw wheel.
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
              {isManualOnlyMode ? 'Voucher / Item Name' : 'Prize Name'}
            </label>
            <input
              value={form.name ?? ''}
              onChange={e => setForm(f => ({...f, name: e.target.value}))}
              placeholder={isManualOnlyMode ? "e.g. Free Steamed Fish, RM20 Dining Voucher, Welcome Cocktail" : "e.g. Crab, 10% Cash, RM50 Cash, Cake"}
              className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
            />
          </div>

          {!isManualOnlyMode && (
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Belongs to Package / Prize Pool</label>
              <select
                value={form.topUpTierId ?? ''}
                onChange={e => setForm(f => ({...f, topUpTierId: e.target.value ? e.target.value : undefined}))}
                className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)] font-medium"
              >
                <option value="">⚠️ Unassigned (Not in any package)</option>
                {tiers.map(t => (
                  <option key={t.id} value={t.id}>
                    📦 {t.label} (RM {t.minTopUp})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[var(--text-4)] mt-1">Select which package top-up unlocks this prize pool.</p>
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
              {isManualOnlyMode ? 'Voucher Category' : 'Prize Type'}
            </label>
            <select
              value={form.prizeType}
              onChange={e => setForm(f => ({...f, prizeType: e.target.value as any}))}
              className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
            >
              {PRIZE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            {form.prizeType === 'merchandise' && (
              <p className="text-[11px] text-emerald-600 font-semibold mt-1">
                🎁 Item / Food Prize: Customer receives a voucher code (CLM-XXXXXX) for counter redemption. No wallet cash credited.
              </p>
            )}
            {form.prizeType === 'voucher' && (
              <p className="text-[11px] text-purple-600 font-medium mt-1">
                🎟️ Voucher: Issues a claim voucher code for counter redemption.
              </p>
            )}
            {form.prizeType === 'credits_pct' && (
              <p className="text-[11px] text-blue-600 font-medium mt-1">
                📊 Percentage Bonus: Cash reward auto-credited to wallet based on top-up package price (e.g. 10% on RM1000 = +RM100 cash).
              </p>
            )}
            {form.prizeType === 'credits' && (
              <p className="text-[11px] text-amber-600 font-medium mt-1">
                💰 Fixed Cash: Fixed RM amount auto-credited directly to member's wallet.
              </p>
            )}
          </div>

          {isManualOnlyMode ? (
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
                Voucher / Item Value (RM)
              </label>
              <input
                type="number"
                min={0}
                step={0.01}
                value={form.prizeValue ?? 0}
                onChange={e => {
                  const v = parseFloat(e.target.value) || 0;
                  setForm(f => ({...f, prizeValue: v, creditAmount: v}));
                }}
                placeholder="0.00"
                className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
              />
              <p className="text-[11px] text-[var(--text-4)] mt-1">Estimated reference value (e.g. RM 50.00). Leave 0 if complimentary item.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
                  {form.prizeType === 'credits_pct' ? 'Percentage (%)' : 'Prize Value (RM)'}
                </label>
                <input
                  type="number"
                  min={0}
                  step={form.prizeType === 'credits_pct' ? 1 : 0.01}
                  value={form.prizeValue ?? 0}
                  onChange={e => {
                    const v = parseFloat(e.target.value) || 0;
                    setForm(f => ({...f, prizeValue: v, creditAmount: v}));
                  }}
                  placeholder={form.prizeType === 'credits_pct' ? 'e.g. 10' : '0.00'}
                  className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
                />
                {form.prizeType === 'credits_pct' ? (
                  (form.prizeValue ?? 0) <= 0 ? (
                    <p className="text-[11px] text-amber-700 font-bold mt-1 bg-amber-50 p-1.5 rounded-lg border border-amber-200">
                      ⚠️ 0% entered. If this is a Food or Gift item, change Prize Type to "🎁 Merchandise / Gift / Food" above!
                    </p>
                  ) : (
                    <p className="text-[11px] text-[var(--text-4)] mt-1">% of package price</p>
                  )
                ) : form.prizeType === 'merchandise' ? (
                  <p className="text-[11px] text-emerald-600 font-medium mt-1">Set 0 (or item value for reference)</p>
                ) : (
                  <p className="text-[11px] text-[var(--text-4)] mt-1">Cash amount (RM)</p>
                )}
              </div>
              <div>
                <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
                  Probability (Weight)
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={form.probability ?? 100}
                  onChange={e => setForm(f => ({...f, probability: parseInt(e.target.value) || 0}))}
                  placeholder="100 = Normal, 0 = Off"
                  className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
                />
                <p className="text-[11px] text-[var(--text-4)] mt-1">Winning chance (0 = disabled)</p>
              </div>
            </div>
          )}

          {!isManualOnlyMode && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide">
                  🎯 Wheel Slices (Show Multiple Times)
                </label>
                <span className="text-[11px] font-bold text-amber-700 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-300/40">
                  Default: 1
                </span>
              </div>
              <input
                type="number"
                min={1}
                max={20}
                value={form.wheelSlices ?? 1}
                onChange={e => setForm(f => ({...f, wheelSlices: Math.max(1, parseInt(e.target.value) || 1)}))}
                placeholder="1"
                className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)] font-bold text-amber-800"
              />
              <p className="text-[11px] text-[var(--text-4)] mt-1">
                Example: enter <strong>3</strong> to show 3 slices on the wheel (e.g. RM10 × 3). The wheel automatically scatters them so identical items are not side-by-side.
              </p>
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Colour</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={form.color ?? (isManualOnlyMode ? '#8b5cf6' : '#10b981')}
                onChange={e => setForm(f => ({...f, color: e.target.value}))}
                className="w-10 h-10 rounded-lg border border-[var(--border-default)] cursor-pointer"
              />
              <span className="text-sm text-[var(--text-3)] font-mono">{form.color}</span>
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-bold text-[var(--text-2)] uppercase tracking-wide block">Status</label>
                <p className="text-[11px] text-[var(--text-4)]">
                  {isManualOnlyMode ? 'Inactive vouchers won\'t be available when assigning' : 'Inactive prizes won\'t display on the wheel for spin'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, isActive: !f.isActive }))}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  form.isActive !== false ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    form.isActive !== false ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
              <AlertCircle size={14} />{error}
            </div>
          )}

          <button
            onClick={() => saveMutation.mutate()}
            disabled={!form.name || saveMutation.isPending}
            className="w-full py-3 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm hover:bg-[var(--brand-dark-hex)] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {saveMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
            {isManualOnlyMode ? 'Save Manual Voucher' : 'Save Prize'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── TopUpTier Form Modal ─────────────────────────────────────────────────────
function TierFormModal({ tier, onClose, onSaved }: {
  tier: TopUpTier | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<TopUpTier>(tier ?? {
    label: '',
    minTopUp: 100,
    earnsSpin: true,
    cashBonus: 0,
    isActive: true,
    sortOrder: 0,
  });
  const [error, setError] = useState('');
  const backdropCloseProps = useBackdropClose(onClose);

  const saveMutation = useMutation({
    mutationFn: () => spinApi.saveTopUpTier(form),
    onSuccess: () => { onSaved(); onClose(); },
    onError: (err: any) => setError(
      err?.response?.data?.error ?? err?.response?.data?.detail ?? 'Failed to save tier.'
    ),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" {...backdropCloseProps}>
      <div className="w-full max-w-md bg-[var(--bg-surface)] rounded-2xl shadow-xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <h3 className="font-bold text-[var(--text-1)]">{tier ? 'Edit Top-Up Tier' : 'Add Top-Up Tier'}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--hover-bg)] cursor-pointer"><X size={16} /></button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Tier Label</label>
            <input
              value={form.label}
              onChange={e => setForm(f => ({...f, label: e.target.value}))}
              placeholder="e.g. RM100 Bronze"
              className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Min Top-Up (RM)</label>
              <input
                type="number"
                min={1}
                value={form.minTopUp}
                onChange={e => setForm(f => ({...f, minTopUp: parseFloat(e.target.value) || 0}))}
                className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Cash Bonus (RM)</label>
              <input
                type="number"
                min={0}
                step={0.01}
                value={form.cashBonus}
                onChange={e => setForm(f => ({...f, cashBonus: parseFloat(e.target.value) || 0}))}
                className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 cursor-pointer">
            <div
              onClick={() => setForm(f => ({...f, earnsSpin: !f.earnsSpin}))}
              className={`w-11 h-6 rounded-full transition-colors ${form.earnsSpin ? 'bg-[var(--brand-hex)]' : 'bg-[var(--border-default)]'}`}
            >
              <div className={`w-5 h-5 rounded-full bg-white shadow transition-transform m-0.5 ${form.earnsSpin ? 'translate-x-5' : 'translate-x-0'}`} />
            </div>
            <span className="text-sm font-medium text-[var(--text-2)]">Earns Lucky Draw Spin</span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <div
              onClick={() => setForm(f => ({...f, isActive: !f.isActive}))}
              className={`w-11 h-6 rounded-full transition-colors ${form.isActive ? 'bg-[var(--brand-hex)]' : 'bg-[var(--border-default)]'}`}
            >
              <div className={`w-5 h-5 rounded-full bg-white shadow transition-transform m-0.5 ${form.isActive ? 'translate-x-5' : 'translate-x-0'}`} />
            </div>
            <span className="text-sm font-medium text-[var(--text-2)]">Active</span>
          </label>
          {error && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
              <AlertCircle size={14} />{error}
            </div>
          )}
          <button
            onClick={() => saveMutation.mutate()}
            disabled={!form.label || saveMutation.isPending}
            className="w-full py-3 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm hover:bg-[var(--brand-dark-hex)] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {saveMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
            Save Tier
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Execute Spin Modal (Admin / Cashier Recovery) ───────────────────────────────────────────
function ExecuteSpinModal({ onClose, onSuccess }: {
  onClose: () => void;
  onSuccess: (result: any) => void;
}) {
  const [phone, setPhone] = useState('');
  const [customer, setCustomer] = useState<CustomerLookupResponse | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [error, setError] = useState('');
  const backdropCloseProps = useBackdropClose(onClose);

  const handleLookup = async () => {
    if (!phone.trim()) return;
    setLookupLoading(true);
    setError('');
    try {
      const res = await creditApi.lookupCustomer(phone.trim());
      const data = (res.data as any)?.data ?? res.data;
      setCustomer(data);
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? err?.response?.data?.message ?? 'Customer not found.');
      setCustomer(null);
    } finally {
      setLookupLoading(false);
    }
  };

  const spinMutation = useMutation({
    mutationFn: (tierId?: string | void) => spinApi.executeSpin({
      memberPhone: (customer?.phone ?? phone).trim(),
      topUpTierId: tierId ? tierId : undefined,
    }),
    onSuccess: (res) => {
      const data = (res.data as any)?.data ?? res.data;
      onSuccess(data);
    },
    onError: (err: any) => setError(err?.response?.data?.error ?? err?.response?.data?.detail ?? 'Spin failed. Please try again.'),
  });

  const ticketPools = customer?.ticketPools && customer.ticketPools.length > 0
    ? customer.ticketPools
    : (customer?.pendingSpins ?? 0) > 0
      ? [{ packageName: 'Standard Draw', packagePrice: 0, totalTickets: customer?.pendingSpins ?? 0 }]
      : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" {...backdropCloseProps}>
      <div className="w-full max-w-md bg-[var(--bg-surface)] rounded-2xl shadow-xl overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div>
            <h3 className="font-bold text-[var(--text-1)] flex items-center gap-2">
              <Sparkles size={16} className="text-amber-500" /> Admin Spin Recovery (P&C)
            </h3>
            <p className="text-xs text-[var(--text-4)]">Execute spin ticket for customer after system error or page reload</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--hover-bg)] cursor-pointer"><X size={16} /></button>
        </div>

        <div className="p-5 space-y-4">
          {/* Customer Phone Search */}
          <div>
            <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
              Customer Phone Number
            </label>
            <div className="flex gap-2">
              <input
                type="tel"
                value={phone}
                onChange={e => { setPhone(e.target.value); if (customer) setCustomer(null); }}
                onKeyDown={e => e.key === 'Enter' && handleLookup()}
                placeholder="Enter phone number..."
                autoFocus
                className="flex-1 px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
              />
              <button
                onClick={handleLookup}
                disabled={!phone.trim() || lookupLoading}
                className="px-4 py-3 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm flex items-center gap-1.5 hover:bg-[var(--brand-dark-hex)] disabled:opacity-50 cursor-pointer"
              >
                {lookupLoading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
              </button>
            </div>
          </div>

          {/* Customer & Ticket Info */}
          {customer && (
            <div className="bg-[var(--hover-bg)] rounded-xl p-4 space-y-3 border border-[var(--border-subtle)]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-bold text-[var(--text-1)] text-sm">
                    {customer.gender ? `${customer.gender} ` : ''}{customer.firstName} {customer.lastName ?? ''}
                  </p>
                  <p className="text-xs font-mono text-[var(--text-4)]">{customer.phone}</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 font-bold text-xs border border-amber-300">
                  🎟️ {customer.pendingSpins ?? 0} Total Ticket(s)
                </span>
              </div>

              {ticketPools.length > 0 ? (
                <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                  <p className="text-xs font-bold text-[var(--text-3)] uppercase tracking-wide">Available Package Ticket Pools:</p>
                  {ticketPools.map((pool, idx) => (
                    <div key={pool.topUpTierId || idx} className="flex items-center justify-between bg-[var(--bg-surface)] p-3 rounded-xl border border-[var(--border-subtle)]">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold text-xs">
                          🎰
                        </div>
                        <div>
                          <p className="text-xs font-bold text-[var(--text-1)]">{pool.packageName}</p>
                          <p className="text-[11px] text-amber-600 font-medium">🎟️ {pool.totalTickets} ticket(s) available</p>
                        </div>
                      </div>
                      <button
                        onClick={() => spinMutation.mutate(pool.topUpTierId)}
                        disabled={spinMutation.isPending}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                      >
                        {spinMutation.isPending ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />}
                        Spin Pool
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3 bg-gray-50 rounded-xl text-center text-xs text-gray-500 font-medium">
                  No active spin tickets remaining for this customer.
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
              <AlertCircle size={14} className="shrink-0" />
              {error}
            </div>
          )}

          {!customer && (
            <button
              onClick={() => spinMutation.mutate()}
              disabled={!phone.trim() || spinMutation.isPending}
              className="w-full py-3 rounded-xl bg-amber-500 text-white font-bold flex items-center justify-center gap-2 hover:bg-amber-600 disabled:opacity-50 cursor-pointer"
            >
              {spinMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
              Direct Execute Spin
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Spin Result Overlay ──────────────────────────────────────────────────────
function SpinResultOverlay({ result, onClose }: { result: any; onClose: () => void }) {
  const val = typeof result?.prizeValue === 'number' ? result.prizeValue
    : typeof result?.creditAmount === 'number' ? result.creditAmount : 0;
  const name = result?.prizeName ?? result?.prizeLabel ?? 'Prize';
  const backdropCloseProps = useBackdropClose(onClose);

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" {...backdropCloseProps}>
      <div className="w-full max-w-sm bg-[var(--bg-surface)] rounded-3xl shadow-2xl overflow-hidden text-center p-8" onClick={e => e.stopPropagation()}>
        <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 text-4xl"
          style={{ backgroundColor: result?.prizeColor ?? '#f59e0b' }}>
          🎉
        </div>
        <p className="text-xs uppercase tracking-widest text-[var(--text-4)] mb-2 font-bold">Prize Won!</p>
        <p className="text-2xl font-black text-[var(--text-1)] mb-1">{name}</p>
        {val > 0 && (
          <p className="text-[var(--brand-hex)] font-bold text-lg mb-4">RM {safeFixed(val)}</p>
        )}
        {result?.spinsLeft >= 0 && (
          <p className="text-xs text-[var(--text-4)] mb-4">{result.spinsLeft} spin(s) remaining</p>
        )}
        <button onClick={onClose} className="w-full py-3 rounded-xl bg-[var(--brand-hex)] text-white font-bold hover:bg-[var(--brand-dark-hex)] cursor-pointer">
          Done
        </button>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function SpinWheelPage() {
  const { activeProject } = useProject();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') as 'tiers' | 'prizes' | 'manual' | 'config' | 'history' | null;
  const [activeTab, setActiveTab] = useState<'tiers' | 'prizes' | 'manual' | 'config' | 'history'>(
    initialTab && ['tiers', 'prizes', 'manual', 'config', 'history'].includes(initialTab) ? initialTab : 'prizes'
  );

  useEffect(() => {
    const tab = searchParams.get('tab') as any;
    if (tab && ['tiers', 'prizes', 'manual', 'config', 'history'].includes(tab)) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  const handleTabChange = (tab: 'tiers' | 'prizes' | 'manual' | 'config' | 'history') => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };
  const [selectedPoolFilter, setSelectedPoolFilter] = useState<string>('all');
  const [showPrizeModal, setShowPrizeModal] = useState(false);
  const [showManualPrizeModal, setShowManualPrizeModal] = useState(false);
  const [editingPrize, setEditingPrize] = useState<SpinPrize | null>(null);
  const [showTierModal, setShowTierModal] = useState(false);
  const [editingTier, setEditingTier] = useState<TopUpTier | null>(null);
  const [showSpinModal, setShowSpinModal] = useState(false);
  const [spinResult, setSpinResult] = useState<any | null>(null);
  const [claimToRedeem, setClaimToRedeem] = useState<ClaimItemRecord | null>(null);

  const { data: prizesData, isLoading: prizesLoading } = useQuery({
    queryKey: ['spin-prizes', activeProject?.id],
    queryFn: () => spinApi.listPrizes(),
    enabled: !!activeProject,
  });
  const prizes: SpinPrize[] = ((prizesData?.data as any)?.data ?? (prizesData?.data as any) ?? [])
    .map((p: any) => ({
      ...p,
      name: p.name ?? p.label ?? 'Prize',
      prizeValue: typeof p.prizeValue === 'number' ? p.prizeValue : (p.creditAmount ?? 0),
      probability: typeof p.probability === 'number' ? p.probability : (p.weight ?? 1),
      prizeType: normalizeType(p.prizeType ?? 'no_prize'),
      isManualOnly: !!p.isManualOnly,
    }));

  const wheelPrizes = prizes.filter(p => !p.isManualOnly);
  const manualPrizes = prizes.filter(p => !!p.isManualOnly);

  const { data: configData } = useQuery({
    queryKey: ['spin-config', activeProject?.id],
    queryFn: () => spinApi.getConfig(),
    enabled: !!activeProject,
  });
  const config: SpinConfig | null = (configData?.data as any)?.data ?? (configData?.data as any) ?? null;

  const { data: tiersData } = useQuery({
    queryKey: ['spin-tiers', activeProject?.id],
    queryFn: () => spinApi.listTopUpTiers(),
    enabled: !!activeProject,
  });
  const tiers: TopUpTier[] = (tiersData?.data as any)?.data ?? (tiersData?.data as any) ?? [];

  const filteredPrizes = wheelPrizes.filter(p => {
    if (selectedPoolFilter === 'all') return true;
    if (selectedPoolFilter === 'unassigned') return !p.topUpTierId;
    return p.topUpTierId === selectedPoolFilter;
  });

  const { data: historyData } = useQuery({
    queryKey: ['spin-history', activeProject?.id],
    queryFn: () => spinApi.getHistory({ pageSize: 50 }),
    enabled: !!activeProject && activeTab === 'history',
  });
  const historyItems = (historyData?.data as any)?.data?.data ?? (historyData?.data as any)?.data ?? [];

  const deletePrizeMutation = useMutation({
    mutationFn: (id: string) => spinApi.deletePrize(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['spin-prizes'] }),
  });

  const deleteTierMutation = useMutation({
    mutationFn: (id: string) => spinApi.deleteTopUpTier(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['spin-tiers'] }),
  });

  const autoPresetTiersMutation = useMutation({
    mutationFn: async () => {
      const presets: TopUpTier[] = [
        { label: 'RM100 Tier', minTopUp: 100, earnsSpin: true, cashBonus: 0, isActive: true, sortOrder: 1 },
        { label: 'RM300 Tier', minTopUp: 300, earnsSpin: true, cashBonus: 0, isActive: true, sortOrder: 2 },
        { label: 'RM500 Tier', minTopUp: 500, earnsSpin: true, cashBonus: 0, isActive: true, sortOrder: 3 },
        { label: 'RM1000 Tier (+RM50 Cash)', minTopUp: 1000, earnsSpin: true, cashBonus: 50, isActive: true, sortOrder: 4 },
      ];
      for (const t of presets) {
        await spinApi.saveTopUpTier(t);
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['spin-tiers'] }),
  });

  const [configForm, setConfigForm] = useState({ topUpPerSpin: 50, isActive: true });
  useEffect(() => {
    if (config) {
      setConfigForm({
        topUpPerSpin: config.topUpPerSpin ?? 50,
        isActive: config.isActive ?? true,
      });
    }
  }, [config]);

  const saveConfigMutation = useMutation({
    mutationFn: () => spinApi.saveConfig(configForm),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['spin-config'] }),
  });

  return (
    <div className="min-h-screen bg-[var(--bg-page)] p-4 lg:p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center">
            <Trophy size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-black text-[var(--text-1)]">Lucky Draw & Package Pools</h1>
            <p className="text-xs text-[var(--text-4)]">Configure package top-up tiers and prize pools</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/dashboard/wheel-preview"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold text-sm hover:bg-amber-500/20 transition-all cursor-pointer shadow-2xs"
          >
            <Eye size={15} />
            Customer Wheel Preview ↗
          </Link>
          <button
            onClick={() => setShowSpinModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-white font-bold text-sm hover:bg-amber-600 transition-colors cursor-pointer shadow-sm"
          >
            <Sparkles size={15} />
            Execute Spin
          </button>
        </div>
      </div>

      {/* How it works Banner */}
      <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-indigo-500/10 border border-amber-500/20 flex items-start gap-3">
        <div className="p-2 rounded-xl bg-amber-500 text-white shrink-0 mt-0.5 shadow-sm">
          <Sparkles size={18} />
        </div>
        <div className="text-xs space-y-1.5 text-[var(--text-1)]">
          <p className="font-bold text-sm text-amber-600">🎯 Package-Based Lucky Draw Pools Guide</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="bg-[var(--bg-surface)] p-3 rounded-xl border border-[var(--border-subtle)] shadow-2xs">
              <span className="font-bold text-amber-500 flex items-center gap-1.5 mb-1">
                <Layers size={14} /> 1. Top-Up Packages (Multiplier Support)
              </span>
              <p className="text-[11px] text-[var(--text-3)] leading-relaxed">
                Customers top up by selecting a package (e.g. <strong>RM 100, RM 500, RM 1000</strong>) and quantity (e.g. RM 100 × 3 = RM 300, giving 3 tickets specifically for the RM 100 pool).
              </p>
            </div>
            <div className="bg-[var(--bg-surface)] p-3 rounded-xl border border-[var(--border-subtle)] shadow-2xs">
              <span className="font-bold text-indigo-500 flex items-center gap-1.5 mb-1">
                <Gift size={14} /> 2. Distinct Prize Pools Per Package
              </span>
              <p className="text-[11px] text-[var(--text-3)] leading-relaxed">
                Each package has its own prize pool! (e.g. RM 100 pool: 10%, cake, cash; RM 500 pool: crab, 15%, etc.). Setup probabilities per pool.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-[var(--hover-bg)] rounded-xl mb-6 w-fit">
        {(['tiers', 'prizes', 'manual', 'config', 'history'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => handleTabChange(tab)}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
              activeTab === tab
                ? 'bg-[var(--bg-surface)] text-[var(--text-1)] shadow-sm'
                : 'text-[var(--text-4)] hover:text-[var(--text-2)]'
            }`}
          >
            {tab === 'tiers'
              ? '📦 Packages / Pools'
              : tab === 'prizes'
              ? `🎡 Prize Pools & Slices (${wheelPrizes.length})`
              : tab === 'manual'
              ? `🎟️ Manual Vouchers (${manualPrizes.length})`
              : tab === 'config'
              ? '⚙️ Settings'
              : '📋 Spin History'}
          </button>
        ))}
      </div>

      {/* Prizes Tab */}
      {activeTab === 'prizes' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[var(--text-1)]">
                Prize Pool Slices Configuration
              </p>
              <p className="text-xs text-[var(--text-4)] mt-0.5">
                Filter by package pool or manage prizes across all packages.
              </p>
            </div>
            <button
              onClick={() => { setEditingPrize(null); setShowPrizeModal(true); }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm hover:bg-[var(--brand-dark-hex)] cursor-pointer self-start sm:self-auto shadow-sm"
            >
              <Plus size={15} /> Add Prize
            </button>
          </div>

          {/* Package Pool Filter Bar */}
          <div className="flex flex-wrap items-center gap-2 py-1">
            <button
              onClick={() => setSelectedPoolFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                selectedPoolFilter === 'all'
                  ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                  : 'bg-[var(--bg-surface)] text-[var(--text-3)] border-[var(--border-subtle)] hover:border-amber-400'
              }`}
            >
              🌐 All Prize Pools ({wheelPrizes.length})
            </button>
            {tiers.map(t => {
              const count = wheelPrizes.filter(p => p.topUpTierId === t.id).length;
              return (
                <button
                  key={t.id}
                  onClick={() => setSelectedPoolFilter(t.id!)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border flex items-center gap-1.5 ${
                    selectedPoolFilter === t.id
                      ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                      : 'bg-[var(--bg-surface)] text-[var(--text-3)] border-[var(--border-subtle)] hover:border-amber-400'
                  }`}
                >
                  <span>📦 {t.label} (RM {t.minTopUp})</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    selectedPoolFilter === t.id ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
            <button
              onClick={() => setSelectedPoolFilter('unassigned')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                selectedPoolFilter === 'unassigned'
                  ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                  : 'bg-[var(--bg-surface)] text-[var(--text-3)] border-[var(--border-subtle)] hover:border-amber-400'
              }`}
            >
              Unassigned ({wheelPrizes.filter(p => !p.topUpTierId).length})
            </button>
          </div>

          {prizesLoading ? (
            <div className="flex items-center justify-center h-40"><Loader2 size={24} className="animate-spin text-[var(--text-4)]" /></div>
          ) : filteredPrizes.length === 0 ? (
            <div className="text-center py-16 bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)]">
              <Gift size={40} className="text-[var(--text-4)] mx-auto mb-3" />
              <p className="font-bold text-[var(--text-2)]">No prizes in this pool</p>
              <p className="text-sm text-[var(--text-4)] mt-1">Click "Add Prize" above to add prizes to this package pool</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredPrizes.map(prize => {
                const tier = tiers.find(t => t.id === prize.topUpTierId);
                return (
                  <div
                    key={prize.id}
                    className={`bg-[var(--bg-surface)] rounded-2xl border p-5 transition-all ${
                      prize.isActive ? 'border-[var(--border-subtle)]' : 'border-[var(--border-subtle)] opacity-60'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-lg"
                          style={{ backgroundColor: prize.color ?? '#10b981' }}>
                          🎁
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-bold text-[var(--text-1)] text-sm">{prize.name}</p>
                            {tier ? (
                              <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 font-bold text-[10px] border border-amber-300">
                                📦 {tier.label}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-medium text-[10px]">
                                ⚠️ Unassigned
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--text-4)] capitalize">{(prize.prizeType ?? '').replace('_', ' ')}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => { setEditingPrize(prize); setShowPrizeModal(true); }}
                          className="p-1.5 rounded-lg hover:bg-[var(--hover-bg)] text-[var(--text-4)] hover:text-[var(--text-1)] cursor-pointer"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          onClick={() => deletePrizeMutation.mutate(prize.id)}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-[var(--text-4)] hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="bg-[var(--hover-bg)] rounded-lg px-2.5 py-2">
                        <p className="text-[var(--text-4)] mb-0.5">Value</p>
                        <p className="font-bold text-[var(--text-1)] truncate">
                          {prize.prizeType === 'no_prize' || prize.prizeType === 'NONE'
                            ? '—'
                            : (prize.prizeType as any) === 'credits_pct' || (prize.prizeType as any) === 'CREDIT_PCT' || (prize.name ?? '').includes('%')
                            ? `${prize.prizeValue}%`
                            : prize.prizeValue > 0
                            ? `RM ${safeFixed(prize.prizeValue)}`
                            : 'Gift / Food'}
                        </p>
                      </div>
                      <div className="bg-[var(--hover-bg)] rounded-lg px-2.5 py-2">
                        <p className="text-[var(--text-4)] mb-0.5">Weight</p>
                        <p className="font-bold text-[var(--text-1)]">{prize.probability ?? prize.weight ?? 1}</p>
                      </div>
                      <div className="bg-[var(--hover-bg)] rounded-lg px-2.5 py-2 border border-amber-500/15">
                        <p className="text-[var(--text-4)] mb-0.5">Slices</p>
                        <p className="font-bold text-amber-600">🎯 {prize.wheelSlices || 1}×</p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${prize.isActive !== false ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                        <span className={`text-xs font-semibold ${prize.isActive !== false ? 'text-emerald-600' : 'text-gray-400'}`}>
                          {prize.isActive !== false ? 'Active (on wheel)' : 'Inactive (hidden)'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const nextActive = prize.isActive === false;
                          spinApi.savePrize({
                            id: prize.id,
                            name: prize.name,
                            label: prize.label,
                            prizeType: prize.prizeType,
                            prizeValue: prize.prizeValue,
                            creditAmount: prize.creditAmount,
                            probability: prize.probability,
                            weight: prize.weight,
                            wheelSlices: prize.wheelSlices || 1,
                            color: prize.color,
                            icon: prize.icon,
                            sortOrder: prize.sortOrder,
                            topUpTierId: prize.topUpTierId,
                            isActive: nextActive,
                          }).then(() => queryClient.invalidateQueries({ queryKey: ['spin-prizes'] }));
                        }}
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                          prize.isActive !== false
                            ? 'border-red-200 text-red-500 hover:bg-red-50'
                            : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                        }`}
                      >
                        {prize.isActive !== false ? 'Set Inactive' : 'Set Active'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Manual Vouchers Tab */}
      {activeTab === 'manual' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-[var(--text-1)]">Manual Vouchers Configuration</p>
                <span className="px-2 py-0.5 rounded-full text-xs bg-purple-100 text-purple-800 font-bold border border-purple-300">
                  {manualPrizes.length} {manualPrizes.length === 1 ? 'Voucher' : 'Vouchers'}
                </span>
              </div>
              <p className="text-xs text-[var(--text-4)] mt-0.5">
                Vouchers configured here are <strong>strictly for manual assignment to members</strong> in the Vouchers module. They will <strong>never</strong> appear on the lucky draw wheel.
              </p>
            </div>
            <button
              onClick={() => { setEditingPrize(null); setShowManualPrizeModal(true); }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 text-white font-bold text-sm hover:bg-purple-700 cursor-pointer self-start sm:self-auto shadow-sm"
            >
              <Plus size={15} /> Add Manual Voucher
            </button>
          </div>

          {/* Guide Banner */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-500/10 via-indigo-500/5 to-purple-500/10 border border-purple-500/20 flex items-start gap-3">
            <div className="p-2 rounded-xl bg-purple-600 text-white shrink-0 mt-0.5 shadow-sm">
              <Ticket size={18} />
            </div>
            <div className="text-xs text-[var(--text-1)] space-y-1">
              <p className="font-bold text-sm text-purple-700 dark:text-purple-400">
                🎟️ How Manual Vouchers Work
              </p>
              <p className="text-[12px] text-[var(--text-3)] leading-relaxed">
                Items added here appear exclusively when staff or admins assign vouchers to members in the{' '}
                <a href="/dashboard/vouchers" className="underline font-bold text-purple-700 dark:text-purple-300 hover:text-purple-800">
                  Vouchers Management
                </a>{' '}
                tab. When assigning, staff can pick from these manual vouchers, as well as non-cash prizes (dishes, merchandise, gifts) from lucky draw packages.
              </p>
            </div>
          </div>

          {prizesLoading ? (
            <div className="flex items-center justify-center h-40"><Loader2 size={24} className="animate-spin text-[var(--text-4)]" /></div>
          ) : manualPrizes.length === 0 ? (
            <div className="text-center py-16 bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)]">
              <Ticket size={40} className="text-purple-400 mx-auto mb-3" />
              <p className="font-bold text-[var(--text-2)]">No manual vouchers configured yet</p>
              <p className="text-sm text-[var(--text-4)] mt-1 mb-4">Click "Add Manual Voucher" to create vouchers for direct assignment to members.</p>
              <button
                onClick={() => { setEditingPrize(null); setShowManualPrizeModal(true); }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 text-white font-bold text-xs hover:bg-purple-700 cursor-pointer shadow-sm"
              >
                <Plus size={14} /> Add First Manual Voucher
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {manualPrizes.map(prize => {
                const isPhysical = prize.prizeType === 'merchandise' || prize.prizeType === 'PHYSICAL';
                return (
                  <div
                    key={prize.id}
                    className={`bg-[var(--bg-surface)] rounded-2xl border p-5 transition-all ${
                      prize.isActive !== false ? 'border-[var(--border-subtle)]' : 'border-[var(--border-subtle)] opacity-60'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-lg shadow-xs"
                          style={{ backgroundColor: prize.color ?? '#8b5cf6' }}
                        >
                          {prize.icon || (isPhysical ? '🎁' : '🎟️')}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-bold text-[var(--text-1)] text-sm">{prize.name}</p>
                            <span className="px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-700 font-bold text-[10px] border border-purple-300">
                              🎟️ Manual Only
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-4)] capitalize">
                            {isPhysical ? 'Food / Gift Item' : 'Service Voucher'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => { setEditingPrize(prize); setShowManualPrizeModal(true); }}
                          className="p-1.5 rounded-lg hover:bg-[var(--hover-bg)] text-[var(--text-4)] hover:text-[var(--text-1)] cursor-pointer"
                          title="Edit manual voucher"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          onClick={() => deletePrizeMutation.mutate(prize.id)}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-[var(--text-4)] hover:text-red-500 cursor-pointer"
                          title="Delete manual voucher"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-[var(--hover-bg)] rounded-lg px-2.5 py-2">
                        <p className="text-[var(--text-4)] mb-0.5">Value</p>
                        <p className="font-bold text-[var(--text-1)] truncate">
                          {prize.prizeValue > 0 ? `RM ${safeFixed(prize.prizeValue)}` : 'Complimentary'}
                        </p>
                      </div>
                      <div className="bg-[var(--hover-bg)] rounded-lg px-2.5 py-2">
                        <p className="text-[var(--text-4)] mb-0.5">Category</p>
                        <p className="font-bold text-purple-700 capitalize">
                          {isPhysical ? 'Food / Gift Item' : 'Voucher'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${prize.isActive !== false ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                        <span className={`text-xs font-semibold ${prize.isActive !== false ? 'text-emerald-600' : 'text-gray-400'}`}>
                          {prize.isActive !== false ? 'Active (Assignable)' : 'Inactive (Hidden)'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const nextActive = prize.isActive === false;
                          spinApi.savePrize({
                            id: prize.id,
                            name: prize.name,
                            label: prize.label,
                            prizeType: prize.prizeType,
                            prizeValue: prize.prizeValue,
                            creditAmount: prize.creditAmount,
                            probability: 0,
                            weight: 0,
                            wheelSlices: 1,
                            color: prize.color,
                            icon: prize.icon,
                            sortOrder: prize.sortOrder,
                            isManualOnly: true,
                            isActive: nextActive,
                          }).then(() => queryClient.invalidateQueries({ queryKey: ['spin-prizes'] }));
                        }}
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                          prize.isActive !== false
                            ? 'border-red-200 text-red-500 hover:bg-red-50'
                            : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                        }`}
                      >
                        {prize.isActive !== false ? 'Set Inactive' : 'Set Active'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Top-Up Tiers Tab */}
      {activeTab === 'tiers' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-[var(--text-1)]">Top-Up Packages / Prize Pools</p>
              <p className="text-xs text-[var(--text-4)] mt-0.5">
                Each package has its own unit price, cash bonus, and associated prize pool.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => autoPresetTiersMutation.mutate()}
                disabled={autoPresetTiersMutation.isPending}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/10 text-amber-600 border border-amber-300 font-bold text-xs hover:bg-amber-500/20 cursor-pointer transition-colors"
                title="Automatically create RM100, RM300, RM500, RM1000 (+RM50 Cash) packages"
              >
                {autoPresetTiersMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                Auto 4-Package Setup
              </button>
              <button
                onClick={() => { setEditingTier(null); setShowTierModal(true); }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm hover:bg-[var(--brand-dark-hex)] cursor-pointer"
              >
                <Plus size={15} /> Add Package
              </button>
            </div>
          </div>

          {/* Default Tier Guide */}
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm">
            <div className="flex items-center justify-between mb-2">
              <p className="font-bold text-amber-700">🎯 Recommended 4-Tier Setup Guide</p>
              <span className="text-[11px] text-amber-800 font-medium">💡 RM1000 gives RM50 instant cash + 1 Spin</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              {[
                { topUp: 100, bonus: 0 },
                { topUp: 300, bonus: 0 },
                { topUp: 500, bonus: 0 },
                { topUp: 1000, bonus: 50 },
              ].map(t => (
                <div key={t.topUp} className="bg-white rounded-xl p-3 border border-amber-100 shadow-2xs">
                  <p className="font-black text-amber-600 text-base">RM{t.topUp}</p>
                  <p className="text-gray-600">Spin Chance: ✅ 1 Ticket</p>
                  {t.bonus > 0 ? (
                    <p className="font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded w-fit my-0.5">+RM{t.bonus} Instant Cash</p>
                  ) : (
                    <p className="text-gray-400">Cash Bonus: RM0</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {tiers.length === 0 ? (
            <div className="text-center py-16 bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)]">
              <Layers size={40} className="text-[var(--text-4)] mx-auto mb-3" />
              <p className="font-bold text-[var(--text-2)]">No tiers configured</p>
              <p className="text-sm text-[var(--text-4)] mt-1">Add tiers to define how top-ups earn spins and rewards</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {[...tiers].sort((a, b) => a.minTopUp - b.minTopUp).map((tier, idx) => (
                <div
                  key={tier.id ?? idx}
                  className={`bg-[var(--bg-surface)] rounded-2xl border p-5 ${tier.isActive ? 'border-amber-200' : 'border-[var(--border-subtle)] opacity-60'}`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-black text-amber-500 text-xl">RM{tier.minTopUp}</p>
                      <p className="font-bold text-[var(--text-1)] text-sm mt-0.5">{tier.label}</p>
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => { setEditingTier(tier); setShowTierModal(true); }}
                        className="p-1.5 rounded-lg hover:bg-[var(--hover-bg)] text-[var(--text-4)] cursor-pointer"
                      >
                        <Edit3 size={14} />
                      </button>
                      {tier.id && (
                        <button
                          onClick={() => deleteTierMutation.mutate(tier.id!)}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-[var(--text-4)] hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[var(--text-4)]">Lucky Draw Spin</span>
                      <span className={`font-bold ${tier.earnsSpin ? 'text-emerald-500' : 'text-gray-400'}`}>
                        {tier.earnsSpin ? '✅ Yes' : '❌ No'}
                      </span>
                    </div>
                    {tier.cashBonus > 0 && (
                      <div className="flex justify-between">
                        <span className="text-[var(--text-4)]">Cash Bonus</span>
                        <span className="font-bold text-emerald-600">+RM{safeFixed(tier.cashBonus)}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Config Tab */}
      {activeTab === 'config' && (
        <div className="max-w-md">
          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-6 space-y-5">
            <h3 className="font-bold text-[var(--text-1)]">Spin Wheel Settings</h3>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-sm font-medium text-[var(--text-2)]">Enable Spin Wheel</span>
              <div
                onClick={() => setConfigForm(f => ({...f, isActive: !f.isActive}))}
                className={`w-12 h-6 rounded-full transition-colors cursor-pointer ${configForm.isActive ? 'bg-[var(--brand-hex)]' : 'bg-[var(--border-default)]'}`}
              >
                <div className={`w-5 h-5 rounded-full bg-white shadow transition-transform m-0.5 ${configForm.isActive ? 'translate-x-6' : 'translate-x-0'}`} />
              </div>
            </label>
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
                Minimum Top-Up Amount Per Spin (RM)
              </label>
              <p className="text-xs text-[var(--text-4)] mb-2">
                Minimum top-up amount required to earn 1 Lucky Draw spin chance (1 Top-Up = 1 Spin Ticket).
              </p>
              <input
                type="number"
                value={configForm.topUpPerSpin}
                onChange={e => setConfigForm(f => ({...f, topUpPerSpin: parseFloat(e.target.value) || 100}))}
                className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
              />
            </div>
            <button
              onClick={() => saveConfigMutation.mutate()}
              disabled={saveConfigMutation.isPending}
              className="w-full py-3 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-[var(--brand-dark-hex)] cursor-pointer"
            >
              {saveConfigMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <Settings2 size={15} />}
              Save Settings
            </button>
          </div>
        </div>
      )}

      {/* History Tab */}
      {activeTab === 'history' && (
        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--hover-bg)]/40">
            <div>
              <h3 className="font-bold text-[var(--text-1)] flex items-center gap-2"><History size={16} /> Spin History</h3>
              <p className="text-xs text-[var(--text-4)] mt-0.5">Recent spin results overview</p>
            </div>
            <Link
              to="/dashboard/lucky-draw-history"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--brand-hex)] hover:bg-[var(--brand-dark)] text-white font-bold text-xs shadow-xs transition-colors shrink-0"
            >
              <span>Open Dedicated History Page</span>
              <ExternalLink size={13} />
            </Link>
          </div>
          {historyItems.length === 0 ? (
            <div className="text-center py-12 text-[var(--text-4)]">
              <History size={32} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm">No spin history yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {historyItems.map((item: any) => (
                <div key={item.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--hover-bg)]">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-[var(--text-1)]">{item.prizeLabel ?? item.prizeName ?? 'Prize'}</p>
                      {item.packageName && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 font-bold text-[11px] border border-amber-300">
                          🎰 Pool: {item.packageName}
                        </span>
                      )}
                      {item.claimCode && (
                        <span className="font-mono font-bold text-[11px] bg-amber-50 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-md">
                          Code: {item.claimCode}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-4)] mt-0.5">
                      <span className="font-mono font-semibold text-[var(--text-2)]">
                        {item.memberPhone || item.phone || item.customerPhone || 'Unknown Phone'}
                      </span>
                      {item.memberName && item.memberName !== item.memberPhone ? ` (${item.memberName})` : ''} · {new Date(item.createdAt).toLocaleString()}
                      {item.isRedeemed && item.redeemedBy && ` · Redeemed by ${item.redeemedBy}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      item.prizeType === 'no_prize' || item.prizeType === 'NONE'
                        ? 'bg-gray-100 text-gray-500'
                        : (item.prizeValue ?? item.creditAmount) > 0
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : item.isRedeemed
                        ? 'bg-red-50 text-red-600 border border-red-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-300'
                    }`}>
                      {item.prizeType === 'no_prize' || item.prizeType === 'NONE'
                        ? 'No Prize'
                        : (item.prizeValue ?? item.creditAmount) > 0
                        ? `RM ${safeFixed(item.prizeValue ?? item.creditAmount)}`
                        : item.isRedeemed
                        ? '✓ Redeemed'
                        : '🟢 Ready to Claim'}
                    </span>

                    {item.claimCode && !item.isRedeemed && (
                      <button
                        onClick={() => setClaimToRedeem(item)}
                        className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs cursor-pointer"
                      >
                        Redeem
                      </button>
                    )}
                    {item.claimCode && item.isRedeemed && (
                      <button
                        onClick={() => setClaimToRedeem(item)}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] text-[var(--text-4)] hover:text-[var(--text-2)] font-semibold text-xs border border-[var(--border-subtle)] cursor-pointer"
                      >
                        Info
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      {showPrizeModal && (
        <PrizeFormModal
          prize={editingPrize}
          tiers={tiers}
          isManualOnly={false}
          defaultTierId={selectedPoolFilter !== 'all' && selectedPoolFilter !== 'unassigned' ? selectedPoolFilter : undefined}
          onClose={() => { setShowPrizeModal(false); setEditingPrize(null); }}
          onSaved={() => queryClient.invalidateQueries({ queryKey: ['spin-prizes'] })}
        />
      )}
      {showManualPrizeModal && (
        <PrizeFormModal
          prize={editingPrize}
          tiers={tiers}
          isManualOnly={true}
          onClose={() => { setShowManualPrizeModal(false); setEditingPrize(null); }}
          onSaved={() => queryClient.invalidateQueries({ queryKey: ['spin-prizes'] })}
        />
      )}
      {showTierModal && (
        <TierFormModal
          tier={editingTier}
          onClose={() => { setShowTierModal(false); setEditingTier(null); }}
          onSaved={() => queryClient.invalidateQueries({ queryKey: ['spin-tiers'] })}
        />
      )}
      {showSpinModal && (
        <ExecuteSpinModal
          onClose={() => setShowSpinModal(false)}
          onSuccess={(result) => { setSpinResult(result); setShowSpinModal(false); }}
        />
      )}
      {spinResult && (
        <SpinResultOverlay result={spinResult} onClose={() => setSpinResult(null)} />
      )}
      {claimToRedeem && (
        <RedeemItemModal
          claim={claimToRedeem}
          onClose={() => setClaimToRedeem(null)}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['spin-history'] });
          }}
        />
      )}
    </div>
  );
}
