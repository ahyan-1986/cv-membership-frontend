import { useState, useEffect } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { UserPlus, Lock, Loader2, AlertCircle, Share2 } from 'lucide-react';
import { projectsApi } from '@/api/projects';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PasswordStrengthHint } from '@/components/ui/PasswordStrengthHint';
import type { PublicProjectInfo, AuthTokens } from '@/types';

export default function JoinPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const refCode = searchParams.get('ref') ?? '';
  const navigate = useNavigate();
  const { establishSession } = useAuth();

  const [projectInfo, setProjectInfo] = useState<PublicProjectInfo | null>(null);
  const [loadError, setLoadError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!slug) {
      setLoadError('Invalid referral link.');
      setIsLoading(false);
      return;
    }
    projectsApi
      .getPublicInfo(slug, refCode || undefined)
      .then((res) => {
        const info = res.data?.data;
        if (!info) {
          setLoadError('Project not found.');
          return;
        }
        if (!info.allowPublicJoin) {
          setLoadError('This project is not currently accepting new members via referral links.');
          return;
        }
        setProjectInfo(info);
      })
      .catch(() => setLoadError('This referral link is invalid or the project is not accepting new members.'))
      .finally(() => setIsLoading(false));
  }, [slug, refCode]);

  const handleChange = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setForm((f) => {
      const next = { ...f, [field]: value };
      // Clear mismatch error live once passwords match
      if (field === 'password' || field === 'confirmPassword') {
        const pw = field === 'password' ? value : next.password;
        const cp = field === 'confirmPassword' ? value : next.confirmPassword;
        if (pw === cp) setError('');
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (!/[a-zA-Z]/.test(form.password)) {
      setError('Password must contain at least one letter.');
      return;
    }
    if (!/[0-9]/.test(form.password)) {
      setError('Password must contain at least one number.');
      return;
    }
    if (!/[A-Z]/.test(form.password)) {
      setError('Password must contain at least one uppercase letter.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await projectsApi.publicJoin(slug!, {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        password: form.password,
        referralCode: refCode || undefined,
      });

      const payload = res.data?.data as AuthTokens | undefined;
      if (payload?.token && payload?.refreshToken) {
        const user = await establishSession(payload, form.email);
        navigate(user?.emailVerified === false ? '/dashboard/verify-email' : '/dashboard');
      } else {
        navigate('/login?joined=1');
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error ?? 'Registration failed. Please try again.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-100 mb-4">
            <Share2 size={28} className="text-emerald-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Join via Referral</h1>
          {projectInfo && (
            <p className="text-gray-500 mt-1">
              You've been invited to join{' '}
              <span className="font-semibold text-gray-800">{projectInfo.projectName}</span>
            </p>
          )}
        </div>

        {/* Loading state */}
        {isLoading && (
          <div className="flex items-center justify-center gap-2 text-gray-400 py-12">
            <Loader2 size={20} className="animate-spin" />
            <span className="text-sm">Verifying referral link…</span>
          </div>
        )}

        {/* Error state */}
        {!isLoading && loadError && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
            <AlertCircle size={36} className="mx-auto mb-3 text-red-400" />
            <p className="text-gray-700 font-medium mb-1">Cannot Join</p>
            <p className="text-sm text-gray-500 mb-6">{loadError}</p>
            <Link to="/login" className="text-sm text-[#3b5bdb] hover:underline">
              Already a member? Sign in
            </Link>
          </div>
        )}

        {/* Join form */}
        {!isLoading && projectInfo && (
          <div className="bg-white rounded-3xl shadow-xl border border-emerald-100/60 p-8 space-y-6">
            <div className="text-center pb-2 border-b border-gray-100">
              <img src="https://containerverse.dev/wp-content/uploads/2025/12/cv-logo-white-word.svg" alt="Containerverse" className="cv-logo-light h-20 w-auto mx-auto mb-3 object-contain drop-shadow-sm" />
              <h2 className="text-xl font-black text-gray-900">Join Containerverse Rewards</h2>
              <p className="text-xs text-gray-500 mt-1">Register to start earning credit cashbacks & lucky draw rewards</p>
            </div>

            {/* Referrer info */}
            {projectInfo.referrerFirstName && (
              <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-sm text-center">
                <span className="text-emerald-700 font-medium">
                  🙌 Referred by{' '}
                  <strong>
                    {projectInfo.referrerFirstName} {projectInfo.referrerLastName}
                  </strong>
                  {projectInfo.referrerMemberNo && (
                    <span className="text-emerald-500 font-mono ml-1">({projectInfo.referrerMemberNo})</span>
                  )}
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="First Name"
                  placeholder="Jane"
                  value={form.firstName}
                  onChange={handleChange('firstName')}
                  required
                />
                <Input
                  label="Last Name"
                  placeholder="Doe"
                  value={form.lastName}
                  onChange={handleChange('lastName')}
                  required
                />
              </div>
              <Input
                label="Email"
                type="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={handleChange('email')}
                required
              />
              <Input
                label="Password"
                type="password"
                placeholder="••••••••"
                value={form.password}
                onChange={handleChange('password')}
                required
              />
              <PasswordStrengthHint password={form.password} />
              <Input
                label="Confirm Password"
                type="password"
                placeholder="••••••••"
                value={form.confirmPassword}
                onChange={handleChange('confirmPassword')}
                required
              />

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-100">
                  <AlertCircle size={16} className="text-red-500 mt-0.5 shrink-0" />
                  <p className="text-sm text-red-600">{error}</p>
                </div>
              )}

              <Button type="submit" className="w-full" loading={submitting}>
                {submitting ? (
                  <><Loader2 size={16} className="animate-spin mr-2" /> Creating account…</>
                ) : (
                  <><UserPlus size={16} className="mr-2" /> Join {projectInfo.projectName}</>
                )}
              </Button>

              {refCode && (
                <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg justify-center">
                  <Lock size={12} className="text-gray-400" />
                  <span className="text-xs text-gray-400">Referral code: <span className="font-mono">{refCode}</span></span>
                </div>
              )}
            </form>

            <p className="text-center text-sm text-gray-500 mt-6">
              Already have an account?{' '}
              <Link to="/login" className="text-[#3b5bdb] hover:underline font-medium">
                Sign in
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
