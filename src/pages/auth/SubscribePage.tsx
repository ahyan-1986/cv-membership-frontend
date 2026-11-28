import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft, ArrowRight, Check, CreditCard, Mail, User,
  Building2, Loader2, CheckCircle2, AlertCircle, Hash, Lock, AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import axios from 'axios';
import { api, tokenStorage } from '@/api/client';
import { env } from '@/config/env';

const BASE_URL = env.API_BASE_URL;

interface Tier {
  id: string;
  tierCode: string;
  tierName: string;
  description: string;
  tierLevel: number;
  maxMembers: number;
  maxProjects: number;
  priceMonthly: number;
  priceYearly: number;
  currency: string;
  features: string;
  isPromo: boolean;
  promoLabel: string;
  promoPriceMonthly: number | null;
  promoPriceYearly: number | null;
}

const accountSchema = z.object({
  email: z.string().email('Enter a valid email'),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  associationName: z.string().min(2, 'Association name is required'),
  shortCode: z
    .string()
    .length(4, 'Short code must be exactly 4 letters')
    .regex(/^[A-Za-z]+$/, 'Letters only (A-Z)'),
});

type AccountFormData = z.infer<typeof accountSchema>;

type Step = 'plan' | 'account' | 'payment' | 'complete';

export default function SubscribePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [selectedTier, setSelectedTier] = useState<Tier | null>(null);
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('yearly');
  // If returning from PayPal (?step=capture), start in payment/loading state immediately
  const isCapture = searchParams.get('step') === 'capture';
  const [step, setStep] = useState<Step>(isCapture ? 'payment' : 'plan');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(isCapture);
  const [isCapturing, setIsCapturing] = useState(isCapture);

  // Upgrade mode state (logged-in user upgrading existing project)
  const isUpgrade = Boolean(tokenStorage.getToken() && tokenStorage.getProjectId());
  const isRenew = isUpgrade && searchParams.get('renew') === 'true';

  // OTP state
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);

  // Validation state
  const [nameAvailable, setNameAvailable] = useState<boolean | null>(null);
  const [nameChecking, setNameChecking] = useState(false);
  const [codeAvailable, setCodeAvailable] = useState<boolean | null>(null);
  const [codeChecking, setCodeChecking] = useState(false);
  const [codeError, setCodeError] = useState('');

  // Current tier level for logged-in users (upgrade mode)
  const [currentTierLevel, setCurrentTierLevel] = useState<number | null>(null);
  const [currentTierName, setCurrentTierName] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    getValues,
    watch,
    setValue,
  } = useForm<AccountFormData>({
    resolver: zodResolver(accountSchema),
    defaultValues: { email: '', firstName: '', lastName: '', associationName: '', shortCode: '' },
  });

  const watchedEmail = watch('email');
  const watchedAssocName = watch('associationName');
  const watchedShortCode = watch('shortCode');

  // Fetch tiers
  useEffect(() => {
    axios
      .get<{ data: Tier[] }>(`${BASE_URL}/api/public/tiers`)
      .then((res) => {
        const fetchedTiers = res.data.data ?? [];
        setTiers(fetchedTiers);

        // If user is logged in, detect their current tier level
        const token = tokenStorage.getToken();
        const projectId = tokenStorage.getProjectId();
        if (token && projectId) {
          axios
            .get<{ data: { appProjectTierId: string }[] }>(`${BASE_URL}/api/system/app-project/list-own-app-projects`, {
              headers: { Authorization: `Bearer ${token}`, 'cv-project-id': projectId },
            })
            .then((projRes) => {
              const projects = projRes.data.data ?? [];
              if (projects.length > 0) {
                const tierId = projects[0].appProjectTierId;
                const match = fetchedTiers.find((t) => t.id === tierId);
                if (match) {
                  setCurrentTierLevel(match.tierLevel);
                  setCurrentTierName(match.tierName);
                }
              }
            })
            .catch(() => {});
        }

        const tierCode = searchParams.get('tier');
        const period = searchParams.get('period');
        if (period === 'monthly' || period === 'yearly') setBillingPeriod(period);
        if (tierCode) {
          const match = fetchedTiers.find((t) => t.tierCode === tierCode);
          if (match) {
            setSelectedTier(match);
            // Don't override step if we're in capture mode (returning from PayPal)
            if (!isCapture) {
              setStep(isUpgrade ? 'payment' : 'account');
            }
          }
        }
      })
      .catch(() => {});
  }, [searchParams]);

  // OTP cooldown timer
  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setTimeout(() => setOtpCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [otpCooldown]);

  // Reset OTP state when email changes
  useEffect(() => {
    if (otpVerified || otpSent) {
      setOtpSent(false);
      setOtpVerified(false);
      setOtpCode('');
      setOtpError('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedEmail]);

  // Auto-generate short code from association name
  useEffect(() => {
    if (watchedAssocName && watchedAssocName.length >= 2) {
      const words = watchedAssocName.trim().split(/\s+/);
      let code = '';
      if (words.length >= 4) {
        code = words.slice(0, 4).map((w) => w[0]).join('');
      } else if (words.length >= 2) {
        // Take initials then pad from first word
        code = words.map((w) => w[0]).join('');
        if (code.length < 4) {
          code += words[0].slice(1, 1 + (4 - code.length));
        }
      } else {
        code = watchedAssocName.slice(0, 4);
      }
      code = code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
      // Pad with trailing letters from association name if still short
      if (code.length < 4) {
        const extra = watchedAssocName.toUpperCase().replace(/[^A-Z]/g, '');
        for (let i = 0; code.length < 4 && i < extra.length; i++) {
          if (!code.includes(extra[i]) || code.length < 4) code += extra[i];
        }
        code = code.slice(0, 4);
      }
      if (code.length === 4) {
        setValue('shortCode', code, { shouldValidate: true });
      }
    }
  }, [watchedAssocName, setValue]);

  // Debounced association name check
  useEffect(() => {
    if (!watchedAssocName || watchedAssocName.length < 2) {
      setNameAvailable(null);
      return;
    }
    setNameChecking(true);
    const timeout = setTimeout(() => {
      axios
        .get(`${BASE_URL}/api/public/subscribe/check-name`, { params: { name: watchedAssocName } })
        .then(() => setNameAvailable(true))
        .catch(() => setNameAvailable(false))
        .finally(() => setNameChecking(false));
    }, 500);
    return () => clearTimeout(timeout);
  }, [watchedAssocName]);

  // Debounced short code check
  useEffect(() => {
    const code = watchedShortCode?.toUpperCase().replace(/[^A-Z]/g, '') ?? '';
    if (code.length < 4) {
      setCodeAvailable(null);
      setCodeError(code.length > 0 ? 'Must be exactly 4 letters' : '');
      return;
    }
    setCodeChecking(true);
    const timeout = setTimeout(() => {
      axios
        .get(`${BASE_URL}/api/public/subscribe/check-code`, { params: { code } })
        .then(() => {
          setCodeAvailable(true);
          setCodeError('');
        })
        .catch((e) => {
          setCodeAvailable(false);
          setCodeError(e?.response?.data?.error || 'Invalid short code');
        })
        .finally(() => setCodeChecking(false));
    }, 400);
    return () => clearTimeout(timeout);
  }, [watchedShortCode]);

  const price = selectedTier
    ? (() => {
        const original = billingPeriod === 'monthly'
          ? selectedTier.priceMonthly
          : selectedTier.priceYearly;
        if (selectedTier.isPromo) {
          const promo = billingPeriod === 'monthly'
            ? selectedTier.promoPriceMonthly
            : selectedTier.promoPriceYearly;
          return promo != null ? promo : original;
        }
        return original;
      })()
    : 0;

  const isFree = price <= 0;

  const handleSelectPlan = (tier: Tier) => {
    setSelectedTier(tier);
    // Upgrade mode: skip account details, go straight to payment
    if (isUpgrade) {
      setStep('payment');
    } else {
      setStep('account');
    }
    setError('');
  };

  // ── OTP handlers ─────────────────────────────────────────────
  const handleSendOtp = async () => {
    const email = getValues('email');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setOtpError('Enter a valid email first');
      return;
    }
    setOtpLoading(true);
    setOtpError('');
    try {
      await axios.post(`${BASE_URL}/api/public/subscribe/send-otp`, { email });
      setOtpSent(true);
      setOtpCooldown(60);
    } catch (e: any) {
      setOtpError(e?.response?.data?.error || 'Failed to send code');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const email = getValues('email');
    if (!otpCode || otpCode.length !== 6) {
      setOtpError('Enter the 6-digit code');
      return;
    }
    setOtpLoading(true);
    setOtpError('');
    try {
      await axios.post(`${BASE_URL}/api/public/subscribe/verify-otp`, { email, code: otpCode });
      setOtpVerified(true);
    } catch {
      setOtpError('Invalid or expired code');
    } finally {
      setOtpLoading(false);
    }
  };

  // ── Proceed from account step ───────────────────────────────
  const handleAccountNext = () => {
    if (!otpVerified) {
      setError('Please verify your email before proceeding');
      return;
    }
    if (nameAvailable === false) {
      setError('Association name is already taken');
      return;
    }
    if (codeAvailable === false) {
      setError('Short code is not available');
      return;
    }
    handleSubmit(() => {
      if (isFree) {
        handleFreeTierSignup();
      } else {
        setStep('payment');
        setError('');
      }
    })();
  };

  const buildCompletePayload = useCallback(
    (extra: Record<string, string> = {}) => {
      const formData = getValues();
      return {
        tierCode: selectedTier!.tierCode,
        period: billingPeriod,
        email: formData.email,
        firstName: formData.firstName,
        lastName: formData.lastName,
        associationName: formData.associationName,
        shortCode: formData.shortCode.toUpperCase(),
        ...extra,
      };
    },
    [getValues, selectedTier, billingPeriod],
  );

  const handleFreeTierSignup = async () => {
    if (!selectedTier) return;
    setLoading(true);
    setError('');
    setStep('payment');

    try {
      const res = await axios.post<{
        data: { token: string; refreshToken: string; user: any; project: any };
      }>(`${BASE_URL}/api/public/subscribe/complete`, buildCompletePayload());

      setStep('complete');
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Account creation failed. Please try again.');
      setStep('account');
    } finally {
      setLoading(false);
    }
  };

  const handlePayPal = async () => {
    if (!selectedTier) return;
    setLoading(true);
    setError('');

    try {
      const returnSuffix = isUpgrade ? '&mode=upgrade' : '';
      const cancelSuffix = isUpgrade ? '&mode=upgrade' : '';
      const formData = isUpgrade ? {} : getValues();
      const orderRes = await axios.post<{
        data: { paypalOrderId: string; approveUrl: string };
      }>(`${BASE_URL}/api/public/subscribe/create-order`, {
        tierCode: selectedTier.tierCode,
        period: billingPeriod,
        ...(isUpgrade ? {} : { email: (formData as any).email }),
        returnUrl: `${window.location.origin}/subscribe?step=capture&tier=${selectedTier.tierCode}&period=${billingPeriod}${returnSuffix}`,
        cancelUrl: `${window.location.origin}/subscribe?tier=${selectedTier.tierCode}&period=${billingPeriod}${cancelSuffix}`,
      });

      const { approveUrl } = orderRes.data.data;

      sessionStorage.setItem(
        'cv_subscribe',
        JSON.stringify({
          ...(isUpgrade ? {} : formData),
          ...(isUpgrade ? {} : { shortCode: (formData as any).shortCode?.toUpperCase() }),
          tierCode: selectedTier.tierCode,
          period: billingPeriod,
          paypalOrderId: orderRes.data.data.paypalOrderId,
          mode: isUpgrade ? 'upgrade' : 'signup',
        }),
      );

      window.location.href = approveUrl;
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Failed to initiate payment. Please try again.');
      setLoading(false);
    }
  };

  // Handle PayPal return (capture)
  useEffect(() => {
    const captureStep = searchParams.get('step');
    if (captureStep !== 'capture') return;

    const raw = sessionStorage.getItem('cv_subscribe');
    if (!raw) {
      setError('Session expired. Please try again.');
      setStep('plan');
      return;
    }

    const saved = JSON.parse(raw);
    sessionStorage.removeItem('cv_subscribe');

    setStep('payment');
    setLoading(true);
    setIsCapturing(true);
    setError('');

    if (saved.mode === 'upgrade') {
      // Upgrade flow: capture payment then call tier upgrade endpoint
      // Use the `api` client which auto-refreshes expired tokens
      axios
        .post(`${BASE_URL}/api/public/subscribe/capture-only`, {
          paypalOrderId: saved.paypalOrderId,
        })
        .then((captureRes) => {
          const captureId = (captureRes.data as any)?.data?.captureId ?? '';
          return api.post(
            `/api/system/app-project-tier/upgrade`,
            {
              tierCode: saved.tierCode,
              paypalOrderId: saved.paypalOrderId,
              captureId,
              period: saved.period,
            },
          );
        })
        .then(async () => {
          // Refresh the JWT so the new tier data is embedded
          const rt = tokenStorage.getRefreshToken();
          if (rt) {
            try {
              const res = await axios.get(`${BASE_URL}/api/auth/refresh-token/${rt}`);
              const d = res.data?.data ?? res.data;
              if (d?.token) tokenStorage.setTokens(d.token, d.refreshToken ?? rt);
            } catch { /* silent */ }
          }
          setStep('complete');
          setLoading(false);
          setIsCapturing(false);
        })
        .catch((e) => {
          setError(
            e?.response?.data?.error || 'Payment was processed but upgrade failed. Please contact support.',
          );
          setLoading(false);
          setIsCapturing(false);
        });
    } else {
      // Signup flow: capture + create account
      axios
        .post<{
          data: {
            token: string;
            refreshToken: string;
            user: any;
            project: any;
            captureId: string;
          };
        }>(`${BASE_URL}/api/public/subscribe/complete`, {
          paypalOrderId: saved.paypalOrderId,
          tierCode: saved.tierCode,
          period: saved.period,
          email: saved.email,
          firstName: saved.firstName,
          lastName: saved.lastName,
          associationName: saved.associationName,
          shortCode: saved.shortCode,
        })
        .then(() => {
          setStep('complete');
          setLoading(false);
          setIsCapturing(false);
        })
        .catch((e) => {
          setError(
            e?.response?.data?.error || 'Payment was processed but account creation failed. Please contact support.',
          );
          setLoading(false);
          setIsCapturing(false);
        });
    }
  }, [searchParams]);

  const steps: { key: Step; label: string }[] = isUpgrade
    ? [
        { key: 'plan', label: 'Choose Plan' },
        { key: 'payment', label: 'Payment' },
        { key: 'complete', label: 'Done' },
      ]
    : [
        { key: 'plan', label: 'Choose Plan' },
        { key: 'account', label: 'Your Details' },
        { key: 'payment', label: 'Payment' },
        { key: 'complete', label: 'Done' },
      ];

  const stepIndex = steps.findIndex((s) => s.key === step);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f0f4ff] via-white to-[#f5f0ff]">
      {/* Top bar */}
      <header className="border-b border-gray-100 bg-white/80 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center">
            <img src="https://containerverse.dev/wp-content/uploads/2025/12/cv-logo-white-word.svg" alt="Containerverse" className="cv-logo-light h-8 w-auto" />
          </Link>
          {isUpgrade ? (
            <button onClick={() => navigate('/dashboard')} className="text-sm text-gray-500 hover:text-[#3b5bdb] transition-colors flex items-center gap-1 cursor-pointer">
              <ArrowLeft size={14} /> Back to Dashboard
            </button>
          ) : (
            <Link to="/login" className="text-sm text-gray-500 hover:text-[#3b5bdb] transition-colors">
              Already have an account? Sign in
            </Link>
          )}
        </div>
      </header>

      {/* Progress bar */}
      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-10">
          {steps.map((s, i) => (
            <div key={s.key} className="flex items-center gap-2">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                  i < stepIndex
                    ? 'bg-green-500 text-white'
                    : i === stepIndex
                      ? 'bg-[#3b5bdb] text-white'
                      : 'bg-gray-100 text-gray-400'
                }`}
              >
                {i < stepIndex ? <Check size={14} /> : i + 1}
              </div>
              <span
                className={`hidden sm:block text-sm font-medium ${
                  i <= stepIndex ? 'text-gray-900' : 'text-gray-400'
                }`}
              >
                {s.label}
              </span>
              {i < steps.length - 1 && (
                <div
                  className={`w-8 sm:w-16 h-0.5 mx-2 ${
                    i < stepIndex ? 'bg-green-500' : 'bg-gray-200'
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        {error && (
          <div className="mb-6 px-4 py-3 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm flex items-center gap-2">
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        {/* ── Step 1: Choose Plan ── */}
        {step === 'plan' && (
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Choose your plan</h1>
            <p className="text-gray-500 mb-6">
              Select the plan that best fits your community.
            </p>

            {/* Billing toggle */}
            <div className="inline-flex items-center gap-1 p-1 bg-gray-100 rounded-xl mb-8">
              <button
                onClick={() => setBillingPeriod('monthly')}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-all cursor-pointer ${
                  billingPeriod === 'monthly'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setBillingPeriod('yearly')}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-all cursor-pointer ${
                  billingPeriod === 'yearly'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Yearly
                <span className="ml-1.5 text-xs text-green-600 font-semibold">Save 17%</span>
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {tiers.map((tier) => {
                const isPro = tier.tierCode === 'PRO';
                const originalPrice =
                  billingPeriod === 'monthly' ? tier.priceMonthly : tier.priceYearly;
                const promoPrice = tier.isPromo
                  ? (billingPeriod === 'monthly' ? tier.promoPriceMonthly : tier.promoPriceYearly)
                  : null;
                const tierPrice = promoPrice != null ? promoPrice : originalPrice;
                const features = tier.features ? tier.features.split('|') : [];

                const isCurrentPlan = currentTierLevel !== null && tier.tierLevel === currentTierLevel;
                const isBelowCurrent = currentTierLevel !== null && tier.tierLevel < currentTierLevel;
                const isDisabled = (isCurrentPlan && !isRenew) || isBelowCurrent;

                return (
                  <button
                    key={tier.id}
                    onClick={() => !isDisabled && handleSelectPlan(tier)}
                    disabled={isDisabled}
                    className={`relative text-left rounded-2xl p-6 border-2 transition-all ${
                      isDisabled
                        ? 'border-gray-200 bg-gray-50 opacity-60 cursor-not-allowed'
                        : selectedTier?.id === tier.id
                          ? 'border-[#3b5bdb] shadow-lg bg-white cursor-pointer'
                          : isPro
                            ? 'border-[#3b5bdb]/30 bg-white hover:border-[#3b5bdb] hover:shadow-lg cursor-pointer'
                            : 'border-gray-200 bg-white hover:border-[#3b5bdb]/30 hover:shadow-md cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      {isCurrentPlan && !isRenew && (
                        <span className="inline-block px-3 py-0.5 bg-green-100 text-green-700 text-xs font-bold rounded-full">
                          CURRENT PLAN
                        </span>
                      )}
                      {isCurrentPlan && isRenew && (
                        <span className="inline-block px-3 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded-full">
                          RENEW
                        </span>
                      )}
                      {isBelowCurrent && (
                        <span className="inline-flex items-center gap-1 px-3 py-0.5 bg-gray-200 text-gray-500 text-xs font-bold rounded-full">
                          <Lock size={10} /> DOWNGRADE N/A
                        </span>
                      )}
                      {!isDisabled && isPro && (
                        <span className="inline-block px-3 py-0.5 bg-yellow-100 text-yellow-700 text-xs font-bold rounded-full">
                          MOST POPULAR
                        </span>
                      )}
                      {tier.isPromo && (
                        <span className="inline-block px-3 py-0.5 bg-red-500 text-white text-xs font-bold rounded-full">
                          {tier.promoLabel || 'PROMO'}
                        </span>
                      )}
                    </div>
                    <h3 className={`font-bold text-lg ${isDisabled ? 'text-gray-400' : 'text-gray-900'}`}>{tier.tierName}</h3>
                    <p className={`text-sm mb-4 ${isDisabled ? 'text-gray-400' : 'text-gray-500'}`}>{tier.description}</p>
                    <div className="mb-4">
                      {tierPrice > 0 ? (
                        <>
                          {promoPrice != null && originalPrice > 0 && (
                            <span className={`text-lg line-through mr-2 ${isDisabled ? 'text-gray-300' : 'text-gray-400'}`}>
                              ${originalPrice}
                            </span>
                          )}
                          <span className={`text-3xl font-bold ${isDisabled ? 'text-gray-400' : 'text-gray-900'}`}>${tierPrice}</span>
                          <span className={`text-sm ml-1 ${isDisabled ? 'text-gray-300' : 'text-gray-400'}`}>
                            /{billingPeriod === 'monthly' ? 'mo' : 'yr'}
                          </span>
                        </>
                      ) : (
                        <span className={`text-3xl font-bold ${isDisabled ? 'text-gray-400' : 'text-gray-900'}`}>Free</span>
                      )}
                    </div>
                    <ul className="space-y-2">
                      {features.slice(0, 4).map((f) => (
                        <li key={f} className="flex items-start gap-2 text-sm text-gray-600">
                          <Check size={14} className="mt-0.5 text-green-500 shrink-0" />
                          {f}
                        </li>
                      ))}
                      {features.length > 4 && (
                        <li className="text-xs text-gray-400">
                          + {features.length - 4} more features
                        </li>
                      )}
                    </ul>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Step 2: Account Details ── */}
        {step === 'account' && (
          <div>
            <button
              onClick={() => setStep('plan')}
              className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-6 cursor-pointer"
            >
              <ArrowLeft size={14} /> Back to plans
            </button>

            <h1 className="text-2xl font-bold text-gray-900 mb-2">Your details</h1>
            <p className="text-gray-500 mb-8">
              Verify your email and set up your association. A password will be generated and emailed to you.
            </p>

            {selectedTier && (
              <div className="mb-8 p-4 rounded-xl bg-[#eef2ff] border border-[#3b5bdb]/10 flex items-center justify-between">
                <div>
                  <span className="text-sm text-gray-500">Selected plan:</span>
                  <span className="ml-2 font-bold text-gray-900">{selectedTier.tierName}</span>
                </div>
                <span className="font-bold text-[#3b5bdb]">
                  {price > 0 ? `$${price}/${billingPeriod === 'monthly' ? 'mo' : 'yr'}` : 'Free'}
                </span>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-gray-100 p-8 shadow-sm">
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <Input
                    label="First Name"
                    placeholder="John"
                    leftIcon={<User size={16} />}
                    error={errors.firstName?.message}
                    {...register('firstName')}
                  />
                  <Input
                    label="Last Name"
                    placeholder="Doe"
                    leftIcon={<User size={16} />}
                    error={errors.lastName?.message}
                    {...register('lastName')}
                  />
                </div>

                {/* Email + OTP verification */}
                <div>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <Input
                        label="Email Address"
                        type="email"
                        placeholder="you@example.com"
                        leftIcon={<Mail size={16} />}
                        error={errors.email?.message}
                        disabled={otpVerified}
                        {...register('email')}
                      />
                    </div>
                    {!otpVerified && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="mb-0.5 shrink-0"
                        onClick={handleSendOtp}
                        disabled={otpLoading || otpCooldown > 0}
                        loading={otpLoading && !otpSent}
                      >
                        {otpSent
                          ? otpCooldown > 0
                            ? `Resend (${otpCooldown}s)`
                            : 'Resend Code'
                          : 'Send Code'}
                      </Button>
                    )}
                  </div>

                  {otpSent && !otpVerified && (
                    <div className="mt-3 flex gap-2 items-end">
                      <div className="flex-1">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Verification Code</label>
                        <input
                          type="text"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-center text-lg font-mono tracking-[0.5em] focus:ring-2 focus:ring-[#3b5bdb] focus:border-transparent outline-none"
                        />
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleVerifyOtp}
                        disabled={otpLoading || otpCode.length !== 6}
                        loading={otpLoading}
                      >
                        Verify
                      </Button>
                    </div>
                  )}

                  {otpError && (
                    <p className="mt-1 text-sm text-red-500 flex items-center gap-1">
                      <AlertCircle size={13} /> {otpError}
                    </p>
                  )}
                  {otpVerified && (
                    <p className="mt-1 text-sm text-green-600 flex items-center gap-1">
                      <CheckCircle2 size={13} /> Email verified
                    </p>
                  )}
                </div>

                <div className="border-t border-gray-100 pt-4 mt-4">
                  {/* Association Name */}
                  <div className="relative">
                    <Input
                      label="Association Name"
                      placeholder="e.g. My Community Club"
                      leftIcon={<Building2 size={16} />}
                      error={errors.associationName?.message}
                      {...register('associationName')}
                    />
                    {nameChecking && (
                      <span className="absolute right-3 top-9 text-xs text-gray-400">Checking...</span>
                    )}
                    {!nameChecking && nameAvailable === true && watchedAssocName?.length >= 2 && (
                      <span className="absolute right-3 top-9 text-xs text-green-500 flex items-center gap-1">
                        <Check size={12} /> Available
                      </span>
                    )}
                    {!nameChecking && nameAvailable === false && (
                      <span className="absolute right-3 top-9 text-xs text-red-500">Name taken</span>
                    )}
                  </div>

                  {/* Short Code */}
                  <div className="mt-4 relative">
                    <Input
                      label="Short Code"
                      placeholder="e.g. MCCB"
                      leftIcon={<Hash size={16} />}
                      error={errors.shortCode?.message || codeError}
                      maxLength={4}
                      {...register('shortCode', {
                        onChange: (e) => {
                          e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '');
                        },
                      })}
                    />
                    {codeChecking && (
                      <span className="absolute right-3 top-9 text-xs text-gray-400">Checking...</span>
                    )}
                    {!codeChecking && codeAvailable === true && watchedShortCode?.length === 4 && (
                      <span className="absolute right-3 top-9 text-xs text-green-500 flex items-center gap-1">
                        <Check size={12} /> OK
                      </span>
                    )}
                    <p className="text-xs text-gray-400 mt-1">
                      Exactly 4 uppercase letters. Used as a prefix for member codes (e.g. <strong>{watchedShortCode?.length === 4 ? watchedShortCode : 'MCCB'}0001</strong>). Auto-generated from name — you can edit it.
                    </p>
                  </div>
                </div>

                <Button
                  size="lg"
                  className="w-full mt-4"
                  onClick={handleAccountNext}
                  loading={loading}
                  disabled={!otpVerified || nameAvailable === false || codeAvailable === false}
                >
                  {isFree ? 'Create Account' : 'Continue to Payment'}
                  <ArrowRight size={16} className="ml-2" />
                </Button>

                <p className="text-xs text-gray-400 text-center mt-2">
                  A secure password will be generated and emailed to you upon account creation.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ── Step 3: Payment ── */}
        {step === 'payment' && !loading && (
          <div>
            <button
              onClick={() => setStep(isUpgrade ? 'plan' : 'account')}
              className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-6 cursor-pointer"
            >
              <ArrowLeft size={14} /> Back
            </button>

            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              {isUpgrade ? 'Upgrade & Pay' : 'Confirm & Pay'}
            </h1>
            <p className="text-gray-500 mb-8">
              {isUpgrade
                ? 'Review your upgrade and complete payment with PayPal.'
                : 'Review your order and complete payment with PayPal.'}
            </p>

            <div className="bg-white rounded-2xl border border-gray-100 p-8 shadow-sm space-y-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Plan</span>
                  <span className="font-medium text-gray-900">{selectedTier?.tierName}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Billing</span>
                  <span className="font-medium text-gray-900 capitalize">{billingPeriod}</span>
                </div>
                {!isUpgrade && (
                  <>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Email</span>
                      <span className="font-medium text-gray-900">{getValues('email')}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Association</span>
                      <span className="font-medium text-gray-900">{getValues('associationName')}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Short Code</span>
                      <span className="font-medium text-gray-900 font-mono">{getValues('shortCode')}</span>
                    </div>
                  </>
                )}
                {isUpgrade && currentTierName && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">Current Plan</span>
                    <span className="font-medium text-gray-900">{currentTierName}</span>
                  </div>
                )}
                {isUpgrade && !isRenew && (() => {
                  const d = new Date();
                  if (billingPeriod === 'monthly') d.setMonth(d.getMonth() + 1);
                  else d.setFullYear(d.getFullYear() + 1);
                  const expiryStr = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
                  return (
                    <div className="flex items-start gap-3 p-3 bg-amber-50 border border-amber-200 rounded-xl text-sm">
                      <AlertTriangle size={16} className="text-amber-500 mt-0.5 shrink-0" />
                      <p className="text-amber-800">
                        <span className="font-semibold">Heads up:</span> Upgrading will replace your current subscription.
                        Your new {billingPeriod} plan starts today and expires on <span className="font-semibold">{expiryStr}</span>.
                        Any remaining time on your existing plan will not carry over.
                      </p>
                    </div>
                  );
                })()}
                <div className="border-t border-gray-100 pt-3 flex items-center justify-between">
                  <span className="font-bold text-gray-900">Total</span>
                  <span className="text-2xl font-bold text-[#3b5bdb]">
                    {price > 0 ? `$${price}` : 'Free'}
                    {price > 0 && (
                      <span className="text-sm font-normal text-gray-400 ml-1">
                        {selectedTier?.currency || 'USD'}
                      </span>
                    )}
                  </span>
                </div>
              </div>

              <Button
                size="lg"
                className="w-full bg-[#0070ba] hover:bg-[#005ea6]"
                onClick={handlePayPal}
                loading={loading}
              >
                <CreditCard size={18} className="mr-2" />
                Pay with PayPal
              </Button>

              <p className="text-xs text-gray-400 text-center">
                You will be redirected to PayPal to complete your payment securely.
              </p>
            </div>
          </div>
        )}

        {/* Loading state during capture */}
        {step === 'payment' && loading && (
          <div className="text-center py-20">
            <Loader2 size={40} className="animate-spin text-[#3b5bdb] mx-auto mb-4" />
            <h2 className="text-xl font-bold text-gray-900 mb-2">
              {isCapturing ? 'Checking payment status...' : 'Processing your payment...'}
            </h2>
            <p className="text-gray-500">
              {isCapturing
                ? 'Please wait while we verify your payment with PayPal.'
                : isUpgrade
                  ? 'Please wait while we upgrade your plan.'
                  : 'Please wait while we set up your account and association.'}
            </p>
          </div>
        )}

        {/* ── Step 4: Complete ── */}
        {step === 'complete' && (
          <div className="text-center py-12">
            <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6">
              <CheckCircle2 size={40} className="text-green-500" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900 mb-3">
              {isUpgrade ? 'Plan Upgraded Successfully!' : 'Account Created Successfully!'}
            </h1>
            <p className="text-gray-600 mb-4 max-w-md mx-auto">
              {isUpgrade
                ? 'Your association has been upgraded to the new plan.'
                : 'Your account and association have been created.'}
            </p>

            {!isUpgrade && (
              <div className="max-w-sm mx-auto mb-8 p-5 rounded-xl bg-amber-50 border border-amber-200">
                <Mail size={28} className="text-amber-500 mx-auto mb-3" />
                <h3 className="font-bold text-gray-900 mb-2">Check Your Email</h3>
                <p className="text-sm text-gray-600 mb-1">
                  We've sent a welcome email to <strong>{getValues('email')}</strong> with your:
                </p>
                <ul className="text-sm text-gray-700 text-left mx-auto inline-block mt-2 space-y-1">
                  <li className="flex items-center gap-2"><Check size={14} className="text-green-500" /> Login email address</li>
                  <li className="flex items-center gap-2"><Check size={14} className="text-green-500" /> Temporary password</li>
                </ul>
                <p className="text-xs text-amber-600 font-medium mt-3">
                  Please change your password after your first login.
                </p>
              </div>
            )}

            <Button
              size="lg"
              className="px-10"
              onClick={() => {
                if (isUpgrade) {
                  // Force full page reload to pick up new tier from refreshed JWT
                  window.location.href = '/dashboard/settings';
                } else {
                  navigate('/login');
                }
              }}
            >
              {isUpgrade ? 'Back to Dashboard' : 'Go to Login'}
              <ArrowRight size={16} className="ml-2" />
            </Button>

            {!isUpgrade && (
              <p className="text-xs text-gray-400 mt-4">
                Didn't receive the email? Check your spam folder or contact support.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
