import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MailCheck, CircleCheck, CircleX } from 'lucide-react';
import { authApi } from '@/api/auth';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email...');

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      if (!token) {
        if (!mounted) return;
        setStatus('error');
        setMessage('Missing verification token.');
        return;
      }
      try {
        await authApi.verifyEmail(token);
        if (!mounted) return;
        setStatus('success');
        setMessage('Your email has been verified successfully.');
      } catch (e: any) {
        if (!mounted) return;
        setStatus('error');
        setMessage(e?.response?.data?.error || 'Verification failed or link expired.');
      }
    };
    run();
    return () => {
      mounted = false;
    };
  }, [token]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f0f4ff] via-white to-[#f5f0ff] flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white border border-gray-100 rounded-2xl shadow-sm p-8 text-center">
        <div className="mx-auto w-14 h-14 rounded-full bg-blue-50 flex items-center justify-center mb-4">
          <MailCheck className="w-7 h-7 text-[#3b5bdb]" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-3">Email Verification</h1>

        <div className="mb-6 flex items-center justify-center gap-2 text-sm">
          {status === 'loading' && <span className="text-gray-500">{message}</span>}
          {status === 'success' && (
            <>
              <CircleCheck size={16} className="text-emerald-600" />
              <span className="text-emerald-600">{message}</span>
            </>
          )}
          {status === 'error' && (
            <>
              <CircleX size={16} className="text-red-600" />
              <span className="text-red-600">{message}</span>
            </>
          )}
        </div>

        <div className="flex justify-center gap-3">
          <Link to="/login" className="px-4 py-2 rounded-xl bg-[#3b5bdb] text-white font-medium hover:bg-[#3451c7]">
            Go to Login
          </Link>
          <Link to="/" className="px-4 py-2 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50">
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
