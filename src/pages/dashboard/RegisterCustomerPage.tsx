import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import {
  UserPlus,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Zap,
  RotateCcw,
  Sparkles,
  ArrowRight,
  User,
  Calendar,
  Mail,
  Lock,
} from 'lucide-react';
import { creditApi, type CustomerLookupResponse } from '@/api/credit';
import PhoneInputWithPrefix from '@/components/ui/PhoneInputWithPrefix';
import { useProject } from '@/contexts/ProjectContext';

export default function RegisterCustomerPage() {
  const navigate = useNavigate();
  const { activeProject } = useProject();

  const [salutation, setSalutation] = useState<'Mr.' | 'Ms.' | 'Mrs.' | ''>('Mr.');
  const [phone, setPhone] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [registered, setRegistered] = useState<CustomerLookupResponse | null>(null);

  const registerMutation = useMutation({
    mutationFn: () =>
      creditApi.registerCustomer({
        phone: phone.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim() || undefined,
        gender: salutation || undefined,
        email: email.trim() || undefined,
        dateOfBirth: dateOfBirth || undefined,
        securityPin: pin,
      }),
    onSuccess: (res) => {
      const data = (res.data as any)?.data ?? res.data;
      setRegistered(data);
      setError('');
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.detail ??
        err?.response?.data?.error ??
        err?.response?.data?.message ??
        'Registration failed. Please check the details and try again.';
      setError(msg);
    },
  });

  const canSubmit =
    phone.trim() &&
    firstName.trim() &&
    pin.length >= 4 &&
    pin === confirmPin &&
    !registerMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!phone.trim()) {
      setError('Phone number is required.');
      return;
    }
    if (!firstName.trim()) {
      setError('Customer name is required.');
      return;
    }
    if (pin.length < 4) {
      setError('Security PIN must be at least 4 digits.');
      return;
    }
    if (pin !== confirmPin) {
      setError('PINs do not match. Please re-enter your Security PIN.');
      return;
    }
    registerMutation.mutate();
  };

  const handleReset = () => {
    setSalutation('Mr.');
    setPhone('');
    setFirstName('');
    setLastName('');
    setEmail('');
    setDateOfBirth('');
    setPin('');
    setConfirmPin('');
    setShowPin(false);
    setError('');
    setRegistered(null);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--brand-hex)]/10 text-[var(--brand-hex)] text-xs font-bold uppercase tracking-wide">
              Counter Service Terminal
            </span>
          </div>
          <h1 className="text-2xl font-black text-[var(--text-1)]">Customer Registration</h1>
          <p className="text-sm text-[var(--text-4)] mt-0.5">
            Register new membership account for{' '}
            <span className="font-semibold text-[var(--text-2)]">{activeProject?.name ?? 'Lai Lai Kopitiam'}</span>
          </p>
        </div>
      </div>

      {registered ? (
        /* Success Screen */
        <div className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-subtle)] shadow-xl p-8 sm:p-12 text-center animate-fade-in space-y-8">
          <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-4xl shadow-inner animate-scale-up">
            <CheckCircle2 size={44} className="text-emerald-500" />
          </div>

          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">Membership Created</span>
            <h2 className="text-3xl font-black text-[var(--text-1)] mt-1">Welcome to Lai Lai Kopitiam!</h2>
            <p className="text-sm text-[var(--text-4)] mt-1 max-w-md mx-auto">
              Account has been registered successfully. Member can now top up credits and enjoy promotional rewards.
            </p>
          </div>

          <div className="max-w-md mx-auto bg-[var(--hover-bg)] rounded-2xl p-6 space-y-3 text-left border border-[var(--border-subtle)]">
            <div className="flex justify-between items-center">
              <span className="text-xs text-[var(--text-4)] font-medium">Member Name</span>
              <span className="text-sm font-bold text-[var(--text-1)]">
                {registered.gender ? `${registered.gender} ` : ''}
                {registered.firstName} {registered.lastName ?? ''}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-xs text-[var(--text-4)] font-medium">Phone Number</span>
              <span className="text-sm font-mono font-bold text-[var(--text-2)]">{registered.phone}</span>
            </div>
            {registered.memberNo && (
              <div className="flex justify-between items-center">
                <span className="text-xs text-[var(--text-4)] font-medium">Member Code</span>
                <span className="text-sm font-mono font-bold text-[var(--brand-hex)]">{registered.memberNo}</span>
              </div>
            )}
            {registered.dateOfBirth && (
              <div className="flex justify-between items-center">
                <span className="text-xs text-[var(--text-4)] font-medium">Date of Birth</span>
                <span className="text-sm text-[var(--text-2)]">{registered.dateOfBirth}</span>
              </div>
            )}
            <div className="flex justify-between items-center pt-3 border-t border-[var(--border-subtle)]">
              <span className="text-xs text-[var(--text-4)] font-medium">Wallet Balance</span>
              <span className="text-xl font-black text-emerald-600">
                RM {(registered.creditBalance ?? registered.totalTopup ?? 0).toFixed(2)}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-md mx-auto pt-2">
            <button
              onClick={() =>
                navigate('/dashboard/quick-topup?phone=' + encodeURIComponent(registered.phone), {
                  state: { customer: registered, phone: registered.phone },
                })
              }
              className="w-full sm:flex-1 py-3.5 px-6 rounded-2xl bg-[var(--brand-hex)] hover:bg-[var(--brand-dark-hex)] text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Zap size={16} />
              Proceed to Top-Up
            </button>
            <button
              onClick={handleReset}
              className="w-full sm:flex-1 py-3.5 px-6 rounded-2xl border border-[var(--border-default)] hover:bg-[var(--hover-bg)] text-[var(--text-2)] font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw size={16} />
              Register Another
            </button>
          </div>
        </div>
      ) : (
        /* Registration Form */
        <form onSubmit={handleSubmit} className="space-y-6 animate-fade-in">
          {/* Section 1: Customer Profile */}
          <div className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-subtle)] shadow-sm p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-[var(--border-subtle)]">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold">
                <User size={20} />
              </div>
              <div>
                <h3 className="font-bold text-lg text-[var(--text-1)]">1. Customer Information</h3>
                <p className="text-xs text-[var(--text-4)]">Enter basic customer contact details</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              {/* Salutation */}
              <div className="sm:col-span-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-4)] mb-2">
                  Title
                </label>
                <div className="flex gap-1">
                  {(['Mr.', 'Ms.', 'Mrs.'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSalutation(s)}
                      className={`flex-1 py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                        salutation === s
                          ? 'bg-[var(--brand-hex)] text-white border-[var(--brand-hex)] shadow-xs'
                          : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-2)] hover:bg-[var(--hover-bg)]'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* First Name */}
              <div className="sm:col-span-5">
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-4)] mb-2">
                  First Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="e.g. John"
                  required
                  className="w-full px-4 py-2.5 text-sm border border-[var(--border-default)] rounded-xl bg-[var(--bg-surface)] text-[var(--text-1)] outline-none focus:border-[var(--brand-hex)] focus:ring-1 focus:ring-[var(--brand-hex)]"
                />
              </div>

              {/* Last Name */}
              <div className="sm:col-span-4">
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-4)] mb-2">
                  Last Name
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="e.g. Tan"
                  className="w-full px-4 py-2.5 text-sm border border-[var(--border-default)] rounded-xl bg-[var(--bg-surface)] text-[var(--text-1)] outline-none focus:border-[var(--brand-hex)] focus:ring-1 focus:ring-[var(--brand-hex)]"
                />
              </div>

              {/* Phone Number */}
              <div className="sm:col-span-6">
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-4)] mb-2">
                  Mobile Phone <span className="text-red-500">*</span>
                </label>
                <PhoneInputWithPrefix
                  value={phone}
                  onChange={setPhone}
                  placeholder="171234567"
                  inputClassName="flex-1 px-4 py-2.5 text-sm border border-[var(--border-default)] rounded-xl bg-[var(--bg-surface)] text-[var(--text-1)] font-mono outline-none focus:border-[var(--brand-hex)] focus:ring-1 focus:ring-[var(--brand-hex)]"
                />
                <p className="text-[11px] text-[var(--text-4)] mt-1">Used for wallet login, top-up and redemption</p>
              </div>

              {/* Date of Birth */}
              <div className="sm:col-span-6">
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-4)] mb-2">
                  Date of Birth <span className="text-xs font-normal text-[var(--text-4)]">(Optional)</span>
                </label>
                <div className="relative">
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm border border-[var(--border-default)] rounded-xl bg-[var(--bg-surface)] text-[var(--text-1)] outline-none focus:border-[var(--brand-hex)] focus:ring-1 focus:ring-[var(--brand-hex)]"
                  />
                </div>
                <p className="text-[11px] text-[var(--text-4)] mt-1">Eligible for birthday bonus rewards</p>
              </div>

              {/* Email */}
              <div className="sm:col-span-12">
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-4)] mb-2">
                  Email Address <span className="text-xs font-normal text-[var(--text-4)]">(Optional)</span>
                </label>
                <div className="relative">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="customer@example.com"
                    className="w-full px-4 py-2.5 text-sm border border-[var(--border-default)] rounded-xl bg-[var(--bg-surface)] text-[var(--text-1)] outline-none focus:border-[var(--brand-hex)] focus:ring-1 focus:ring-[var(--brand-hex)]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Customer Handover PIN Setup */}
          <div className="bg-[var(--bg-surface)] rounded-3xl border-2 border-emerald-500/30 shadow-md p-6 sm:p-8 space-y-6 relative overflow-hidden">
            <div className="bg-emerald-500/10 -mx-6 sm:-mx-8 -mt-6 sm:-mt-8 px-6 sm:px-8 py-3.5 border-b border-emerald-500/20 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
                <ShieldCheck size={18} />
                <span>Customer Handover Mode</span>
              </div>
              <span className="text-xs text-emerald-600 bg-white/80 px-2.5 py-0.5 rounded-full font-semibold">
                Pass screen to customer to enter PIN
              </span>
            </div>

            <div className="space-y-2">
              <h3 className="font-bold text-lg text-[var(--text-1)] flex items-center gap-2">
                <Lock size={18} className="text-emerald-500" />
                2. Set 6-Digit Security PIN
              </h3>
              <p className="text-xs text-[var(--text-4)]">
                This PIN is required whenever redeeming wallet credits at the counter. Please keep it confidential.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-4)] mb-2">
                  Security PIN (6 Digits) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={6}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••••"
                    required
                    className="w-full px-4 py-3 text-lg font-mono tracking-widest border border-[var(--border-default)] rounded-xl bg-[var(--bg-surface)] text-[var(--text-1)] outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-4)] hover:text-[var(--text-2)] p-1 cursor-pointer"
                  >
                    {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-4)] mb-2">
                  Confirm Security PIN <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={6}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••••"
                    required
                    className={`w-full px-4 py-3 text-lg font-mono tracking-widest border rounded-xl bg-[var(--bg-surface)] text-[var(--text-1)] outline-none focus:ring-2 ${
                      confirmPin && pin !== confirmPin
                        ? 'border-red-400 focus:ring-red-400/20'
                        : 'border-[var(--border-default)] focus:border-emerald-500 focus:ring-emerald-500/20'
                    }`}
                  />
                </div>
                {confirmPin && pin !== confirmPin && (
                  <p className="text-xs text-red-500 mt-1.5 font-medium flex items-center gap-1">
                    <AlertCircle size={12} /> PINs do not match
                  </p>
                )}
              </div>
            </div>

            {error && (
              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-600 text-sm flex items-center gap-2 animate-shake">
                <AlertCircle size={16} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={!canSubmit}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-black text-base shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
              >
                {registerMutation.isPending ? (
                  <span>Registering Member...</span>
                ) : (
                  <>
                    <Sparkles size={18} />
                    <span>Complete Customer Registration</span>
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
