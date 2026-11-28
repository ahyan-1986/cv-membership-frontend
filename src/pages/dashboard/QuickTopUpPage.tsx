import { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  Zap, Phone, Search, X, CheckCircle2, AlertCircle, User, Wallet,
  ArrowDownLeft, ArrowUpRight, Loader2, RefreshCw, ShieldCheck, ChevronRight, Sparkles,
  Layers, Plus, Minus, MessageCircle,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useProject } from '@/contexts/ProjectContext';
import { creditApi, type CustomerLookupResponse } from '@/api/credit';
import { spinApi, type TopUpTier } from '@/api/spin';
import InteractiveSpinWheelModal from '@/components/spin/InteractiveSpinWheelModal';
import PhoneInputWithPrefix from '@/components/ui/PhoneInputWithPrefix';

// ─── Quick amount presets ──────────────────────────────────────────────────────
const TOPUP_PRESETS = [10, 50, 100, 200, 300, 500, 1000];
const SPEND_PRESETS = [5, 10, 20, 50];

// ─── Number pad keys ──────────────────────────────────────────────────────────
function NumPad({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const keys = ['1','2','3','4','5','6','7','8','9','.','0','⌫'];
  const press = (k: string) => {
    if (disabled) return;
    if (k === '⌫') { onChange(value.slice(0, -1)); return; }
    if (k === '.' && value.includes('.')) return;
    if (value === '0' && k !== '.') { onChange(k); return; }
    onChange(value + k);
  };
  return (
    <div className="grid grid-cols-3 gap-2">
      {keys.map(k => (
        <button
          key={k}
          onClick={() => press(k)}
          disabled={disabled}
          className={`h-14 rounded-xl text-xl font-bold transition-all active:scale-95 select-none
            ${k === '⌫'
              ? 'bg-red-100 text-red-500 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-400'
              : 'bg-[var(--hover-bg)] text-[var(--text-1)] hover:bg-[var(--border-default)] hover:scale-[1.02]'
            }
            ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
          `}
        >
          {k}
        </button>
      ))}
    </div>
  );
}

// ─── Receipt overlay ──────────────────────────────────────────────────────────
function ReceiptOverlay({ result, customer, onDone }: {
  result: {
    amount: number;
    type: 'topup' | 'spend';
    newBalance: number;
    spinsEarned?: number;
    topUpTierId?: string;
    packageName?: string;
    quantity?: number;
  };
  customer: CustomerLookupResponse;
  onDone: () => void;
}) {
  const [showSpinModal, setShowSpinModal] = useState(false);
  const [sendingReceiptWa, setSendingReceiptWa] = useState(false);
  const [receiptWaSent, setReceiptWaSent] = useState(false);
  const { toast } = useToast();
  const isTopup = result.type === 'topup';

  const handleSendReceiptWa = async () => {
    try {
      setSendingReceiptWa(true);
      await creditApi.resendBalanceWhatsApp({ phone: customer.phone, memberId: customer.memberId });
      setReceiptWaSent(true);
      toast(`Balance notification sent to ${customer.phone}!`, 'success');
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || err?.message || 'Failed to send WhatsApp message.';
      toast(msg, 'error');
    } finally {
      setSendingReceiptWa(false);
    }
  };

  if (showSpinModal) {
    return (
      <InteractiveSpinWheelModal
        phone={customer.phone}
        customerName={`${customer.firstName || ''} ${customer.lastName || ''}`.trim()}
        topUpAmount={result.amount}
        topUpTierId={result.topUpTierId}
        packageName={result.packageName}
        initialTickets={result.spinsEarned}
        onClose={onDone}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-[var(--bg-surface)] rounded-3xl shadow-2xl overflow-hidden animate-slide-in-right">
        {/* Header */}
        <div className={`p-6 text-white text-center ${isTopup ? 'bg-emerald-500' : 'bg-[var(--brand-hex)]'}`}>
          <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 size={32} className="text-white" />
          </div>
          <p className="text-sm font-semibold uppercase tracking-widest opacity-80 mb-1">
            {isTopup ? 'Top-Up Successful' : 'Redemption Successful'}
          </p>
          <p className="text-4xl font-black">RM {result.amount.toFixed(2)}</p>
          {result.packageName && (
            <p className="text-xs font-semibold opacity-90 mt-1">
              {result.packageName} {result.quantity && result.quantity > 1 ? `× ${result.quantity}` : ''}
            </p>
          )}
        </div>
        {/* Details */}
        <div className="p-6 space-y-3">
          <div className="flex justify-between items-center py-2 border-b border-[var(--border-subtle)]">
            <span className="text-sm text-[var(--text-4)]">Customer</span>
            <span className="text-sm font-bold text-[var(--text-1)]">{customer.firstName} {customer.lastName}</span>
          </div>
          <div className="flex justify-between items-center py-2 border-b border-[var(--border-subtle)]">
            <span className="text-sm text-[var(--text-4)]">Phone</span>
            <span className="text-sm font-mono text-[var(--text-2)]">{customer.phone}</span>
          </div>
          <div className="flex justify-between items-center py-2 border-b border-[var(--border-subtle)]">
            <span className="text-sm text-[var(--text-4)]">New Balance</span>
            <span className="text-lg font-black text-[var(--brand-hex)]">RM {result.newBalance.toFixed(2)}</span>
          </div>

          <button
            type="button"
            onClick={handleSendReceiptWa}
            disabled={sendingReceiptWa || receiptWaSent}
            className="w-full py-2.5 px-3 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-emerald-200 disabled:opacity-60"
          >
            {sendingReceiptWa ? (
              <Loader2 size={13} className="animate-spin" />
            ) : receiptWaSent ? (
              <CheckCircle2 size={13} className="text-emerald-600" />
            ) : (
              <MessageCircle size={13} />
            )}
            <span>{receiptWaSent ? 'Balance Sent via WhatsApp' : 'Send Balance via WhatsApp'}</span>
          </button>

          {isTopup && (result.spinsEarned ?? 0) > 0 && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-amber-500 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-amber-900 leading-tight">
                    🎟️ {result.spinsEarned} Lucky Draw Ticket{result.spinsEarned === 1 ? '' : 's'} Earned!
                  </p>
                  <p className="text-[11px] text-amber-700">
                    Pool: <span className="font-bold">{result.packageName || 'Standard Pool'}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowSpinModal(true)}
                className="px-3 py-1.5 bg-amber-500 text-white rounded-xl text-xs font-bold hover:bg-amber-600 cursor-pointer shrink-0 shadow-xs"
              >
                Spin Now
              </button>
            </div>
          )}

          <button
            onClick={() => {
              if (isTopup && (result.spinsEarned ?? 0) > 0) {
                setShowSpinModal(true);
              } else {
                onDone();
              }
            }}
            className={`w-full py-3.5 rounded-2xl font-bold text-base transition-colors mt-2 cursor-pointer ${
              isTopup && (result.spinsEarned ?? 0) > 0
                ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-md'
                : 'bg-[var(--brand-hex)] hover:bg-[var(--brand-dark-hex)] text-white'
            }`}
          >
            {isTopup && (result.spinsEarned ?? 0) > 0
              ? `🎰 Spin ${result.packageName || ''} Wheel Now`
              : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Confirmation Modal ──────────────────────────────────────────────────────
function ActionConfirmationModal({
  mode,
  customer,
  amount,
  selectedPackage,
  quantity,
  isCustomAmount,
  isProcessing,
  onCancel,
  onConfirm,
}: {
  mode: 'topup' | 'spend';
  customer: CustomerLookupResponse;
  amount: number;
  selectedPackage: TopUpTier | null;
  quantity: number;
  isCustomAmount: boolean;
  isProcessing: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const isTopup = mode === 'topup';
  const isPackage = isTopup && !isCustomAmount && !!selectedPackage;
  const packagePrice = selectedPackage?.minTopUp ?? 0;
  const totalTopUp = isPackage ? (packagePrice * quantity) : amount;
  const bonusCredits = isPackage ? ((selectedPackage?.cashBonus ?? 0) * quantity) : 0;
  const currentBalance = customer.creditBalance ?? 0;
  const estimatedNewBalance = isTopup
    ? currentBalance + totalTopUp + bonusCredits
    : Math.max(0, currentBalance - amount);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in"
      onClick={() => !isProcessing && onCancel()}
    >
      <div
        className="w-full max-w-md bg-[var(--bg-surface)] rounded-3xl shadow-2xl overflow-hidden border border-[var(--border-subtle)] animate-scale-up"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`p-5 text-white flex items-center justify-between shadow-md ${
          isTopup
            ? 'bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500'
            : 'bg-gradient-to-r from-red-600 via-rose-600 to-orange-500'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur-xs shadow-xs">
              {isTopup ? <ArrowDownLeft size={22} className="text-white" /> : <ArrowUpRight size={22} className="text-white" />}
            </div>
            <div>
              <h3 className="font-black text-lg leading-tight">
                {isTopup ? 'Confirm Top-Up' : 'Confirm Credit Redemption'}
              </h3>
              <p className="text-xs text-white/80 font-medium">
                {isTopup ? 'Verify details before crediting account' : 'Verify deduction before debiting account'}
              </p>
            </div>
          </div>
          {!isProcessing && (
            <button
              onClick={onCancel}
              className="p-2 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Customer Card */}
          <div className="p-3.5 rounded-2xl bg-[var(--hover-bg)] border border-[var(--border-subtle)] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand text-white font-bold flex items-center justify-center text-sm shadow-xs">
                {(customer.firstName?.[0] ?? '?').toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-bold text-[var(--text-1)]">
                  {customer.firstName} {customer.lastName ?? ''}
                </p>
                <p className="text-xs text-[var(--text-4)] font-mono">{customer.phone}</p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-[var(--text-4)] block uppercase font-bold tracking-wider">Current Balance</span>
              <span className="text-sm font-black text-[var(--text-1)]">
                RM {currentBalance.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Transaction Summary */}
          <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2.5 text-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)] mb-1">
              Transaction Breakdown
            </p>

            {isTopup ? (
              <>
                {isPackage ? (
                  <>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-[var(--text-4)]">Package</span>
                      <span className="font-bold text-[var(--text-1)]">{selectedPackage.label} (RM {packagePrice.toFixed(2)})</span>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-[var(--text-4)]">Quantity</span>
                      <span className="font-bold text-[var(--text-1)]">× {quantity}</span>
                    </div>
                    {bonusCredits > 0 && (
                      <div className="flex justify-between items-center text-xs text-emerald-600 font-bold">
                        <span>Cash Bonus Credit</span>
                        <span>+ RM {bonusCredits.toFixed(2)}</span>
                      </div>
                    )}
                    {selectedPackage.earnsSpin && (
                      <div className="flex justify-between items-center text-xs text-amber-600 font-bold">
                        <span>Lucky Draw Tickets</span>
                        <span>🎟️ {quantity}x ({selectedPackage.label} Pool)</span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-[var(--text-4)]">Top-Up Type</span>
                    <span className="font-bold text-[var(--text-1)]">Custom Amount</span>
                  </div>
                )}

                <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-between items-center">
                  <span className="font-bold text-[var(--text-2)]">Amount to Pay</span>
                  <span className="text-2xl font-black text-emerald-600">RM {totalTopUp.toFixed(2)}</span>
                </div>

                <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-between items-center text-xs">
                  <span className="text-[var(--text-4)]">Estimated New Balance</span>
                  <span className="font-black text-base text-[var(--text-1)]">RM {estimatedNewBalance.toFixed(2)}</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-[var(--text-4)]">Type</span>
                  <span className="font-bold text-[var(--text-1)]">Counter Credit Redemption</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-[var(--text-4)]">Security PIN</span>
                  <span className="font-bold text-emerald-600 flex items-center gap-1">
                    <ShieldCheck size={14} /> Verified
                  </span>
                </div>

                <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-between items-center">
                  <span className="font-bold text-[var(--text-2)]">Redeem / Deduct</span>
                  <span className="text-2xl font-black text-red-600">- RM {amount.toFixed(2)}</span>
                </div>

                <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-between items-center text-xs">
                  <span className="text-[var(--text-4)]">Remaining Balance</span>
                  <span className="font-black text-base text-[var(--text-1)]">RM {estimatedNewBalance.toFixed(2)}</span>
                </div>
              </>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={isProcessing}
              className="flex-1 py-3.5 px-4 rounded-2xl border border-[var(--border-default)] text-[var(--text-2)] font-bold text-sm hover:bg-[var(--hover-bg)] transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isProcessing}
              className={`flex-1 py-3.5 px-4 rounded-2xl font-black text-sm text-white transition-all shadow-lg cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 transform active:scale-95 ${
                isTopup
                  ? 'bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/25'
                  : 'bg-red-600 hover:bg-red-700 shadow-red-600/25'
              }`}
            >
              {isProcessing ? (
                <Loader2 size={18} className="animate-spin" />
              ) : isTopup ? (
                <CheckCircle2 size={18} />
              ) : (
                <ShieldCheck size={18} />
              )}
              {isTopup ? 'Confirm Top-Up' : 'Confirm Redeem'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function QuickTopUpPage() {
  const { activeProject } = useProject();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  const [phone, setPhone] = useState('');
  const [customer, setCustomer] = useState<CustomerLookupResponse | null>(null);
  const [searchResults, setSearchResults] = useState<CustomerLookupResponse[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);

  const [mode, setMode] = useState<'topup' | 'spend'>('topup');
  const [amount, setAmount] = useState('');
  const [pin, setPin] = useState('');
  const [pinStep, setPinStep] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [receipt, setReceipt] = useState<{
    amount: number;
    type: 'topup' | 'spend';
    newBalance: number;
    spinsEarned?: number;
    topUpTierId?: string;
    packageName?: string;
    quantity?: number;
  } | null>(null);

  // Package-based Lucky Draw Top-Up State
  const { data: tiersData } = useQuery({
    queryKey: ['spin-tiers', activeProject?.id],
    queryFn: () => spinApi.listTopUpTiers(),
    enabled: !!activeProject,
  });
  const packages: TopUpTier[] = ((tiersData?.data as any)?.data ?? (tiersData?.data as any) ?? [])
    .filter((t: TopUpTier) => t.isActive);

  const [selectedPackage, setSelectedPackage] = useState<TopUpTier | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [isCustomAmount, setIsCustomAmount] = useState<boolean>(false);

  const [sendingBalance, setSendingBalance] = useState(false);

  const handleSendBalanceWhatsApp = async (phone: string, memberId?: string) => {
    try {
      setSendingBalance(true);
      await creditApi.resendBalanceWhatsApp({ phone, memberId });
      toast(`Account balance WhatsApp message sent to ${phone}!`, 'success');
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || err?.message || 'Failed to send WhatsApp message.';
      toast(msg, 'error');
    } finally {
      setSendingBalance(false);
    }
  };

  // Auto-select first active package when packages load
  useEffect(() => {
    if (packages.length > 0 && !selectedPackage) {
      setSelectedPackage(packages[0]);
    }
  }, [packages, selectedPackage]);

  const phoneRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Preload customer if passed from customer registration screen
  useEffect(() => {
    const stateCustomer = (location.state as any)?.customer as CustomerLookupResponse | undefined;
    const statePhone = (location.state as any)?.phone || searchParams.get('phone');

    if (stateCustomer) {
      setCustomer(stateCustomer);
      setPhone(stateCustomer.phone);
      setShowDropdown(false);
      setLookupError('');
    } else if (statePhone) {
      const p = statePhone.trim();
      setPhone(p);
      setLookupLoading(true);
      creditApi.lookupCustomer(p)
        .then((res) => {
          const data = (res.data as any)?.data ?? res.data;
          setCustomer(data);
          setShowDropdown(false);
          setLookupError('');
        })
        .catch(() => {})
        .finally(() => setLookupLoading(false));
    } else {
      phoneRef.current?.focus();
    }
  }, [location.state, searchParams]);

  // Live search when typing 3+ digits
  useEffect(() => {
    const trimmed = phone.trim();
    if (trimmed.length < 3) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await creditApi.searchCustomers(trimmed);
        const list = (res.data as any)?.data ?? res.data ?? [];
        setSearchResults(Array.isArray(list) ? list : []);
        setShowDropdown(true);
      } catch {
        setSearchResults([]);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [phone]);

  const selectCustomer = (cust: CustomerLookupResponse) => {
    setCustomer(cust);
    setPhone(cust.phone);
    setShowDropdown(false);
    setLookupError('');
  };

  // Reset everything when starting fresh
  const resetAll = () => {
    setPhone('');
    setCustomer(null);
    setSearchResults([]);
    setShowDropdown(false);
    setLookupError('');
    setAmount('');
    setPin('');
    setPinStep(false);
    setShowConfirmModal(false);
    setReceipt(null);
    setQuantity(1);
    setIsCustomAmount(false);
    if (packages.length > 0) {
      setSelectedPackage(packages[0]);
    }
    setTimeout(() => phoneRef.current?.focus(), 100);
  };

  const handleLookup = async () => {
    if (!phone.trim()) return;
    setLookupLoading(true);
    setLookupError('');
    setShowDropdown(false);
    try {
      const res = await creditApi.lookupCustomer(phone.trim());
      const data = (res.data as any)?.data ?? res.data;
      setCustomer(data);
    } catch (err: any) {
      if (searchResults.length > 0) {
        selectCustomer(searchResults[0]);
      } else {
        const msg = err?.response?.data?.detail ?? err?.response?.data?.message ?? 'Customer not found.';
        setLookupError(msg);
        setCustomer(null);
      }
    } finally {
      setLookupLoading(false);
    }
  };

  const topupMutation = useMutation({
    mutationFn: () => {
      if (!isCustomAmount && selectedPackage) {
        return creditApi.topUp({
          phone: customer!.phone,
          topUpTierId: selectedPackage.id,
          quantity,
          amount: selectedPackage.minTopUp * quantity,
        });
      }
      return creditApi.topUp({ phone: customer!.phone, amount: parseFloat(amount) });
    },
    onSuccess: (res) => {
      setShowConfirmModal(false);
      const data = (res.data as any)?.data ?? res.data;
      const finalAmount = (!isCustomAmount && selectedPackage)
        ? (selectedPackage.minTopUp * quantity)
        : parseFloat(amount);

      setReceipt({
        amount: finalAmount,
        type: 'topup',
        newBalance: data?.newBalance ?? 0,
        spinsEarned: data?.spinsEarned ?? 0,
        topUpTierId: selectedPackage?.id,
        packageName: selectedPackage?.label,
        quantity: (!isCustomAmount && selectedPackage) ? quantity : 1,
      });
    },
    onError: (err: any) => {
      setShowConfirmModal(false);
      setLookupError(err?.response?.data?.detail ?? 'Top-up failed. Please try again.');
    },
  });

  const spendMutation = useMutation({
    mutationFn: () => creditApi.spend({ phone: customer!.phone, amount: parseFloat(amount), securityPin: pin }),
    onSuccess: (res) => {
      setShowConfirmModal(false);
      const data = (res.data as any)?.data ?? res.data;
      setReceipt({ amount: parseFloat(amount), type: 'spend', newBalance: data?.newBalance ?? 0 });
      setPinStep(false);
      setPin('');
    },
    onError: (err: any) => {
      setShowConfirmModal(false);
      const msg = err?.response?.data?.error ?? err?.response?.data?.detail ?? err?.response?.data?.message ?? 'Spend failed. Verify PIN & balance.';
      setLookupError(msg);
      setPin('');
    },
  });

  const calculatedTopUpAmount = (!isCustomAmount && selectedPackage)
    ? (selectedPackage.minTopUp * quantity)
    : (parseFloat(amount) || 0);

  const amountNum = mode === 'topup' ? calculatedTopUpAmount : (parseFloat(amount) || 0);
  const canProceed = customer && (mode === 'topup' ? (!isCustomAmount ? !!selectedPackage && quantity > 0 : amountNum > 0) : amountNum > 0);

  const handleAction = () => {
    if (!canProceed) return;
    if (mode === 'topup') {
      setShowConfirmModal(true);
    } else {
      if (!pinStep) {
        if (amountNum > (customer?.creditBalance ?? 0)) {
          setLookupError(`Insufficient balance. Current balance is RM ${(customer?.creditBalance ?? 0).toFixed(2)}.`);
          return;
        }
        setLookupError('');
        setPinStep(true);
      } else {
        if (pin.length < 4) {
          setLookupError('Security PIN must be at least 4 digits.');
          return;
        }
        setLookupError('');
        setShowConfirmModal(true);
      }
    }
  };

  const isProcessing = topupMutation.isPending || spendMutation.isPending;

  return (
    <div className="min-h-screen bg-[var(--bg-page)] p-4 lg:p-6">
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-brand flex items-center justify-center shrink-0">
          <Zap size={20} className="text-white" />
        </div>
        <div>
          <h1 className="text-xl font-black text-[var(--text-1)]">Quick Top-Up & Redeem</h1>
          <p className="text-xs text-[var(--text-4)]">Cashier credit terminal</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl mx-auto">
        {/* Left: Customer lookup */}
        <div className="space-y-4">
          {/* Phone lookup */}
          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 shadow-sm relative">
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--text-4)] mb-3">Customer Lookup</p>
            <div className="flex gap-2 items-center">
              <div className="flex-1 relative">
                <PhoneInputWithPrefix
                  value={phone}
                  onChange={v => { setPhone(v); if (customer) setCustomer(null); }}
                  placeholder="Type 3+ digits of phone number..."
                />

                {/* Autocomplete Dropdown */}
                {showDropdown && searchResults.length > 0 && (
                  <div
                    ref={dropdownRef}
                    className="absolute left-0 right-0 top-full mt-2 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl shadow-xl z-50 max-h-60 overflow-y-auto divide-y divide-[var(--border-subtle)]"
                  >
                    {searchResults.map((cust) => (
                      <button
                        key={cust.id || cust.phone}
                        onClick={() => selectCustomer(cust)}
                        className="w-full p-3 text-left hover:bg-[var(--hover-bg)] flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-brand text-white font-bold flex items-center justify-center text-xs">
                            {(cust.firstName?.[0] ?? '?').toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-[var(--text-1)]">
                              {cust.firstName} {cust.lastName ?? ''}
                            </p>
                            <p className="text-xs text-[var(--text-4)] font-mono">{cust.phone}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-bold text-[var(--brand-hex)] block">
                            RM {(cust.creditBalance ?? 0).toFixed(2)}
                          </span>
                          <span className="text-[10px] text-[var(--text-4)]">Select</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                onClick={handleLookup}
                disabled={!phone.trim() || lookupLoading}
                className="px-4 py-2.5 rounded-xl bg-brand text-white font-bold flex items-center gap-1.5 hover:bg-brand-600 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
              >
                {lookupLoading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
              </button>
            </div>

            {lookupError && (
              <div className="mt-3 flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
                <AlertCircle size={14} className="shrink-0" />
                {lookupError}
              </div>
            )}
          </div>

          {/* Customer card */}
          {customer ? (
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--brand-hex)]/30 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
                  <div className="w-12 h-12 rounded-xl bg-brand flex items-center justify-center text-white text-lg font-black shrink-0">
                    {(customer.firstName?.[0] ?? '?').toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[var(--text-1)] text-base truncate">
                      {customer.gender ? `${customer.gender} ` : ''}{customer.firstName} {customer.lastName ?? ''}
                    </p>
                    <p className="text-xs text-[var(--text-4)] font-mono">{customer.phone}</p>
                  </div>
                </div>
                <button
                  onClick={resetAll}
                  className="p-2 rounded-lg hover:bg-[var(--hover-bg)] text-[var(--text-4)] cursor-pointer"
                  title="Clear & search again"
                >
                  <RefreshCw size={16} />
                </button>
              </div>
              {/* Balance */}
              <div className="rounded-xl bg-gradient-to-br from-[var(--brand-hex)] to-[var(--brand-dark-hex)] p-4 text-white">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest opacity-70 mb-1">Current Balance</p>
                    <p className="text-3xl font-black">RM {(customer.creditBalance ?? 0).toFixed(2)}</p>
                  </div>
                  <button
                    onClick={() => handleSendBalanceWhatsApp(customer.phone, customer.memberId)}
                    disabled={sendingBalance}
                    title="Send current balance to customer via WhatsApp"
                    className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {sendingBalance ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <MessageCircle size={13} />
                    )}
                    <span>WhatsApp Balance</span>
                  </button>
                </div>
                <div className="flex gap-4 mt-3 text-xs opacity-70">
                  <span>↑ Topup: RM {(customer.totalTopup ?? 0).toFixed(2)}</span>
                  <span>↓ Spent: RM {(customer.totalSpend ?? 0).toFixed(2)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-8 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[var(--hover-bg)] flex items-center justify-center mx-auto mb-3">
                <User size={24} className="text-[var(--text-4)]" />
              </div>
              <p className="text-sm font-medium text-[var(--text-3)]">No customer selected</p>
              <p className="text-xs text-[var(--text-4)] mt-1">Search by phone number above</p>
            </div>
          )}

          {/* Mode toggle */}
          {customer && (
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-1.5 flex gap-1">
              {(['topup', 'spend'] as const).map(m => (
                <button
                  key={m}
                  onClick={() => { setMode(m); setAmount(''); setPinStep(false); setPin(''); setLookupError(''); }}
                  className={`flex-1 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    mode === m
                      ? m === 'topup'
                        ? 'bg-emerald-500 text-white shadow-sm'
                        : 'bg-[var(--brand-hex)] text-white shadow-sm'
                      : 'text-[var(--text-3)] hover:bg-[var(--hover-bg)]'
                  }`}
                >
                  {m === 'topup' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                  {m === 'topup' ? 'Top-Up' : 'Redeem'}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Amount + action */}
        <div className="space-y-4">
          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--text-4)] mb-4">
              {pinStep ? 'Enter Security PIN' : `Amount (RM)`}
            </p>

            {pinStep ? (
              /* PIN Entry */
              <div className="space-y-4">
                <div className="text-center py-4">
                  <ShieldCheck size={32} className="text-[var(--brand-hex)] mx-auto mb-2" />
                  <p className="text-sm text-[var(--text-3)] mb-3">Customer PIN verification required</p>
                  
                  {/* Hidden input to catch keyboard input */}
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={pin}
                    onChange={e => setPin(e.target.value.replace(/\D/g,''))}
                    onKeyDown={e => e.key === 'Enter' && pin.length >= 4 && handleAction()}
                    autoFocus
                    className="w-full text-center bg-transparent border border-[var(--border-default)] rounded-xl py-2 px-4 text-xl font-mono tracking-widest outline-none focus:border-[var(--brand-hex)] mb-3"
                    placeholder="Enter 4-6 digit PIN"
                  />

                  <div className="flex items-center justify-center gap-3">
                    {[0,1,2,3,4,5].map(i => (
                      <div
                        key={i}
                        className={`w-4 h-4 rounded-full transition-all ${
                          i < pin.length ? 'bg-[var(--brand-hex)] scale-110' : 'bg-[var(--border-default)]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((k, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        if (!k) return;
                        if (k === '⌫') { setPin(p => p.slice(0,-1)); return; }
                        if (pin.length < 6) setPin(p => p + k);
                      }}
                      disabled={!k}
                      className={`h-14 rounded-xl text-xl font-bold transition-all active:scale-95 select-none cursor-pointer
                        ${!k ? 'invisible' : k === '⌫'
                          ? 'bg-red-100 text-red-500 hover:bg-red-200'
                          : 'bg-[var(--hover-bg)] text-[var(--text-1)] hover:bg-[var(--border-default)]'
                        }`}
                    >
                      {k}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => { setPinStep(false); setPin(''); setLookupError(''); }}
                    className="flex-1 py-3 rounded-xl border border-[var(--border-default)] text-[var(--text-2)] font-bold text-sm hover:bg-[var(--hover-bg)] cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    onClick={handleAction}
                    disabled={pin.length < 4 || isProcessing}
                    className="flex-1 py-3 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm hover:bg-[var(--brand-dark-hex)] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isProcessing ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                    Confirm Redeem
                  </button>
                </div>
              </div>
            ) : mode === 'topup' && packages.length > 0 ? (
              /* Package-Based Top-Up Entry */
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide flex items-center gap-1.5">
                    <Layers size={14} className="text-emerald-500" /> Select Top-Up Package
                  </label>
                </div>

                {/* Package Grid */}
                <div className="grid grid-cols-2 gap-3">
                  {packages.map((pkg) => {
                    const isSelected = selectedPackage?.id === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setSelectedPackage(pkg)}
                        className={`p-3.5 rounded-2xl border-2 text-left transition-all relative overflow-hidden cursor-pointer ${
                          isSelected
                            ? 'border-emerald-500 bg-emerald-50/70 shadow-sm ring-2 ring-emerald-500/20'
                            : 'border-[var(--border-default)] hover:border-emerald-500/50 hover:bg-[var(--hover-bg)]'
                        }`}
                      >
                        {isSelected && (
                          <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[10px] font-bold">
                            ✓
                          </div>
                        )}
                        <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-4)]">{pkg.label}</p>
                        <p className="text-2xl font-black text-[var(--text-1)] mt-0.5">RM {pkg.minTopUp.toFixed(2)}</p>
                        <div className="mt-2 flex items-center gap-1 text-[11px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-lg w-fit border border-amber-200/60">
                          <Sparkles size={12} className="text-amber-500 shrink-0" />
                          <span>Draws {pkg.label} Pool</span>
                        </div>
                        {pkg.cashBonus > 0 && (
                          <p className="text-[10px] text-emerald-600 font-bold mt-1">+ RM {pkg.cashBonus.toFixed(2)} Bonus</p>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Quantity Stepper */}
                {selectedPackage && (
                  <div className="bg-[var(--hover-bg)] border border-[var(--border-subtle)] rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block">Quantity</span>
                        <span className="text-sm font-bold text-[var(--text-2)]">{selectedPackage.label}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setQuantity(q => Math.max(1, q - 1))}
                          className="w-10 h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)] flex items-center justify-center font-black text-lg hover:bg-[var(--hover-bg)] active:scale-95 cursor-pointer shadow-xs"
                        >
                          <Minus size={16} />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={quantity}
                          onChange={e => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-14 h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)] text-center font-black text-lg outline-none focus:border-emerald-500"
                        />
                        <button
                          type="button"
                          onClick={() => setQuantity(q => q + 1)}
                          className="w-10 h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)] flex items-center justify-center font-black text-lg hover:bg-[var(--hover-bg)] active:scale-95 cursor-pointer shadow-xs"
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                    </div>

                    {/* Quick multiplier shortcuts */}
                    <div className="flex gap-2">
                      {[1, 2, 3, 5, 10].map(q => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => setQuantity(q)}
                          className={`flex-1 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                            quantity === q
                              ? 'bg-emerald-500 text-white border-emerald-500'
                              : 'border-[var(--border-subtle)] text-[var(--text-3)] hover:bg-[var(--bg-surface)]'
                          }`}
                        >
                          ×{q}
                        </button>
                      ))}
                    </div>

                    {/* Real-time calculation */}
                    <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
                      <div>
                        <span className="text-xs text-[var(--text-4)] block">Total Amount</span>
                        <span className="text-xl font-black text-emerald-600">RM {(selectedPackage.minTopUp * quantity).toFixed(2)}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-[var(--text-4)] block">Lucky Draw Tickets</span>
                        <span className="text-sm font-black text-amber-600">🎟️ {quantity}x ({selectedPackage.label} Pool)</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Confirm Button */}
                <button
                  onClick={handleAction}
                  disabled={!canProceed || isProcessing}
                  className="w-full py-4 rounded-2xl font-black text-base flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-40 bg-emerald-500 hover:bg-emerald-600 text-white shadow-md"
                >
                  {isProcessing ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <>
                      <ArrowDownLeft size={18} />
                      Top-Up RM {((selectedPackage?.minTopUp ?? 0) * quantity).toFixed(2)}
                      {selectedPackage ? ` (${quantity}x ${selectedPackage.label})` : ''}
                    </>
                  )}
                </button>
              </div>
            ) : (
              /* Spend / PIN Deduction Entry */
              <>

                {/* Big amount display */}
                <div className={`rounded-2xl p-5 mb-4 text-center ${
                  mode === 'topup' ? 'bg-emerald-50 border border-emerald-200' : 'bg-brand-bg border border-[var(--brand-hex)]/20'
                }`}>
                  <p className="text-xs text-[var(--text-4)] mb-1">Amount</p>
                  <p className={`text-5xl font-black ${mode === 'topup' ? 'text-emerald-600' : 'text-[var(--brand-hex)]'}`}>
                    RM {amount || '0'}
                  </p>
                </div>

                {/* Presets */}
                <div className="grid grid-cols-3 gap-2 mb-4">
                  {(mode === 'topup' ? TOPUP_PRESETS : SPEND_PRESETS).map(preset => (
                    <button
                      key={preset}
                      onClick={() => setAmount(String(preset))}
                      className={`py-2.5 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
                        amount === String(preset)
                          ? mode === 'topup'
                            ? 'bg-emerald-500 text-white border-emerald-500'
                            : 'bg-[var(--brand-hex)] text-white border-[var(--brand-hex)]'
                          : 'border-[var(--border-default)] text-[var(--text-2)] hover:border-[var(--brand-hex)]/50 hover:bg-[var(--hover-bg)]'
                      }`}
                    >
                      RM {preset}
                    </button>
                  ))}
                </div>

                <NumPad value={amount} onChange={setAmount} disabled={!customer} />

                <button
                  onClick={handleAction}
                  disabled={!canProceed || isProcessing}
                  className={`w-full mt-4 py-4 rounded-2xl font-black text-base flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-40
                    ${mode === 'topup'
                      ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
                      : 'bg-[var(--brand-hex)] hover:bg-[var(--brand-dark-hex)] text-white'
                    }`}
                >
                  {isProcessing ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : mode === 'topup' ? (
                    <><ArrowDownLeft size={18} /> Top-Up RM {amountNum.toFixed(2)}</>
                  ) : (
                    <><ArrowUpRight size={18} /> Redeem RM {amountNum.toFixed(2)}</>
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && customer && (
        <ActionConfirmationModal
          mode={mode}
          customer={customer}
          amount={amountNum}
          selectedPackage={selectedPackage}
          quantity={quantity}
          isCustomAmount={isCustomAmount}
          isProcessing={isProcessing}
          onCancel={() => setShowConfirmModal(false)}
          onConfirm={() => {
            if (mode === 'topup') {
              topupMutation.mutate();
            } else {
              spendMutation.mutate();
            }
          }}
        />
      )}

      {/* Receipt overlay */}
      {receipt && customer && (
        <ReceiptOverlay
          result={receipt}
          customer={customer}
          onDone={resetAll}
        />
      )}
    </div>
  );
}
