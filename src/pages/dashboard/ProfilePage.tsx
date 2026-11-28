import { useState, useRef, useEffect } from 'react';
import { Camera, Save, Lock, User, BadgeCheck, Phone, Link2, ShieldCheck, ShieldOff } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useProject } from '@/contexts/ProjectContext';
import { authApi } from '@/api/auth';
import { socialLinkApi } from '@/api/social';
import PhoneInputWithPrefix from '@/components/ui/PhoneInputWithPrefix';
import type { Setup2FAResponse } from '@/types';

/** Compress and resize an image file to a JPEG, max 512×512, quality 0.82 */
function compressImage(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const MAX = 512;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > MAX || height > MAX) {
        if (width > height) { height = Math.round((height * MAX) / width); width = MAX; }
        else { width = Math.round((width * MAX) / height); height = MAX; }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) { reject(new Error('Compression failed')); return; }
          resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.82,
      );
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Invalid image')); };
    img.src = url;
  });
}

// ─── Social Link Row ──────────────────────────────────────────────────────────
const SOCIAL_PREFIXES: Record<string, string> = {
  facebook: 'https://facebook.com/',
  instagram: 'https://instagram.com/',
  whatsapp: 'https://wa.me/',
  email: 'mailto:',
};

function extractSocialHandle(url: string, prefix: string): string {
  if (!url) return '';
  const stripped = url.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const prefixClean = prefix.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  if (stripped.toLowerCase().startsWith(prefixClean.toLowerCase())) {
    return stripped.slice(prefixClean.length).replace(/^\/+/, '');
  }
  if (!url.includes('/')) return url;
  return url;
}

function SocialLinkRow({ channel, label, placeholder, emoji, initialValue, saving, onSave }: {
  channel: string; label: string; placeholder: string; emoji: string;
  initialValue: string; saving: boolean; onSave: (url: string) => void;
}) {
  const prefix = SOCIAL_PREFIXES[channel];
  const [value, setValue] = useState(prefix ? extractSocialHandle(initialValue, prefix) : initialValue);
  // Keep in sync when parent loads data
  useEffect(() => { setValue(prefix ? extractSocialHandle(initialValue, prefix) : initialValue); }, [initialValue, prefix]);
  const resolvedUrl = prefix && value.trim() ? `${prefix}${value.trim()}` : value.trim();
  const isDirty = resolvedUrl !== (initialValue || '').trim();

  return (
    <div className="flex items-center gap-2">
      <span className="text-lg w-6 text-center">{emoji}</span>
      <div className="flex-1 min-w-0">
        <label className="block text-xs font-medium text-gray-500 mb-0.5">{label}</label>
        {prefix ? (
          <div className="flex">
            <span className="inline-flex items-center px-2.5 py-1.5 rounded-l-lg border border-r-0 border-gray-200 bg-gray-50 text-xs text-gray-500 whitespace-nowrap">{prefix.replace('https://', '')}</span>
            <input
              type="text"
              value={value}
              onChange={e => setValue(e.target.value.replace(/\s/g, ''))}
              onBlur={() => { if (isDirty && value.trim()) onSave(resolvedUrl); }}
              onKeyDown={e => { if (e.key === 'Enter' && isDirty && value.trim()) onSave(resolvedUrl); }}
              placeholder={placeholder}
              className="flex-1 min-w-0 px-3 py-1.5 border border-gray-200 rounded-r-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
            />
          </div>
        ) : (
          <input
            type="url"
            value={value}
            onChange={e => setValue(e.target.value)}
            onBlur={() => { if (isDirty && value.trim()) onSave(resolvedUrl); }}
            onKeyDown={e => { if (e.key === 'Enter' && isDirty && value.trim()) onSave(resolvedUrl); }}
            placeholder={placeholder}
            className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
          />
        )}
      </div>
      {isDirty && value.trim() && (
        <button
          onClick={() => onSave(resolvedUrl)}
          disabled={saving}
          className="shrink-0 px-3 py-1.5 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors mt-4"
        >
          {saving ? '…' : 'Save'}
        </button>
      )}
    </div>
  );
}

function TwoFactorAuthCard() {
  const { user, refreshProfile } = useAuth();
  const [setup, setSetup] = useState<Setup2FAResponse | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [showDisable, setShowDisable] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');

  const handleSetup = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await authApi.setup2FA();
      const data = (res.data as any)?.data;
      if (data?.secret) setSetup(data);
      else setMsg({ type: 'error', text: 'Failed to initialise 2FA.' });
    } catch {
      setMsg({ type: 'error', text: 'Could not start 2FA setup.' });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) { setMsg({ type: 'error', text: 'Enter the 6-digit code.' }); return; }
    setSaving(true);
    setMsg(null);
    try {
      await authApi.confirm2FA(code);
      await refreshProfile();
      setSetup(null);
      setCode('');
      setMsg({ type: 'success', text: 'Two-factor authentication enabled!' });
    } catch {
      setMsg({ type: 'error', text: 'Invalid code — please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (disableCode.length !== 6) { setMsg({ type: 'error', text: 'Enter the 6-digit code.' }); return; }
    setSaving(true);
    setMsg(null);
    try {
      await authApi.disable2FA(disablePassword, disableCode);
      await refreshProfile();
      setShowDisable(false);
      setDisablePassword('');
      setDisableCode('');
      setMsg({ type: 'success', text: 'Two-factor authentication disabled.' });
    } catch {
      setMsg({ type: 'error', text: 'Could not disable 2FA — check your password and code.' });
    } finally {
      setSaving(false);
    }
  };

  const enabled = !!user?.totpEnabled;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
      <h2 className="text-base font-semibold text-gray-800 mb-4 flex items-center gap-2">
        {enabled
          ? <ShieldCheck size={18} className="text-emerald-500" />
          : <ShieldOff size={18} className="text-gray-400" />}
        Two-Factor Authentication
      </h2>

      {/* Status badge */}
      <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium mb-4 ${
        enabled ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-gray-50 text-gray-500 border border-gray-200'
      }`}>
        <span className={`w-1.5 h-1.5 rounded-full ${enabled ? 'bg-emerald-500' : 'bg-gray-400'}`} />
        {enabled ? 'Enabled' : 'Disabled'}
      </div>

      {/* ── Enable flow ─── */}
      {!enabled && !setup && (
        <div>
          <p className="text-sm text-gray-500 mb-3">
            Add an extra layer of security by requiring a code from your authenticator app when you log in.
          </p>
          <button onClick={handleSetup} disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors">
            <ShieldCheck size={15} />
            {saving ? 'Setting up…' : 'Enable 2FA'}
          </button>
        </div>
      )}

      {/* ── QR / confirm step ─── */}
      {!enabled && setup && (
        <form onSubmit={handleConfirm} className="space-y-4">
          <p className="text-sm text-gray-600">
            Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.), then enter the 6-digit code below to confirm.
          </p>
          <div className="flex justify-center">
            <img src={setup.qrCode} alt="2FA QR Code" className="w-48 h-48 rounded-lg border" />
          </div>
          <div>
            <p className="text-xs text-gray-500 mb-1">Or enter this secret manually:</p>
            <code className="block text-xs bg-gray-100 rounded-lg p-2 text-center font-mono select-all break-all">
              {setup.secret}
            </code>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Verification Code</label>
            <input type="text" inputMode="numeric" maxLength={6} value={code}
              onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm text-center tracking-[0.3em] focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              placeholder="000000" autoComplete="one-time-code" />
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors">
              {saving ? 'Verifying…' : 'Confirm & Enable'}
            </button>
            <button type="button" onClick={() => { setSetup(null); setCode(''); setMsg(null); }}
              className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* ── Disable flow ─── */}
      {enabled && !showDisable && (
        <div>
          <p className="text-sm text-gray-500 mb-3">
            Your account is protected with two-factor authentication.
          </p>
          <button onClick={() => { setShowDisable(true); setMsg(null); }}
            className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 text-sm rounded-lg hover:bg-red-100 border border-red-200 transition-colors">
            <ShieldOff size={15} />
            Disable 2FA
          </button>
        </div>
      )}

      {enabled && showDisable && (
        <form onSubmit={handleDisable} className="space-y-4">
          <p className="text-sm text-gray-600">
            Enter your password and a current authenticator code to disable two-factor authentication.
          </p>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input type="password" value={disablePassword} onChange={e => setDisablePassword(e.target.value)} required
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              placeholder="Your account password" autoComplete="current-password" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Authenticator Code</label>
            <input type="text" inputMode="numeric" maxLength={6} value={disableCode}
              onChange={e => setDisableCode(e.target.value.replace(/\D/g, ''))}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm text-center tracking-[0.3em] focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              placeholder="000000" autoComplete="one-time-code" />
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors">
              {saving ? 'Disabling…' : 'Confirm Disable'}
            </button>
            <button type="button" onClick={() => { setShowDisable(false); setDisablePassword(''); setDisableCode(''); setMsg(null); }}
              className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors">
              Cancel
            </button>
          </div>
        </form>
      )}

      {msg && (
        <p className={`mt-3 text-sm ${msg.type === 'success' ? 'text-green-600' : 'text-red-500'}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}

export default function ProfilePage() {
  const { user, refreshProfile } = useAuth();
  const { activeProject, activeMembershipExpiry, isMembershipExpired, activeMemberRole } = useProject();

  // ── Edit profile state ────────────────────────────────────────────────
  const toDateOnly = (v?: string) => v ? v.split('T')[0] : '';
  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName]   = useState(user?.lastName ?? '');
  const [phone, setPhone]                 = useState(user?.phone ?? '');
  const [dateOfBirth, setDateOfBirth]     = useState(toDateOnly(user?.dateOfBirth));
  const [gender, setGender]               = useState(user?.gender ?? '');
  const [identityNumber, setIdentityNumber] = useState(user?.identityNumber ?? '');
  const [incomeTaxNo, setIncomeTaxNo]     = useState(user?.incomeTaxNo ?? '');
  const [nationality, setNationality]     = useState(user?.nationality ?? '');
  const [profileMsg, setProfileMsg]     = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);

  // Sync form fields when the async profile fetch completes after page refresh
  useEffect(() => {
    if (user?.firstName !== undefined) setFirstName(user.firstName ?? '');
    if (user?.lastName !== undefined)  setLastName(user.lastName ?? '');
    if (user?.phone !== undefined)         setPhone(user.phone ?? '');
    if (user?.dateOfBirth !== undefined)   setDateOfBirth(toDateOnly(user.dateOfBirth));
    if (user?.gender !== undefined)        setGender(user.gender ?? '');
    if (user?.identityNumber !== undefined) setIdentityNumber(user.identityNumber ?? '');
    if (user?.incomeTaxNo !== undefined)   setIncomeTaxNo(user.incomeTaxNo ?? '');
    if (user?.nationality !== undefined)   setNationality(user.nationality ?? '');
  }, [user?.firstName, user?.lastName, user?.phone, user?.dateOfBirth, user?.gender, user?.identityNumber, user?.incomeTaxNo, user?.nationality]);

  // ── Social links state ────────────────────────────────────────────────
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({});
  const [socialSaving, setSocialSaving] = useState<string | null>(null);
  const [socialMsg, setSocialMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    socialLinkApi.getMyLinks().then(res => {
      const map: Record<string, string> = {};
      ((res.data as any)?.data ?? []).forEach((l: { channel: string; url: string }) => {
        map[l.channel] = l.url;
      });
      setSocialLinks(map);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (user?.avatarUrl) setAvatarPreview(user.avatarUrl);
  }, [user?.avatarUrl]);

  // ── Change password state ─────────────────────────────────────────────
  const [oldPassword, setOldPassword]   = useState('');
  const [newPassword, setNewPassword]   = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg]               = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [pwSaving, setPwSaving]         = useState(false);

  // ── Avatar state ──────────────────────────────────────────────────────
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user?.avatarUrl ?? null);
  const [avatarFile, setAvatarFile]       = useState<File | null>(null);
  const [avatarMsg, setAvatarMsg]         = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [avatarSaving, setAvatarSaving]   = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setAvatarMsg({ type: 'error', text: 'File must be under 5 MB.' });
      return;
    }
    setAvatarMsg(null);
    try {
      const compressed = await compressImage(file);
      setAvatarFile(compressed);
      setAvatarPreview(URL.createObjectURL(compressed));
    } catch {
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const handleAvatarUpload = async () => {
    if (!avatarFile) return;
    setAvatarSaving(true);
    setAvatarMsg(null);
    try {
      await authApi.uploadAvatar(avatarFile);
      await refreshProfile();
      setAvatarMsg({ type: 'success', text: 'Profile picture updated.' });
      setAvatarFile(null);
    } catch (err: any) {
      setAvatarMsg({ type: 'error', text: err?.response?.data?.message ?? 'Upload failed.' });
    } finally {
      setAvatarSaving(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg(null);
    try {
      await authApi.updateProfile({
        firstName,
        lastName,
        phone,
        dateOfBirth:    dateOfBirth || undefined,
        gender:         gender || undefined,
        identityNumber: identityNumber || undefined,
        incomeTaxNo:    incomeTaxNo || undefined,
        nationality:    nationality || undefined,
      });
      await refreshProfile();
      setProfileMsg({ type: 'success', text: 'Profile updated.' });
    } catch (err: any) {
      setProfileMsg({ type: 'error', text: err?.response?.data?.message ?? 'Update failed.' });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSocialLink = async (channel: string, url: string) => {
    if (!url.trim()) return;
    setSocialSaving(channel);
    setSocialMsg(null);
    try {
      await socialLinkApi.saveLink({ channel, url: url.trim() });
      setSocialLinks(prev => ({ ...prev, [channel]: url.trim() }));
      setSocialMsg({ type: 'success', text: `${channel.charAt(0).toUpperCase() + channel.slice(1)} link saved.` });
      setTimeout(() => setSocialMsg(null), 2500);
    } catch {
      setSocialMsg({ type: 'error', text: 'Failed to save link.' });
    } finally {
      setSocialSaving(null);
    }
  };

  const passwordRules = [
    { label: 'At least 8 characters',      ok: newPassword.length >= 8 },
    { label: 'At least one uppercase letter', ok: /[A-Z]/.test(newPassword) },
    { label: 'At least one lowercase letter', ok: /[a-z]/.test(newPassword) },
    { label: 'At least one number',          ok: /[0-9]/.test(newPassword) },
  ];
  const passwordValid = passwordRules.every(r => r.ok);

  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordValid) {
      setPwMsg({ type: 'error', text: 'Password does not meet the requirements below.' });
      return;
    }
    if (newPassword === oldPassword) {
      setPwMsg({ type: 'error', text: 'New password must be different from your current password.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwMsg({ type: 'error', text: 'New passwords do not match.' });
      return;
    }
    setPwSaving(true);
    setPwMsg(null);
    try {
      await authApi.changePassword({ oldPassword, newPassword });
      setPwMsg({ type: 'success', text: 'Password changed successfully.' });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPwMsg({ type: 'error', text: err?.response?.data?.message ?? 'Password change failed.' });
    } finally {
      setPwSaving(false);
    }
  };

  const displayName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email;
  const initials = (user?.firstName?.charAt(0) ?? user?.email?.charAt(0) ?? 'U').toUpperCase();

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">My Profile</h1>

      {/* ── Avatar Card ─────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <h2 className="text-base font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Camera size={18} className="text-indigo-500" />
          Profile Picture
        </h2>
        <div className="flex items-center gap-6">
          <div
            className="relative w-20 h-20 rounded-full overflow-hidden cursor-pointer group"
            onClick={() => fileInputRef.current?.click()}
          >
            {avatarPreview ? (
              <img src={avatarPreview} alt="avatar" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full gradient-primary flex items-center justify-center text-white text-2xl font-bold">
                {initials}
              </div>
            )}
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <Camera size={20} className="text-white" />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-700">{displayName}</p>
            <p className="text-xs text-gray-500 mt-0.5">{user?.email}</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarChange}
            />
            {avatarFile && (
              <button
                onClick={handleAvatarUpload}
                disabled={avatarSaving}
                className="mt-3 px-4 py-1.5 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                {avatarSaving ? 'Uploading…' : 'Save Picture'}
              </button>
            )}
            {!avatarFile && (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 text-sm text-indigo-600 hover:underline"
              >
                Change picture
              </button>
            )}
          </div>
        </div>
        {avatarMsg && (
          <p className={`mt-3 text-sm ${avatarMsg.type === 'success' ? 'text-green-600' : 'text-red-500'}`}>
            {avatarMsg.text}
          </p>
        )}
      </div>

      {/* ── Edit Profile Card ────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <h2 className="text-base font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <User size={18} className="text-indigo-500" />
          Personal Information
        </h2>
        <form onSubmit={handleProfileSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
              <input
                type="text"
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                placeholder="First name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
              <input
                type="text"
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                placeholder="Last name"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={user?.email ?? ''}
              disabled
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-gray-50 text-gray-400 cursor-not-allowed"
            />
          </div>

          {/* Phone */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
            <PhoneInputWithPrefix
              value={phone}
              onChange={setPhone}
              defaultCountryCode={activeProject?.defaultCountry}
              placeholder="123456789"
              selectClassName="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              inputClassName="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
            />
          </div>

          {/* DOB + Gender */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
              <input
                type="date"
                value={dateOfBirth}
                onChange={e => setDateOfBirth(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
              <select
                value={gender}
                onChange={e => setGender(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none bg-white"
              >
                <option value="">— Not specified —</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          {/* Nationality */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nationality</label>
            <input
              type="text"
              value={nationality}
              onChange={e => setNationality(e.target.value)}
              placeholder="e.g. Malaysian"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
            />
          </div>

          {/* Identity + Tax */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Identity / IC Number</label>
              <input
                type="text"
                value={identityNumber}
                onChange={e => setIdentityNumber(e.target.value)}
                placeholder="e.g. 901231-07-1234"
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Income Tax No.</label>
              <input
                type="text"
                value={incomeTaxNo}
                onChange={e => setIncomeTaxNo(e.target.value)}
                placeholder="e.g. SG12345678"
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              />
            </div>
          </div>
          {profileMsg && (
            <p className={`text-sm ${profileMsg.type === 'success' ? 'text-green-600' : 'text-red-500'}`}>
              {profileMsg.text}
            </p>
          )}
          <div className="pt-1">
            <button
              type="submit"
              disabled={profileSaving}
              className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              <Save size={15} />
              {profileSaving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>

      {/* ── Social Links Card ─────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <h2 className="text-base font-semibold text-gray-800 mb-1 flex items-center gap-2">
          <Link2 size={18} className="text-indigo-500" />
          Social Links
        </h2>
        <p className="text-xs text-gray-400 mb-4">These links power your Membership Card QR codes and are visible when someone scans your card.</p>
        <div className="space-y-3">
          {([
            { channel: 'facebook',  label: 'Facebook',  placeholder: 'yourhandle',  emoji: '📘' },
            { channel: 'instagram', label: 'Instagram', placeholder: 'yourhandle', emoji: '📸' },
            { channel: 'whatsapp',  label: 'WhatsApp',  placeholder: '601234567890',       emoji: '💬' },
            { channel: 'email',     label: 'Email',     placeholder: 'you@example.com',           emoji: '✉️' },
          ] as const).map(({ channel, label, placeholder, emoji }) => {
            const current = socialLinks[channel] ?? '';
            return (
              <SocialLinkRow
                key={channel}
                channel={channel}
                label={label}
                placeholder={placeholder}
                emoji={emoji}
                initialValue={current}
                saving={socialSaving === channel}
                onSave={(url) => handleSocialLink(channel, url)}
              />
            );
          })}
          {socialMsg && (
            <p className={`text-sm ${socialMsg.type === 'success' ? 'text-green-600' : 'text-red-500'}`}>
              {socialMsg.text}
            </p>
          )}
        </div>
      </div>

      {/* ── Change Password Card ─────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <h2 className="text-base font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Lock size={18} className="text-indigo-500" />
          Change Password
        </h2>
        <form onSubmit={handlePasswordSave} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
            <input
              type="password"
              value={oldPassword}
              onChange={e => setOldPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              placeholder="Enter current password"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              required
              autoComplete="new-password"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              placeholder="Min 8 chars, uppercase, lowercase, number"
            />
            {newPassword.length > 0 && (
              <ul className="mt-2 space-y-1">
                {passwordRules.map(r => (
                  <li key={r.label} className={`flex items-center gap-1.5 text-xs ${r.ok ? 'text-green-600' : 'text-gray-400'}`}>
                    <span>{r.ok ? '✓' : '○'}</span>
                    {r.label}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              required
              autoComplete="new-password"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              placeholder="Repeat new password"
            />
          </div>
          {pwMsg && (
            <p className={`text-sm ${pwMsg.type === 'success' ? 'text-green-600' : 'text-red-500'}`}>
              {pwMsg.text}
            </p>
          )}
          <div className="pt-1">
            <button
              type="submit"
              disabled={pwSaving}
              className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              <Lock size={15} />
              {pwSaving ? 'Saving…' : 'Change Password'}
            </button>
          </div>
        </form>
      </div>

      {/* ── Two-Factor Authentication Card ──────────────────────────── */}
      <TwoFactorAuthCard />

      {/* ── Membership Status Card ─────────────────────────────────────── */}
      {activeProject?.membershipEnabled && (() => {
        const isPrivileged = activeMemberRole === 'project_admin' || activeMemberRole === 'admin';
        const showExpired = isMembershipExpired && !isPrivileged;
        return (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="text-base font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <BadgeCheck size={18} className="text-amber-500" />
            Membership — {activeProject.name}
          </h2>

          {showExpired ? (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-100">
              <BadgeCheck size={18} className="text-red-400 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-red-600">Membership Expired</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {activeMembershipExpiry
                    ? `Expired on ${activeMembershipExpiry.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}.`
                    : 'Your membership has expired.'}{' '}
                  Please <a href="/dashboard/membership" className="text-[#3b5bdb] underline">renew</a> to restore access.
                </p>
              </div>
            </div>
          ) : activeMembershipExpiry && activeMembershipExpiry.getFullYear() > 1971 ? (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-100">
              <BadgeCheck size={18} className="text-emerald-500 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-emerald-700">Membership Active</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  Valid until{' '}
                  <span className="font-medium text-gray-700">
                    {activeMembershipExpiry.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                  </span>
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-gray-50 border border-gray-100">
              <BadgeCheck size={18} className="text-gray-300 shrink-0" />
              <div>
                <p className="text-sm text-gray-500">No membership on record.</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  Visit the <a href="/dashboard/membership" className="text-[#3b5bdb] underline">membership page</a> to purchase or extend.
                </p>
              </div>
            </div>
          )}
        </div>
        );
      })()}
    </div>
  );
}
