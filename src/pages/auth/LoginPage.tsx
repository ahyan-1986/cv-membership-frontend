import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, Lock, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { authApi } from '@/api/auth';
import { env } from '@/config/env';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type FormData = z.infer<typeof schema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const { state: locationState } = useLocation();
  const [searchParams] = useSearchParams();
  const { login, establishSession, twoFAChallenge, verify2FA, clear2FAChallenge } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState((locationState as any)?.errorMsg || '');
  const [fbLoading, setFbLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [twoFACode, setTwoFACode] = useState('');
  const [twoFASubmitting, setTwoFASubmitting] = useState(false);
  const [fbTwoFAToken, setFbTwoFAToken] = useState<string | null>(null);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const inviteToken = searchParams.get('inviteToken') ?? '';
  const prefillEmail = searchParams.get('email') ?? '';

  // Load Facebook JS SDK once on mount
  useEffect(() => {
    const fbAppId = env.FACEBOOK_APP_ID;
    if (!fbAppId) return;

    // fbAsyncInit is called by the SDK once it loads — safe to set before or after load
    (window as any).fbAsyncInit = () => {
      (window as any).FB.init({ appId: fbAppId, cookie: true, xfbml: true, version: 'v19.0' });
    };

    // Only inject the script once
    if (!document.getElementById('facebook-jssdk')) {
      const script = document.createElement('script');
      script.id = 'facebook-jssdk';
      script.src = 'https://connect.facebook.net/en_US/sdk.js';
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);
    } else if ((window as any).FB) {
      // SDK already loaded (e.g. hot reload) — init immediately
      (window as any).FB.init({ appId: fbAppId, cookie: true, xfbml: true, version: 'v19.0' });
    }
  }, []);

  // Load Google Identity Services SDK once on mount
  useEffect(() => {
    const googleClientId = env.GOOGLE_CLIENT_ID;
    if (!googleClientId) return;

    const initGoogle = () => {
      (window as any).google.accounts.id.initialize({
        client_id: googleClientId,
        callback: handleGoogleCallback,
      });
    };

    if (!document.getElementById('google-gsi')) {
      const script = document.createElement('script');
      script.id = 'google-gsi';
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initGoogle;
      document.body.appendChild(script);
    } else if ((window as any).google?.accounts?.id) {
      initGoogle();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: prefillEmail,
      password: '',
    },
  });

  const onSubmit = async (data: FormData) => {
    try {
      setErrorMsg('');
      const loggedInUser = await login(data.email, data.password);
      if (!loggedInUser) return; // 2FA challenge triggered — UI will switch
      if (inviteToken) {
        navigate(`/invite/${inviteToken}?type=existing`);
        return;
      }
      const redirectTo = (locationState as any)?.from;
      if (redirectTo && redirectTo.startsWith('/')) {
        navigate(redirectTo, { replace: true });
      } else {
        navigate('/dashboard');
      }
    } catch (e: any) {
      setErrorMsg(e?.response?.data?.error || 'Invalid email or password. Please try again.');
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (twoFACode.length !== 6) { setErrorMsg('Enter the 6-digit code from your authenticator app.'); return; }
    setTwoFASubmitting(true);
    setErrorMsg('');
    try {
      let loggedInUser;
      if (fbTwoFAToken) {
        // Facebook login 2FA — call API directly then establish session
        const res = await authApi.verify2FA(fbTwoFAToken, twoFACode);
        const tokens = (res.data as any)?.data ?? res.data;
        loggedInUser = await establishSession(tokens);
        setFbTwoFAToken(null);
      } else {
        // Normal login 2FA — uses AuthContext challenge
        loggedInUser = await verify2FA(twoFACode);
      }
      if (inviteToken) { navigate(`/invite/${inviteToken}?type=existing`); return; }
      const redirectTo = (locationState as any)?.from;
      if (redirectTo && redirectTo.startsWith('/')) {
        navigate(redirectTo, { replace: true });
      } else {
        navigate('/dashboard');
      }
    } catch {
      setErrorMsg('Invalid verification code. Please try again.');
    } finally {
      setTwoFASubmitting(false);
    }
  };

  const handleFacebookLogin = () => {
    const FB = (window as any).FB;
    if (!FB) {
      setErrorMsg('Facebook login is not available. Please try again.');
      return;
    }
    setFbLoading(true);
    setErrorMsg('');
    FB.login((response: any) => {
      if (response.authResponse?.accessToken) {
        (async () => {
          try {
            const res = await authApi.facebookLogin(response.authResponse.accessToken);
            const body = (res.data as any)?.data ?? res.data;
            if (body?.requires2FA && body?.twoFAToken) {
              setFbTwoFAToken(body.twoFAToken);
              setFbLoading(false);
              return;
            }
            const loggedInUser = await establishSession(body);
            if (inviteToken) {
              navigate(`/invite/${inviteToken}?type=existing`);
            } else {
              navigate('/dashboard');
            }
          } catch (e: any) {
            setErrorMsg(e?.response?.data?.error || 'Facebook login failed. Please try again.');
          } finally {
            setFbLoading(false);
          }
        })();
      } else {
        setErrorMsg('Facebook login was cancelled.');
        setFbLoading(false);
      }
    }, { scope: 'email' });
  };

  const handleGoogleCallback = async (response: any) => {
    if (!response?.credential) {
      setErrorMsg('Google login was cancelled.');
      return;
    }
    setGoogleLoading(true);
    setErrorMsg('');
    try {
      const res = await authApi.googleLogin(response.credential);
      const body = (res.data as any)?.data ?? res.data;
      if (body?.requires2FA && body?.twoFAToken) {
        setFbTwoFAToken(body.twoFAToken);
        setGoogleLoading(false);
        return;
      }
      const loggedInUser = await establishSession(body);
      if (inviteToken) {
        navigate(`/invite/${inviteToken}?type=existing`);
      } else {
        navigate('/dashboard');
      }
    } catch (e: any) {
      setErrorMsg(e?.response?.data?.error || 'Google login failed. Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    const google = (window as any).google;
    if (!google?.accounts?.id) {
      setErrorMsg('Google login is not available. Please try again.');
      return;
    }
    google.accounts.id.prompt((notification: any) => {
      if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
        // One Tap not available — fall back to button-triggered popup
        google.accounts.id.prompt();
      }
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f0f9ff] via-[#f8fafc] to-[#eef2ff] flex">
      {/* Left decorative branding panel (light sky-blue palette) */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-50 border-r border-sky-100 flex-col justify-between p-12 relative overflow-hidden text-slate-900">
        {/* Background decorative soft glows */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-10 left-10 w-80 h-80 bg-sky-300/30 rounded-full blur-3xl" />
          <div className="absolute bottom-10 right-10 w-96 h-96 bg-indigo-200/30 rounded-full blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-cyan-200/25 rounded-full blur-2xl" />
        </div>

        {/* Top Logo Badge */}
        <div className="relative z-10">
          <Link to="/" className="inline-block">
            <div className="bg-gradient-to-r from-sky-600 to-blue-600 px-6 py-4 rounded-2xl shadow-lg shadow-sky-200/60 border border-sky-400/30 transition-transform hover:scale-105 inline-flex items-center">
              <img src="https://containerverse.dev/wp-content/uploads/2025/12/cv-logo-white-word.svg" alt="Containerverse" className="h-10 w-auto object-contain" />
            </div>
          </Link>
        </div>

        {/* Center Main Copy & Highlights */}
        <div className="relative z-10 my-auto py-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-sky-100 border border-sky-200 text-sky-700 text-xs font-bold uppercase tracking-wider mb-4">
            <span>Containerverse</span>
            <span className="text-sky-400">•</span>
            <span>Membership Core</span>
          </div>

          <h2 className="text-4xl xl:text-5xl font-black text-slate-900 mb-4 leading-tight tracking-tight">
            Containerverse<br />
            <span className="text-sky-600">Admin Portal</span>
          </h2>
          <p className="text-slate-600 text-base max-w-lg mb-8 leading-relaxed">
            Manage member credit top-ups, redemption PINs, lucky draw spin wheels, and promotional campaign offers.
          </p>

          {/* Operational feature highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
            <div className="bg-white/80 backdrop-blur-md rounded-2xl p-4 border border-sky-100 shadow-xs space-y-1">
              <div className="flex items-center gap-2 text-sky-700 font-bold text-sm">
                <span>⚡</span> Quick Counter Operations
              </div>
              <p className="text-xs text-slate-600">
                Instant customer lookup, top-up terminal, and balance credit spend with receipt confirmation.
              </p>
            </div>

            <div className="bg-white/80 backdrop-blur-md rounded-2xl p-4 border border-sky-100 shadow-xs space-y-1">
              <div className="flex items-center gap-2 text-amber-600 font-bold text-sm">
                <span>🎡</span> Lucky Draw Spin Wheel
              </div>
              <p className="text-xs text-slate-600">
                Interactive counter spin wheel with automated prize awarding and spin history logs.
              </p>
            </div>

            <div className="bg-white/80 backdrop-blur-md rounded-2xl p-4 border border-sky-100 shadow-xs space-y-1">
              <div className="flex items-center gap-2 text-indigo-600 font-bold text-sm">
                <span>🔒</span> PIN-Protected Security
              </div>
              <p className="text-xs text-slate-600">
                Private 6-digit customer PIN verification for credit spend and direct admin account reset.
              </p>
            </div>

            <div className="bg-white/80 backdrop-blur-md rounded-2xl p-4 border border-sky-100 shadow-xs space-y-1">
              <div className="flex items-center gap-2 text-teal-600 font-bold text-sm">
                <span>📊</span> Real-Time Analytics
              </div>
              <p className="text-xs text-slate-600">
                Live visibility on daily top-ups, customer redemption rates, and spin prize analytics.
              </p>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="relative z-10 text-xs text-slate-500 flex items-center justify-between">
          <span>© {new Date().getFullYear()} Containerverse · All Rights Reserved</span>
          <span>Membership &amp; Loyalty Core</span>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          {/* Mobile larger logo */}
          <Link to="/" className="flex items-center justify-center mb-8 lg:hidden">
            <div className="bg-gradient-to-r from-sky-600 to-blue-600 px-5 py-3.5 rounded-2xl shadow-lg border border-sky-400/30">
              <img src="https://containerverse.dev/wp-content/uploads/2025/12/cv-logo-white-word.svg" alt="Containerverse" className="h-9 w-auto object-contain" />
            </div>
          </Link>

          {twoFAChallenge || fbTwoFAToken ? (
            <>
              <h1 className="text-3xl font-bold text-gray-900 mb-1">Two-Factor Verification</h1>
              <p className="text-gray-500 mb-8">Enter the 6-digit code from your authenticator app</p>

              {errorMsg && (
                <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleVerify2FA} className="space-y-4">
                <div className="flex justify-center mb-2">
                  <div className="w-16 h-16 rounded-full bg-indigo-50 flex items-center justify-center">
                    <ShieldCheck size={28} className="text-indigo-500" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Verification Code</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={twoFACode}
                    onChange={e => setTwoFACode(e.target.value.replace(/\D/g, ''))}
                    className="w-full px-3 py-3 border border-gray-200 rounded-xl text-center text-lg tracking-[0.4em] font-mono focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                    placeholder="000000"
                    autoComplete="one-time-code"
                    autoFocus
                  />
                </div>
                <Button type="submit" className="w-full" size="lg" loading={twoFASubmitting}>
                  Verify & Sign In
                </Button>
              </form>

              <button
                type="button"
                onClick={() => { clear2FAChallenge(); setFbTwoFAToken(null); setTwoFACode(''); setErrorMsg(''); }}
                className="mt-4 w-full text-center text-sm text-gray-500 hover:text-gray-700 transition-colors"
              >
                &larr; Back to sign in
              </button>
            </>
          ) : (
            <>
              <div className="mb-6">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold uppercase tracking-wider mb-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>Admin Access</span>
                </div>
                <h1 className="text-3xl font-black text-gray-900 tracking-tight">Staff Sign In</h1>
                <p className="text-gray-500 text-sm mt-1">Enter your outlet administrator credentials to continue</p>
              </div>

              {errorMsg && (
                <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <Input
                  label="Email address"
                  type="email"
                  placeholder="you@example.com"
                  leftIcon={<Mail size={16} />}
                  error={errors.email?.message}
                  {...register('email')}
                />

                <div className="relative">
                  <Input
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    leftIcon={<Lock size={16} />}
                    error={errors.password?.message}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-9 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => { setShowForgotPassword(true); setForgotSuccess(false); setForgotEmail(''); setErrorMsg(''); }}
                    className="text-sm text-[#10b981] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>

                <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
                  Sign In
                </Button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Forgot password modal */}
      {showForgotPassword && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900 mb-1">Forgot your password?</h2>
            <p className="text-sm text-gray-500 mb-4">
              Enter your email and we'll send you a temporary password.
            </p>
            {forgotSuccess ? (
              <>
                <div className="mb-4 px-4 py-3 rounded-xl bg-green-50 border border-green-100 text-green-700 text-sm">
                  If that email is registered, a temporary password has been sent. Check your inbox.
                </div>
                <Button className="w-full" onClick={() => setShowForgotPassword(false)}>Back to Sign In</Button>
              </>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setForgotLoading(true);
                  try {
                    await authApi.forgotPassword(forgotEmail);
                    setForgotSuccess(true);
                  } catch {
                    setForgotSuccess(true); // always show success to avoid email enumeration
                  } finally {
                    setForgotLoading(false);
                  }
                }}
                className="space-y-4"
              >
                <Input
                  label="Email address"
                  type="email"
                  placeholder="you@example.com"
                  leftIcon={<Mail size={16} />}
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  required
                />
                <Button type="submit" className="w-full" loading={forgotLoading}>Send Temporary Password</Button>
                <button
                  type="button"
                  onClick={() => setShowForgotPassword(false)}
                  className="w-full text-center text-sm text-gray-500 hover:text-gray-700 transition-colors"
                >
                  &larr; Back to sign in
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
