import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { UserPlus, Lock, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { authApi } from '@/api/auth';
import { membersApi } from '@/api/members';
import { tokenStorage } from '@/api/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PasswordStrengthHint } from '@/components/ui/PasswordStrengthHint';
import type { InvitationInfo, AuthTokens } from '@/types';

export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { user, logout, establishSession } = useAuth();
  const [searchParams] = useSearchParams();

  const inviteType = searchParams.get('type'); // 'new' or 'existing'
  const isLoggedIn = !!tokenStorage.getToken();

  const [invitation, setInvitation] = useState<InvitationInfo | null>(null);
  const [loadError, setLoadError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState('');
  const [showRegisterForm, setShowRegisterForm] = useState(false);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isInviteForDifferentLoggedInUser =
    !!isLoggedIn &&
    !!invitation?.email &&
    !!user?.email &&
    invitation.email.toLowerCase() !== user.email.toLowerCase();

  // Load the invitation details from the backend
  useEffect(() => {
    if (!token) {
      setLoadError('Invalid invitation link.');
      setIsLoading(false);
      return;
    }
    authApi
      .getInvitation(token)
      .then((res) => {
        const inv = res.data?.data;
        setInvitation(inv ?? null);
        // Pre-fill email if the invitation is email-targeted
        if (inv?.email) {
          setForm((f) => ({ ...f, email: inv.email }));
        }
      })
      .catch(() => setLoadError('This invitation link is invalid or has expired.'))
      .finally(() => setIsLoading(false));
  }, [token]);

  // ── Logged-in accept handler ───────────────────────────────────────────────
  const handleAcceptAuthenticated = async () => {
    if (!token) return;
    setAccepting(true);
    setAcceptError('');
    try {
      await membersApi.acceptInvite(token);
      navigate('/dashboard');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setAcceptError(msg ?? 'Failed to accept invitation. Please try again.');
    } finally {
      setAccepting(false);
    }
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
      const res = await authApi.register({
        identifierType: 'EMAIL',
        identifier: form.email,
        password: form.password,
        firstName: form.firstName,
        lastName: form.lastName,
        invitationToken: token!,
      });

      // Backend returns tokens when an invitationToken is given → auto-login
      const payload = res.data?.data as AuthTokens | undefined;
      if (payload?.token && payload?.refreshToken) {
        const user = await establishSession(payload, form.email);
        navigate(user?.emailVerified === false ? '/dashboard/verify-email' : '/dashboard');
      } else {
        // Fallback: redirect to login with success message
        navigate('/login?registered=1');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg ?? 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Loading state ──────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#f0f4ff] via-white to-[#f5f0ff] flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-[#3b5bdb]" />
      </div>
    );
  }

  // ── Invalid / expired invitation ─────────────────────────────────────────
  if (loadError || !invitation) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#f0f4ff] via-white to-[#f5f0ff] flex items-center justify-center px-6">
        <div className="w-full max-w-md text-center">
          <Link to="/" className="inline-flex items-center gap-2 mb-10 justify-center">
            <img src="https://containerverse.dev/wp-content/uploads/2025/12/cv-logo-white-word.svg" alt="Containerverse Membership" className="cv-logo-light h-10 w-auto" />
          </Link>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-10">
            <AlertCircle size={40} className="mx-auto mb-4 text-red-400" />
            <h1 className="text-xl font-bold text-gray-900 mb-2">Invalid Invitation</h1>
            <p className="text-gray-500 mb-6">{loadError}</p>
            <Link to="/login">
              <Button className="w-full">Go to Login</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ── NEW MEMBER: Intermediate "Join and Sign Up" page ─────────────────────
  if (inviteType === 'new' && !showRegisterForm) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#f0f4ff] via-white to-[#f5f0ff] flex items-center justify-center px-6">
        <div className="w-full max-w-md text-center">
          <Link to="/" className="inline-flex items-center gap-2 mb-10 justify-center">
            <img src="https://containerverse.dev/wp-content/uploads/2025/12/cv-logo-white-word.svg" alt="Containerverse Membership" className="cv-logo-light h-10 w-auto" />
          </Link>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-10">
            <div className="w-14 h-14 rounded-2xl bg-[#eef2ff] flex items-center justify-center mx-auto mb-4">
              <UserPlus size={28} className="text-[#3b5bdb]" />
            </div>
            <h1 className="text-xl font-bold text-gray-900 mb-2">Join {invitation.projectName}</h1>
            <p className="text-gray-500 mb-6">
              You've been invited! Create your account to join and get started.
            </p>
            {isLoggedIn ? (
              <>
                <p className="text-sm text-gray-600 mb-4">
                  You are currently logged in as <span className="font-semibold">{user?.email}</span>
                </p>
                <Button 
                  className="w-full" 
                  onClick={() => {
                    logout();
                    setShowRegisterForm(true);
                  }}
                >
                  Log out to sign up
                </Button>
              </>
            ) : (
              <Button className="w-full" onClick={() => setShowRegisterForm(true)}>
                Continue to sign up
              </Button>
            )}
            <p className="mt-4 text-sm text-gray-400">
              Already have an account?{' '}
              <Link
                to={`/login?inviteToken=${encodeURIComponent(token ?? '')}&email=${encodeURIComponent(invitation?.email ?? '')}`}
                className="text-[#3b5bdb] hover:underline font-medium"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── Logged-in with correct account → always show accept page ──────────────
  if (isLoggedIn && !isInviteForDifferentLoggedInUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#f0f4ff] via-white to-[#f5f0ff] flex items-center justify-center px-6">
        <div className="w-full max-w-md text-center">
          <Link to="/" className="inline-flex items-center gap-2 mb-10 justify-center">
            <img src="https://containerverse.dev/wp-content/uploads/2025/12/cv-logo-white-word.svg" alt="Containerverse Membership" className="cv-logo-light h-10 w-auto" />
          </Link>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-10">
            <div className="w-14 h-14 rounded-2xl bg-[#eef2ff] flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 size={28} className="text-[#3b5bdb]" />
            </div>
            <h1 className="text-xl font-bold text-gray-900 mb-2">You've been invited!</h1>
            <p className="text-gray-500 mb-1">
              You're already logged in. Accept the invitation to join
            </p>
            <p className="font-semibold text-gray-800 mb-6">{invitation?.projectName}</p>
            {acceptError && (
              <p className="text-sm text-red-500 mb-4">{acceptError}</p>
            )}
            <Button className="w-full" loading={accepting} onClick={handleAcceptAuthenticated}>
              Accept &amp; Join
            </Button>
            <button
              onClick={() => navigate('/dashboard')}
              className="mt-3 text-sm text-gray-400 hover:text-gray-600 cursor-pointer"
            >
              Decline
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Wrong account → ask to logout and sign in with correct account ────────
  if (isInviteForDifferentLoggedInUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#f0f4ff] via-white to-[#f5f0ff] flex items-center justify-center px-6">
        <div className="w-full max-w-md text-center">
          <Link to="/" className="inline-flex items-center gap-2 mb-10 justify-center">
            <img src="https://containerverse.dev/wp-content/uploads/2025/12/cv-logo-white-word.svg" alt="Containerverse Membership" className="cv-logo-light h-10 w-auto" />
          </Link>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-10">
            <AlertCircle size={40} className="mx-auto mb-4 text-amber-500" />
            <h1 className="text-xl font-bold text-gray-900 mb-2">Invitation is for another account</h1>
            <p className="text-gray-500 mb-1">This invite was sent to</p>
            <p className="font-semibold text-gray-900 mb-1">{invitation?.email}</p>
            <p className="text-sm text-gray-500 mb-6">You are currently logged in as {user?.email}.</p>

            <Button
              className="w-full"
              onClick={() => {
                logout();
                navigate(`/login?inviteToken=${encodeURIComponent(token ?? '')}&email=${encodeURIComponent(invitation?.email ?? '')}`);
              }}
            >
              Log out and sign in to accept
            </Button>

            <button
              onClick={() => navigate('/dashboard')}
              className="mt-3 text-sm text-gray-400 hover:text-gray-600 cursor-pointer"
            >
              Back to dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── EXISTING MEMBER: Not logged in → prompt to sign in ────────────────────
  if (inviteType === 'existing' && !isLoggedIn) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#f0f4ff] via-white to-[#f5f0ff] flex items-center justify-center px-6">
        <div className="w-full max-w-md text-center">
          <Link to="/" className="inline-flex items-center gap-2 mb-10 justify-center">
            <img src="https://containerverse.dev/wp-content/uploads/2025/12/cv-logo-white-word.svg" alt="Containerverse Membership" className="cv-logo-light h-10 w-auto" />
          </Link>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-10">
            <div className="w-14 h-14 rounded-2xl bg-[#eef2ff] flex items-center justify-center mx-auto mb-4">
              <Lock size={28} className="text-[#3b5bdb]" />
            </div>
            <h1 className="text-xl font-bold text-gray-900 mb-2">Sign in to accept</h1>
            <p className="text-gray-500 mb-1">
              You need to log in to accept this invitation to
            </p>
            <p className="font-semibold text-gray-800 mb-6">{invitation.projectName}</p>
            <Button 
              className="w-full" 
              onClick={() => navigate(`/login?inviteToken=${encodeURIComponent(token ?? '')}&email=${encodeURIComponent(invitation?.email ?? '')}`)}
            >
              Continue to sign in
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ── Registration form (for new members) ───────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f0f4ff] via-white to-[#f5f0ff] flex items-center justify-center px-6 py-10">
      <div className="w-full max-w-md">
        {/* Logo */}
        <Link to="/" className="inline-flex items-center gap-2 mb-10 justify-center w-full">
          <img src="https://containerverse.dev/wp-content/uploads/2025/12/cv-logo-white-word.svg" alt="Containerverse Membership" className="cv-logo-light h-10 w-auto" />
        </Link>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="w-14 h-14 rounded-2xl bg-[#eef2ff] flex items-center justify-center mx-auto mb-4">
              <UserPlus size={26} className="text-[#3b5bdb]" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">You've been invited!</h1>
            <p className="text-sm text-gray-500 mt-1">
              Create your account to join{' '}
              <span className="font-semibold text-gray-800">{invitation.projectName}</span>
            </p>
          </div>

          {/* Invitation badge */}
          <div className="flex items-center gap-2 p-3 mb-6 bg-[#f0f4ff] rounded-xl border border-[#3b5bdb]/20">
            <CheckCircle2 size={16} className="text-[#3b5bdb] shrink-0" />
            <p className="text-sm text-[#3b5bdb]">
              Valid invitation — expires{' '}
              {new Date(invitation.expiresAt).toLocaleDateString('en-GB', {
                day: 'numeric', month: 'short', year: 'numeric',
              })}
            </p>
          </div>

          {error && (
            <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm flex items-center gap-2">
              <Lock size={14} className="shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="First Name"
                placeholder="John"
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                required
              />
              <Input
                label="Last Name"
                placeholder="Doe"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                required
              />
            </div>

            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              // Lock email field if the invitation was email-targeted
              readOnly={!!invitation.email}
              className={invitation.email ? 'bg-gray-50 cursor-not-allowed' : ''}
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="Min. 8 characters"
              value={form.password}
              onChange={(e) => {
                const pw = e.target.value;
                setForm({ ...form, password: pw });
                if (pw === form.confirmPassword) setError('');
              }}
              required
            />
            <PasswordStrengthHint password={form.password} />

            <Input
              label="Confirm Password"
              type="password"
              placeholder="Re-enter password"
              value={form.confirmPassword}
              onChange={(e) => {
                const cp = e.target.value;
                setForm({ ...form, confirmPassword: cp });
                if (form.password === cp) setError('');
              }}
              required
            />

            <Button type="submit" loading={submitting} className="w-full" size="lg">
              Create Account & Join
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-gray-400">
            Already have an account?{' '}
            <Link
              to={`/login?inviteToken=${encodeURIComponent(token ?? '')}&email=${encodeURIComponent(invitation?.email ?? '')}`}
              className="text-[#3b5bdb] hover:underline font-medium"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
