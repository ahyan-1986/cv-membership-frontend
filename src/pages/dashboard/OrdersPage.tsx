import { useState, useRef, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ShoppingBag, ChevronDown, ChevronUp, Printer, X,
  Wallet, Coins, CreditCard, Check, Search, AlertTriangle,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { getMyOrders, getAllOrders, voidOrder } from '@/api/events';
import { listMerchandiseProducts } from '@/api/merchandise';
import type { Order, OrderItem } from '@/types';
import { Button } from '@/components/ui/Button';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ORDER_STATUS_STYLES: Record<string, string> = {
  paid:      'bg-green-100 text-green-700',
  pending:   'bg-yellow-100 text-yellow-700',
  failed:    'bg-red-100 text-red-600',
  refunded:  'bg-purple-100 text-purple-700',
  cancelled: 'bg-gray-100 text-gray-500',
};

const ORDER_TYPE_BADGE: Record<string, { label: string; className: string }> = {
  membership:          { label: 'Membership',   className: 'bg-indigo-50 text-indigo-600' },
  subscription:        { label: 'Subscription', className: 'bg-violet-50 text-violet-600' },
  event_ticket:        { label: 'Event',         className: 'bg-amber-50 text-amber-600' },
  event:               { label: 'Event',         className: 'bg-amber-50 text-amber-600' },
  merchandise:         { label: 'Merchandise',   className: 'bg-teal-50 text-teal-600' },
  merch:               { label: 'Merchandise',   className: 'bg-teal-50 text-teal-600' },
};

const PAYMENT_ICONS: Record<string, React.ReactNode> = {
  free:   <Check size={13} />,
  wallet: <Wallet size={13} />,
  points: <Coins size={13} />,
  online: <CreditCard size={13} />,
};

function formatDt(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function normalizeCurrencyCode(currency?: string) {
  const code = (currency ?? '').trim().toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : 'MYR';
}

interface MembershipNotes {
  period?: string;
  renewedFrom?: string | null;
  renewedUntil?: string;
  currency?: string;
}

function parseMembershipNotes(order: Order): MembershipNotes | null {
  if (order.orderType !== 'membership' || !order.notes) return null;
  try {
    return JSON.parse(order.notes) as MembershipNotes;
  } catch {
    return null;
  }
}

function resolveOrderCurrency(order: Order) {
  // For membership orders, currency is stored in notes JSON.
  if (order.orderType === 'membership' && order.notes) {
    const mn = parseMembershipNotes(order);
    if (mn?.currency) return normalizeCurrencyCode(mn.currency);
  }
  // For subscription orders, currency is stored in notes JSON.
  if (order.orderType === 'subscription' && order.notes) {
    try {
      const parsed = JSON.parse(order.notes) as { currency?: string };
      if (parsed?.currency) return normalizeCurrencyCode(parsed.currency);
    } catch { /* ignore */ }
  }
  const rawMeta = order.items?.[0]?.metadata;
  if (rawMeta) {
    try {
      const parsed = JSON.parse(rawMeta) as { currency?: string };
      if (parsed?.currency) return normalizeCurrencyCode(parsed.currency);
    } catch {
      // Ignore invalid metadata payloads and keep fallback currency.
    }
  }
  return 'MYR';
}

function formatMoney(amount: number, currency?: string) {
  return `${normalizeCurrencyCode(currency)} ${amount.toFixed(2)}`;
}

function paymentLabel(order: Order) {
  const currency = resolveOrderCurrency(order);
  switch (order.paymentMethod) {
    case 'free':   return 'Free';
    case 'points': return `${order.pointsAmount} pts`;
    case 'wallet': return formatMoney(order.totalAmount, currency);
    case 'online': return formatMoney(order.totalAmount, currency);
    default:       return formatMoney(order.totalAmount, currency);
  }
}

type MerchandiseVariantLookup = {
  productTitle: string;
  variantName: string;
  sku: string;
};

function resolveOrderItemDisplay(item: OrderItem, variantLookup: Map<string, MerchandiseVariantLookup>) {
  if (item.itemType !== 'merchandise_variant') {
    // For event tickets, try to parse metadata first
    if (item.itemType === 'event_ticket' && item.metadata) {
      try {
        const meta = JSON.parse(item.metadata) as {
          eventName?: string;
          ticketType?: string;
        };
        if (meta.eventName || meta.ticketType) {
          return {
            name: `${meta.eventName || 'Event'} · ${meta.ticketType || 'Ticket'}`,
            sku: '',
          };
        }
      } catch {
        // Fallback to generic display if metadata parsing fails
      }
    }
    // For subscription items, show tier name and period
    if (item.itemType === 'subscription' && item.metadata) {
      try {
        const meta = JSON.parse(item.metadata) as {
          tierName?: string;
          period?: string;
          orderSubType?: string;
        };
        const label = meta.tierName || 'Subscription';
        const period = meta.period ? ` (${meta.period})` : '';
        const subType = meta.orderSubType ? ` – ${meta.orderSubType.replace(/_/g, ' ')}` : '';
        return { name: `${label}${period}${subType}`, sku: '' };
      } catch { /* fallback */ }
    }
    return { name: item.itemType.replace(/_/g, ' '), sku: '' };
  }

  if (item.metadata) {
    try {
      const meta = JSON.parse(item.metadata) as {
        productName?: string;
        variantName?: string;
        sku?: string;
      };
      if (meta.productName || meta.variantName || meta.sku) {
        return {
          name: meta.productName && meta.variantName
            ? `${meta.productName} (${meta.variantName})`
            : (meta.productName || meta.variantName || 'Merchandise Variant'),
          sku: meta.sku ?? '',
        };
      }
    } catch {
      // Ignore malformed metadata and fallback to variant lookup.
    }
  }

  const hit = variantLookup.get(item.referenceId);
  if (!hit) return { name: 'Merchandise Variant', sku: '' };
  return { name: `${hit.productTitle} (${hit.variantName})`, sku: hit.sku };
}

// ─── Void Confirm Modal ────────────────────────────────────────────────────────

function VoidConfirmModal({ order, onClose, onConfirmed }: {
  order: Order;
  onClose: () => void;
  onConfirmed: () => void;
}) {
  const [agreed, setAgreed] = useState(false);
  const queryClient = useQueryClient();

  const voidMutation = useMutation({
    mutationFn: () => voidOrder(order.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['allOrders'] });
      onConfirmed();
    },
  });

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center gap-2 text-red-600">
            <AlertTriangle size={18} />
            <h2 className="text-base font-semibold">Void Order</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-gray-700">
            You are about to void order{' '}
            <span className="font-mono font-semibold">#{order.id.slice(0, 8).toUpperCase()}</span>.
            This will mark it as <span className="font-semibold">cancelled</span>.
          </p>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800 space-y-1">
            <p className="font-semibold flex items-center gap-1.5"><AlertTriangle size={14} /> Important Disclaimer</p>
            <p>Voiding this order will <strong>NOT</strong> automatically refund any wallet credit or points to the member.</p>
            <p>If a refund is required, you must process it manually through the Wallet or Points management tools.</p>
          </div>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 accent-red-600"
            />
            <span className="text-sm text-gray-700">
              I understand that no automatic refund will be issued. I will handle any credit or points refund manually.
            </span>
          </label>
        </div>

        <div className="px-6 pb-6 flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onClose} disabled={voidMutation.isPending}>
            Cancel
          </Button>
          <Button
            className="flex-1 bg-red-600 hover:bg-red-700 text-white"
            disabled={!agreed || voidMutation.isPending}
            onClick={() => voidMutation.mutate()}
          >
            {voidMutation.isPending ? 'Voiding…' : 'Void Order'}
          </Button>
        </div>

        {voidMutation.isError && (
          <p className="px-6 pb-4 text-xs text-red-500">
            {(voidMutation.error as Error)?.message ?? 'Failed to void order. Please try again.'}
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Receipt Modal ─────────────────────────────────────────────────────────────

function ReceiptModal({ order, projectName, variantLookup, onClose }: {
  order: Order;
  projectName: string;
  variantLookup: Map<string, MerchandiseVariantLookup>;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const currency = resolveOrderCurrency(order);
  const membershipNotes = parseMembershipNotes(order);

  function handlePrint() {
    const content = ref.current?.innerHTML;
    if (!content) return;
    const win = window.open('', '_blank', 'width=520,height=700');
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <title>Receipt – ${order.id.slice(0, 8).toUpperCase()}</title>
          <style>
            body { font-family: sans-serif; padding: 32px; color: #111; }
            h1 { font-size: 20px; margin: 0 0 4px; }
            .sub { color: #666; font-size: 13px; margin-bottom: 24px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; }
            th { text-align: left; color: #888; font-weight: normal; padding: 4px 0; border-bottom: 1px solid #eee; }
            td { padding: 6px 0; border-bottom: 1px solid #f5f5f5; }
            .total-row td { font-weight: 600; border-top: 2px solid #eee; border-bottom: none; padding-top: 10px; }
            .badge { display: inline-block; padding: 2px 10px; border-radius: 99px; font-size: 12px; background: #d1fae5; color: #065f46; }
          </style>
        </head>
        <body>${content}</body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
    win.close();
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-lg font-semibold">Receipt</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>

        {/* Printable area */}
        <div ref={ref} className="p-6 space-y-6">
          <div>
            <h1 className="text-lg font-bold text-gray-900">{projectName}</h1>
            <p className="text-sm text-gray-500">Order #{order.id.slice(0, 8).toUpperCase()}</p>
            <p className="text-xs text-gray-400 mt-0.5">{formatDt(order.createdAt)}</p>
          </div>

          {/* Status + payment method */}
          <div className="flex items-center gap-3">
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${ORDER_STATUS_STYLES[order.status] ?? 'bg-gray-100 text-gray-500'}`}>
              {order.status}
            </span>
            <span className="flex items-center gap-1 text-xs text-gray-500">
              {PAYMENT_ICONS[order.paymentMethod]} {order.paymentMethod}
            </span>
          </div>

          {/* Items */}
          {(order.items ?? []).length > 0 && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left text-xs text-gray-400 font-normal pb-2">Item</th>
                  <th className="text-right text-xs text-gray-400 font-normal pb-2">Qty</th>
                  <th className="text-right text-xs text-gray-400 font-normal pb-2">Unit</th>
                  <th className="text-right text-xs text-gray-400 font-normal pb-2">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {(order.items ?? []).map((item: OrderItem) => {
                  const display = resolveOrderItemDisplay(item, variantLookup);
                  return (
                  <tr key={item.id}>
                    <td className="py-2 text-gray-700">
                      <div className="font-medium">{display.name}</div>
                      {display.sku && <div className="text-[11px] text-gray-400">SKU: {display.sku}</div>}
                    </td>
                    <td className="py-2 text-right text-gray-600">{item.quantity}</td>
                    <td className="py-2 text-right text-gray-600">
                      {order.paymentMethod === 'points' ? `${item.pointsPrice} pts` : formatMoney(item.unitPrice, currency)}
                    </td>
                    <td className="py-2 text-right font-medium text-gray-800">
                      {order.paymentMethod === 'points'
                        ? `${item.pointsPrice * item.quantity} pts`
                        : formatMoney(item.totalPrice, currency)}
                    </td>
                  </tr>
                );})}
              </tbody>
              <tfoot>
                <tr className="border-t border-gray-200">
                  {order.discountAmount && order.discountAmount > 0 ? (
                    <>
                      <td colSpan={3} className="pt-3 text-sm text-gray-500">Subtotal</td>
                      <td className="pt-3 text-right text-gray-500">
                        {order.paymentMethod === 'points'
                          ? `${order.pointsAmount} pts`
                          : formatMoney((order.totalAmount + order.discountAmount), currency)}
                      </td>
                    </>
                  ) : (
                    <>
                      <td colSpan={3} className="pt-3 text-sm font-semibold text-gray-700">Total</td>
                      <td className="pt-3 text-right font-bold text-gray-900">
                        {order.paymentMethod === 'points'
                          ? `${order.pointsAmount} pts`
                          : formatMoney(order.totalAmount, currency)}
                      </td>
                    </>
                  )}
                </tr>
                {order.discountAmount && order.discountAmount > 0 && (
                  <tr>
                    <td colSpan={3} className="py-1 text-sm text-green-600">
                      Voucher discount{order.voucherCode ? ` (${order.voucherCode})` : ''}
                    </td>
                    <td className="py-1 text-right text-sm text-green-600">− {formatMoney(order.discountAmount, currency)}</td>
                  </tr>
                )}
                {order.discountAmount && order.discountAmount > 0 && (
                  <tr className="border-t border-gray-200">
                    <td colSpan={3} className="pt-2 text-sm font-semibold text-gray-700">Total</td>
                    <td className="pt-2 text-right font-bold text-gray-900">{formatMoney(order.totalAmount, currency)}</td>
                  </tr>
                )}
                {order.earnPointsAmount > 0 && (
                  <tr>
                    <td colSpan={3} className="pt-1 text-xs text-emerald-600">Points Earned</td>
                    <td className="pt-1 text-right text-xs font-semibold text-emerald-600">+{order.earnPointsAmount} pts</td>
                  </tr>
                )}
              </tfoot>
            </table>
          )}

          {order.paymentRef && (
            <p className="text-xs text-gray-400">Ref: {order.paymentRef}</p>
          )}

          {/* Membership period details */}
          {membershipNotes && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left text-xs text-gray-400 font-normal pb-2">Membership Renewal</th>
                  <th className="text-right text-xs text-gray-400 font-normal pb-2">
                    {membershipNotes.period ? membershipNotes.period.charAt(0).toUpperCase() + membershipNotes.period.slice(1) : ''}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 text-gray-700">
                <tr>
                  <td className="py-2">Renewed from</td>
                  <td className="py-2 text-right text-gray-600">
                    {membershipNotes.renewedFrom
                      ? new Date(membershipNotes.renewedFrom).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
                      : 'First renewal'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-semibold">Valid until</td>
                  <td className="py-2 text-right font-semibold text-gray-800">
                    {membershipNotes.renewedUntil
                      ? new Date(membershipNotes.renewedUntil).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
                      : '—'}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="border-t border-gray-200">
                  <td colSpan={2} className="pt-3 text-right font-bold text-gray-900">
                    {order.paymentMethod === 'points'
                      ? `${order.pointsAmount} pts`
                      : formatMoney(order.totalAmount, currency)}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        <div className="px-6 pb-6 flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onClose}>Close</Button>
          <Button className="flex-1 flex items-center justify-center gap-2" onClick={handlePrint}>
            <Printer size={14} /> Print / Save PDF
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Order Row ────────────────────────────────────────────────────────────────

function OrderRow({ order, projectName, variantLookup, isAdmin }: { order: Order; projectName: string; variantLookup: Map<string, MerchandiseVariantLookup>; isAdmin?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [showVoid, setShowVoid] = useState(false);
  const currency = resolveOrderCurrency(order);
  const membershipNotes = parseMembershipNotes(order);
  const canVoid = isAdmin && order.status !== 'cancelled' && order.status !== 'refunded';

  return (
    <>
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <div
          className="flex items-center gap-3 p-4 cursor-pointer hover:bg-gray-50 transition-colors"
          onClick={() => setExpanded((v) => !v)}
        >
          {/* Left: order info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs text-gray-500">#{order.id.slice(0, 8).toUpperCase()}</span>
              {ORDER_TYPE_BADGE[order.orderType] && (
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${ORDER_TYPE_BADGE[order.orderType].className}`}>
                  {ORDER_TYPE_BADGE[order.orderType].label}
                </span>
              )}
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${ORDER_STATUS_STYLES[order.status] ?? 'bg-gray-100 text-gray-500'}`}>
                {order.status}
              </span>
              <span className="flex items-center gap-1 text-xs text-gray-400">
                {PAYMENT_ICONS[order.paymentMethod]}
                {paymentLabel(order)}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">{formatDt(order.createdAt)}</p>
          </div>

          {/* Right: receipt + expand */}
          <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setShowReceipt(true)}
              className="flex items-center gap-1 text-xs text-[#3b5bdb] hover:text-[#2f4ac0] px-2 py-1 rounded-lg hover:bg-[#eef2ff] transition-colors"
            >
              <Printer size={12} /> Receipt
            </button>
            {canVoid && (
              <button
                onClick={() => setShowVoid(true)}
                className="flex items-center gap-1 text-xs text-red-500 hover:text-red-700 px-2 py-1 rounded-lg hover:bg-red-50 transition-colors"
              >
                Void
              </button>
            )}
          </div>
          <div className="text-gray-400">
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
        </div>

        {/* Expanded items */}
        {expanded && (order.items ?? []).length > 0 && (
          <div className="border-t border-gray-50 px-4 py-3">
            <table className="w-full text-xs text-gray-600">
              <thead>
                <tr className="text-gray-400">
                  <th className="text-left font-normal pb-1">Item</th>
                  <th className="text-right font-normal pb-1">Qty</th>
                  <th className="text-right font-normal pb-1">Unit</th>
                  <th className="text-right font-normal pb-1">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {(order.items ?? []).map((item: OrderItem) => {
                  const display = resolveOrderItemDisplay(item, variantLookup);
                  return (
                  <tr key={item.id}>
                    <td className="py-1.5">
                      <div>{display.name}</div>
                      {display.sku && <div className="text-[11px] text-gray-400">SKU: {display.sku}</div>}
                    </td>
                    <td className="py-1.5 text-right">{item.quantity}</td>
                    <td className="py-1.5 text-right">
                      {order.paymentMethod === 'points' ? `${item.pointsPrice} pts` : formatMoney(item.unitPrice, currency)}
                    </td>
                    <td className="py-1.5 text-right font-medium">
                      {order.paymentMethod === 'points'
                        ? `${item.pointsPrice * item.quantity} pts`
                        : formatMoney(item.totalPrice, currency)}
                    </td>
                  </tr>
                );})}
              </tbody>
            </table>
          </div>
        )}
        {expanded && (order.items ?? []).length === 0 && !membershipNotes && (
          <div className="border-t border-gray-50 px-4 py-3 text-xs text-gray-400">No item details available.</div>
        )}
        {expanded && membershipNotes && (
          <div className="border-t border-gray-50 px-4 py-3">
            <table className="w-full text-xs text-gray-600">
              <tbody className="divide-y divide-gray-50">
                <tr>
                  <td className="py-1.5 text-gray-400">Period</td>
                  <td className="py-1.5 text-right capitalize">{membershipNotes.period ?? '—'}</td>
                </tr>
                <tr>
                  <td className="py-1.5 text-gray-400">Renewed from</td>
                  <td className="py-1.5 text-right">
                    {membershipNotes.renewedFrom
                      ? new Date(membershipNotes.renewedFrom).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
                      : 'First renewal'}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 font-semibold text-gray-700">Valid until</td>
                  <td className="py-1.5 text-right font-semibold text-gray-800">
                    {membershipNotes.renewedUntil
                      ? new Date(membershipNotes.renewedUntil).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
                      : '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showReceipt && (
        <ReceiptModal order={order} projectName={projectName} variantLookup={variantLookup} onClose={() => setShowReceipt(false)} />
      )}
      {showVoid && (
        <VoidConfirmModal order={order} onClose={() => setShowVoid(false)} onConfirmed={() => setShowVoid(false)} />
      )}
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function OrdersPage() {
  const { activeMemberRole, activeProject } = useProject();
  const isAdmin = activeMemberRole === 'project_admin' || activeMemberRole === 'admin';

  const [viewAll, setViewAll] = useState(false);
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const size = 20;

  const myOrdersQuery = useQuery({
    queryKey: ['myOrders', page],
    queryFn: () => getMyOrders({ page, size }),
    enabled: !viewAll,
  });

  const allOrdersQuery = useQuery({
    queryKey: ['allOrders', page],
    queryFn: () => getAllOrders({ page, size }),
    enabled: viewAll && isAdmin,
  });

  const merchProductsQuery = useQuery({
    queryKey: ['orders-merch-products'],
    queryFn: () => listMerchandiseProducts({ page: 1, size: 200 }),
  });

  const activeQuery = viewAll ? allOrdersQuery : myOrdersQuery;
  const rawOrders: Order[] = activeQuery.data?.data ?? [];
  const orders: Order[] = useMemo(() => {
    if (!viewAll) return rawOrders;
    let result = rawOrders;
    if (searchText.trim()) {
      const q = searchText.trim().toLowerCase();
      result = result.filter((o) =>
        o.id.toLowerCase().startsWith(q) ||
        o.paymentRef.toLowerCase().includes(q)
      );
    }
    if (typeFilter !== 'all') result = result.filter((o) => o.orderType === typeFilter);
    if (statusFilter !== 'all') result = result.filter((o) => o.status === statusFilter);
    return result;
  }, [rawOrders, viewAll, searchText, typeFilter, statusFilter]);
  const total: number = activeQuery.data?.total ?? 0;
  const totalPages = Math.ceil(total / size);
  const projectName = activeProject?.name ?? 'Lai Lai Kopitiam';
  const variantLookup = useMemo(() => {
    const map = new Map<string, MerchandiseVariantLookup>();
    for (const p of merchProductsQuery.data?.data ?? []) {
      for (const v of p.variants ?? []) {
        map.set(v.id, {
          productTitle: p.title,
          variantName: v.name,
          sku: v.sku,
        });
      }
    }
    return map;
  }, [merchProductsQuery.data]);

  function switchView(all: boolean) {
    setViewAll(all);
    setPage(1);
    setSearchText('');
    setTypeFilter('all');
    setStatusFilter('all');
  }

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-[#eef2ff] rounded-xl">
            <ShoppingBag size={20} className="text-[#3b5bdb]" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Orders</h1>
            <p className="text-sm text-gray-500">{viewAll ? 'All association orders' : 'Your purchase history'}</p>
          </div>
        </div>

        {/* Admin toggle */}
        {isAdmin && (
          <div className="flex bg-gray-100 rounded-xl p-1 gap-1">
            <button
              onClick={() => switchView(false)}
              className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-all ${!viewAll ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              My Orders
            </button>
            <button
              onClick={() => switchView(true)}
              className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-all ${viewAll ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              All Orders
            </button>
          </div>
        )}
      </div>

      {/* Admin search & filter bar */}
      {viewAll && isAdmin && (
        <div className="space-y-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search by order ID or payment ref…"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/30"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {(['all', 'membership', 'event_ticket', 'merchandise'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1 text-xs rounded-full font-medium transition-all ${
                  typeFilter === t
                    ? 'bg-[#3b5bdb] text-white'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                }`}
              >
                {t === 'all' ? 'All Types' : (ORDER_TYPE_BADGE[t]?.label ?? t)}
              </button>
            ))}
            <span className="w-px bg-gray-200 self-stretch" />
            {(['all', 'paid', 'pending', 'failed', 'refunded', 'cancelled'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 text-xs rounded-full font-medium transition-all ${
                  statusFilter === s
                    ? 'bg-gray-700 text-white'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                }`}
              >
                {s === 'all' ? 'All Status' : s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Content */}
      {activeQuery.isLoading ? (
        <div className="text-center py-10 text-gray-400">Loading orders…</div>
      ) : orders.length === 0 ? (
        <div className="text-center py-14 text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
          <ShoppingBag size={36} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium text-gray-500">No orders yet</p>
          <p className="text-sm mt-1">
            {viewAll ? 'No orders have been made in this association.' : "You haven't purchased anything yet."}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {orders.map((order) => (
              <OrderRow key={order.id} order={order} projectName={projectName} variantLookup={variantLookup} isAdmin={viewAll && isAdmin} />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-sm text-gray-500">
              <span>Page {page} of {totalPages} · {total} orders</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Prev
                </Button>
                <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
