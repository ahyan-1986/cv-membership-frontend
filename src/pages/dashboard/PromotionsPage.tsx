import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Tag, Plus, Trash2, Edit3, X, Loader2, AlertCircle, CheckCircle2,
  Calendar, Percent, DollarSign, ToggleLeft,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { creditApi, type CreditPromotion, type SaveCreditPromotionRequest } from '@/api/credit';

// ─── Promotion Form Modal ──────────────────────────────────────────────────────
function PromotionFormModal({ promo, onClose, onSaved }: {
  promo: CreditPromotion | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  const [form, setForm] = useState<SaveCreditPromotionRequest>({
    id: promo?.id,
    name: promo?.name ?? '',
    description: promo?.description ?? '',
    discountType: promo?.discountType ?? 'percentage',
    discountValue: promo?.discountValue ?? 10,
    minSpend: promo?.minSpend ?? 0,
    maxDiscount: promo?.maxDiscount,
    validFrom: promo?.validFrom?.slice(0, 10) ?? today,
    validUntil: promo?.validUntil?.slice(0, 10) ?? nextMonth,
    isActive: promo?.isActive ?? true,
  });
  const [error, setError] = useState('');

  const saveMutation = useMutation({
    mutationFn: () => creditApi.savePromotion(form),
    onSuccess: () => { onSaved(); onClose(); },
    onError: (err: any) => setError(err?.response?.data?.detail ?? 'Failed to save promotion.'),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto" onClick={onClose}>
      <div className="w-full max-w-lg bg-[var(--bg-surface)] rounded-2xl shadow-xl my-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <h3 className="font-bold text-[var(--text-1)]">{promo ? 'Edit Promotion' : 'New Promotion'}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--hover-bg)] cursor-pointer"><X size={16} /></button>
        </div>
        <div className="p-5 space-y-4">
          {/* Name */}
          <div>
            <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Promotion Name *</label>
            <input
              value={form.name}
              onChange={e => setForm(f => ({...f, name: e.target.value}))}
              placeholder="e.g. Weekend 20% Off"
              className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
            />
          </div>
          {/* Description */}
          <div>
            <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Description</label>
            <textarea
              value={form.description}
              onChange={e => setForm(f => ({...f, description: e.target.value}))}
              rows={2}
              placeholder="Short description of this promotion..."
              className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)] resize-none"
            />
          </div>
          {/* Discount type + value */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Discount Type</label>
              <select
                value={form.discountType}
                onChange={e => setForm(f => ({...f, discountType: e.target.value as any}))}
                className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (RM)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
                Value ({form.discountType === 'percentage' ? '%' : 'RM'})
              </label>
              <input
                type="number"
                value={form.discountValue}
                onChange={e => setForm(f => ({...f, discountValue: parseFloat(e.target.value) || 0}))}
                className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
              />
            </div>
          </div>
          {/* Min spend + Max discount */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Min. Spend (RM)</label>
              <input
                type="number"
                value={form.minSpend ?? 0}
                onChange={e => setForm(f => ({...f, minSpend: parseFloat(e.target.value) || 0}))}
                className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
              />
            </div>
            {form.discountType === 'percentage' && (
              <div>
                <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Max. Discount (RM)</label>
                <input
                  type="number"
                  value={form.maxDiscount ?? ''}
                  onChange={e => setForm(f => ({...f, maxDiscount: parseFloat(e.target.value) || undefined}))}
                  placeholder="No cap"
                  className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
                />
              </div>
            )}
          </div>
          {/* Valid dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Valid From</label>
              <input
                type="date"
                value={form.validFrom}
                onChange={e => setForm(f => ({...f, validFrom: e.target.value}))}
                className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Valid Until</label>
              <input
                type="date"
                value={form.validUntil}
                onChange={e => setForm(f => ({...f, validUntil: e.target.value}))}
                className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
              />
            </div>
          </div>
          {/* Active toggle */}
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
            disabled={!form.name || saveMutation.isPending}
            className="w-full py-3 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm hover:bg-[var(--brand-dark-hex)] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {saveMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
            {promo ? 'Update Promotion' : 'Create Promotion'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Status badge ─────────────────────────────────────────────────────────────
function StatusBadge({ promo }: { promo: CreditPromotion }) {
  const now = new Date();
  const from = new Date(promo.validFrom);
  const until = new Date(promo.validUntil);
  if (!promo.isActive) return <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-gray-100 text-gray-500">Inactive</span>;
  if (now < from) return <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-100 text-blue-600">Upcoming</span>;
  if (now > until) return <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-red-100 text-red-500">Expired</span>;
  return <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-600">Active</span>;
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function PromotionsPage() {
  const { activeProject } = useProject();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editingPromo, setEditingPromo] = useState<CreditPromotion | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const { data: promosData, isLoading } = useQuery({
    queryKey: ['credit-promotions', activeProject?.id],
    queryFn: () => creditApi.listPromotions(),
    enabled: !!activeProject,
  });
  const promotions: CreditPromotion[] = (promosData?.data as any)?.data ?? (promosData?.data as any) ?? [];

  const deleteMutation = useMutation({
    mutationFn: (id: string) => creditApi.deletePromotion(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['credit-promotions'] });
      setDeleteConfirm(null);
    },
  });

  return (
    <div className="min-h-screen bg-[var(--bg-page)] p-4 lg:p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--brand-hex)] flex items-center justify-center">
            <Tag size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-black text-[var(--text-1)]">Promotions</h1>
            <p className="text-xs text-[var(--text-4)]">{promotions.length} promotion{promotions.length !== 1 ? 's' : ''}</p>
          </div>
        </div>
        <button
          onClick={() => { setEditingPromo(null); setShowModal(true); }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm hover:bg-[var(--brand-dark-hex)] cursor-pointer shadow-sm"
        >
          <Plus size={15} /> New Promotion
        </button>
      </div>

      {/* Promotions list */}
      {isLoading ? (
        <div className="flex items-center justify-center h-48"><Loader2 size={24} className="animate-spin text-[var(--text-4)]" /></div>
      ) : promotions.length === 0 ? (
        <div className="text-center py-20 bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)]">
          <Tag size={48} className="text-[var(--text-4)] mx-auto mb-4 opacity-40" />
          <p className="font-bold text-[var(--text-2)] text-lg mb-1">No promotions yet</p>
          <p className="text-sm text-[var(--text-4)] mb-6">Create your first promotion to reward loyal customers</p>
          <button
            onClick={() => { setEditingPromo(null); setShowModal(true); }}
            className="px-6 py-3 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm hover:bg-[var(--brand-dark-hex)] cursor-pointer"
          >
            Create First Promotion
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {promotions.map(promo => (
            <div
              key={promo.id}
              className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 hover:shadow-md transition-shadow"
            >
              {/* Top row */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1 min-w-0 pr-2">
                  <p className="font-bold text-[var(--text-1)] truncate">{promo.name}</p>
                  {promo.description && (
                    <p className="text-xs text-[var(--text-4)] mt-0.5 line-clamp-2">{promo.description}</p>
                  )}
                </div>
                <StatusBadge promo={promo} />
              </div>

              {/* Discount info */}
              <div className="flex items-center gap-2 mb-4">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--brand-hex)]/10">
                  {promo.discountType === 'percentage' ? (
                    <Percent size={14} className="text-[var(--brand-hex)]" />
                  ) : (
                    <DollarSign size={14} className="text-[var(--brand-hex)]" />
                  )}
                  <span className="text-sm font-black text-[var(--brand-hex)]">
                    {promo.discountType === 'percentage'
                      ? `${promo.discountValue}% off`
                      : `RM ${promo.discountValue.toFixed(2)} off`}
                  </span>
                </div>
                {promo.minSpend > 0 && (
                  <span className="text-xs text-[var(--text-4)]">min. RM {promo.minSpend.toFixed(2)}</span>
                )}
              </div>

              {/* Validity */}
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-4)] mb-4">
                <Calendar size={12} />
                <span>{new Date(promo.validFrom).toLocaleDateString()} — {new Date(promo.validUntil).toLocaleDateString()}</span>
              </div>

              {/* Usage */}
              <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
                <span className="text-xs text-[var(--text-4)]">Used {promo.usageCount} times</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => { setEditingPromo(promo); setShowModal(true); }}
                    className="p-2 rounded-lg hover:bg-[var(--hover-bg)] text-[var(--text-4)] hover:text-[var(--text-1)] transition-colors cursor-pointer"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button
                    onClick={() => setDeleteConfirm(promo.id)}
                    className="p-2 rounded-lg hover:bg-red-50 text-[var(--text-4)] hover:text-red-500 transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete confirm */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-[var(--bg-surface)] rounded-2xl shadow-xl p-6 w-full max-w-sm">
            <h3 className="font-bold text-[var(--text-1)] mb-2">Delete Promotion?</h3>
            <p className="text-sm text-[var(--text-4)] mb-5">This action cannot be undone.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteConfirm(null)} className="flex-1 py-3 rounded-xl border border-[var(--border-default)] text-[var(--text-2)] font-bold text-sm hover:bg-[var(--hover-bg)] cursor-pointer">Cancel</button>
              <button
                onClick={() => deleteMutation.mutate(deleteConfirm)}
                disabled={deleteMutation.isPending}
                className="flex-1 py-3 rounded-xl bg-red-500 text-white font-bold text-sm hover:bg-red-600 flex items-center justify-center gap-2 cursor-pointer"
              >
                {deleteMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Form modal */}
      {showModal && (
        <PromotionFormModal
          promo={editingPromo}
          onClose={() => { setShowModal(false); setEditingPromo(null); }}
          onSaved={() => queryClient.invalidateQueries({ queryKey: ['credit-promotions'] })}
        />
      )}
    </div>
  );
}
