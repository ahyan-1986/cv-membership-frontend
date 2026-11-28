import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MailCheck, RefreshCcw } from 'lucide-react';
import { authApi } from '@/api/auth';
import { useAuth } from '@/contexts/AuthContext';

export default function VerifyEmailRequiredPage() {
  const { user, refreshProfile, logout } = useAuth();
  const navigate = useNavigate();
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  // Check for existing cooldown on mount
  useEffect(() => {
    const lastSentStr = localStorage.getItem('verificationEmailLastSent');
    if (lastSentStr) {
      const lastSent = parseInt(lastSentStr, 10);
      const elapsed = Math.floor((Date.now() - lastSent) / 1000);
      const remaining = 60 - elapsed;
      if (remaining > 0) {
        setCooldownSeconds(remaining);
      } else {
        localStorage.removeItem('verificationEmailLastSent');
      }
    }
  }, []);

  // Countdown timer
  useEffect(() => {
    if (cooldownSeconds > 0) {
      const timer = setInterval(() => {
        setCooldownSeconds((prev) => {
          if (prev <= 1) {
            localStorage.removeItem('verificationEmailLastSent');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [cooldownSeconds]);

  useEffect(() => {
    if (user?.emailVerified) {
      navigate('/dashboard', { replace: true });
    }
  }, [user?.emailVerified, navigate]);

  const onResend = async () => {
    try {
      setSending(true);
      setMessage('');
      setError('');
      await authApi.resendVerification();
      setMessage('Verification email sent. Please check your inbox.');
      
      // Set cooldown
      const now = Date.now();
      localStorage.setItem('verificationEmailLastSent', now.toString());
      setCooldownSeconds(60);
    } catch {
      setError('Failed to send verification email. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const onRefresh = async () => {
    try {
      setChecking(true);
      setError('');
      await refreshProfile();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="w-full max-w-lg bg-white border border-gray-100 rounded-2xl shadow-sm p-8 text-center">
        <div className="mx-auto w-14 h-14 rounded-full bg-blue-50 flex items-center justify-center mb-4">
          <MailCheck className="w-7 h-7 text-[#3b5bdb]" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Verify your email to continue</h1>
        <p className="text-gray-600 text-sm mb-6">
          You are logged in as <span className="font-medium">{user?.email}</span>, but this account is not verified yet.
          Please verify your email before accessing the dashboard.
        </p>

        {message && <p className="mb-4 text-sm text-emerald-600">{message}</p>}
        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={onResend}
            disabled={sending || cooldownSeconds > 0}
            className="px-4 py-2 rounded-xl bg-[#3b5bdb] text-white font-medium hover:bg-[#3451c7] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {sending ? 'Sending…' : cooldownSeconds > 0 ? `Wait ${cooldownSeconds}s` : 'Send Verification Email'}
          </button>

          <button
            onClick={onRefresh}
            disabled={checking}
            className="px-4 py-2 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50 inline-flex items-center justify-center gap-2"
          >
            <RefreshCcw size={14} /> {checking ? 'Checking…' : 'I already verified'}
          </button>
        </div>

        <div className="mt-5 text-sm">
          <button onClick={logout} className="text-gray-500 hover:text-gray-700 underline">
            Logout
          </button>
          <span className="mx-2 text-gray-300">•</span>
          <Link to="/" className="text-gray-500 hover:text-gray-700 underline">Back to Home</Link>
        </div>
      </div>
    </div>
  );
}
