import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users, UserPlus, Search, ChevronLeft, ChevronRight,
  ShieldOff, X, Loader2, Pencil, BadgeCheck, ChevronDown, ChevronUp, Eye,
  Phone, CheckCircle2, AlertCircle, ShieldCheck, EyeOff, MinusCircle, Download,
  UserCheck, Key, Shield, UserX, Ticket, MessageCircle, Cake,
} from 'lucide-react';
import SendBirthdayVoucherModal from '@/components/birthday/SendBirthdayVoucherModal';
import { useToast } from '@/components/ui/Toast';
import { useProject } from '@/contexts/ProjectContext';
import { useAuth } from '@/contexts/AuthContext';
import { membersApi } from '@/api/members';
import { creditApi, type CustomerLookupResponse } from '@/api/credit';
import type { ProjectMember, MemberRanking } from '@/types';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import PhoneInputWithPrefix from '@/components/ui/PhoneInputWithPrefix';

// ─── Role badge ───────────────────────────────────────────────────────────────
const ROLE_LABELS: Record<string, string> = {
  project_admin: 'Admin',
  admin: 'Moderator',
  user: 'Customer',
};
const ROLE_CLASSES: Record<string, string> = {
  project_admin: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  admin: 'bg-amber-100 text-amber-700 border-amber-200',
  user: 'bg-gray-100 text-gray-600 border-gray-200',
};

function RoleBadge({ role }: { role: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${ROLE_CLASSES[role] ?? 'bg-gray-100 text-gray-600 border-gray-200'}`}>
      {ROLE_LABELS[role] ?? role}
    </span>
  );
}

// ─── View Member modal (read-only) ───────────────────────────────────────────
function ViewMemberModal({ member, showMembership, onClose, onEdit, onSendBalance, sendingBalance, onSendBirthdayVoucher }: {
  member: ProjectMember;
  showMembership: boolean;
  onClose: () => void;
  onEdit: () => void;
  onSendBalance?: (member: ProjectMember) => void;
  sendingBalance?: boolean;
  onSendBirthdayVoucher?: (member: ProjectMember) => void;
}) {
  const isStaff = member.memberRole === 'project_admin' || member.memberRole === 'admin';
  const fullName = [member.firstName, member.lastName].filter(Boolean).join(' ') || member.email;

  const formatDate = (d?: string) => {
    if (!d) return '—';
    const dt = new Date(d);
    return isNaN(dt.getTime()) ? d : dt.toLocaleDateString();
  };

  const membershipStatus = (() => {
    if (!member.membershipExpiresAt) return null;
    const exp = new Date(member.membershipExpiresAt);
    const expired = new Date() > exp;
    return { expired, date: exp.toLocaleDateString() };
  })();

  const InfoRow = ({ label, value }: { label: string; value?: string }) => (
    <div className="flex justify-between items-start py-2 border-b border-[var(--border-subtle)] last:border-0">
      <span className="text-xs text-[var(--text-4)] font-medium shrink-0 w-36">{label}</span>
      <span className="text-xs text-[var(--text-1)] font-medium text-right break-all">{value || '—'}</span>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-[var(--bg-surface)] rounded-2xl shadow-xl w-full max-w-lg relative max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="sticky top-0 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-6 py-4 flex items-center justify-between rounded-t-2xl z-10">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isStaff ? 'bg-amber-500/10 text-amber-600' : 'bg-indigo-50 text-[#3b5bdb]'}`}>
              <span className="text-sm font-bold">
                {(member.firstName?.[0] ?? member.phone?.[0] ?? '?').toUpperCase()}
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-[var(--text-1)] text-sm">{fullName}</h3>
                {isStaff && <RoleBadge role={member.memberRole} />}
              </div>
              <p className="text-xs font-mono text-[var(--text-4)]">{member.email || member.phone || 'No contact'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onEdit}
              className="p-2 rounded-lg hover:bg-indigo-50 text-[var(--text-4)] hover:text-[#3b5bdb] transition-colors cursor-pointer"
              title="Edit member"
            >
              <Pencil size={15} />
            </button>
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-[var(--hover-bg)] text-[var(--text-4)] hover:text-[var(--text-2)] transition-colors cursor-pointer">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="px-6 py-4 space-y-5">
          {/* Identity */}
          <div>
            <p className="text-[10px] font-bold text-[var(--text-4)] uppercase tracking-widest mb-2">
              {isStaff ? 'Staff Information' : 'Registration Information'}
            </p>
            <div className="bg-[var(--hover-bg)] rounded-xl px-4 py-1">
              <InfoRow label="Title / Salutation" value={member.gender} />
              <InfoRow label="First Name" value={member.firstName} />
              <InfoRow label="Last Name" value={member.lastName} />
              <InfoRow label="Email" value={member.email} />
              {(!isStaff || member.phone) && <InfoRow label="Phone" value={member.phone} />}
              {!isStaff && (
                <>
                  <InfoRow label="Date of Birth" value={formatDate(member.dateOfBirth)} />
                  <InfoRow label="Nationality" value={member.nationality} />
                  <InfoRow label="Identity / IC Number" value={member.identityNumber} />
                </>
              )}
            </div>
          </div>

          {/* Account details */}
          <div>
            <p className="text-[10px] font-bold text-[var(--text-4)] uppercase tracking-widest mb-2">Account Status</p>
            <div className="bg-[var(--hover-bg)] rounded-xl px-4 py-1">
              <InfoRow label="Role" value={ROLE_LABELS[member.memberRole] ?? member.memberRole} />
              <InfoRow label="Status" value={member.memberStatus === 'Y' ? 'Active' : 'Inactive'} />
              <InfoRow label="Joined On" value={formatDate(member.createdAt)} />
              {!isStaff && showMembership && (
                <div className="flex justify-between items-start py-2 border-b border-[var(--border-subtle)] last:border-0">
                  <span className="text-xs text-[var(--text-4)] font-medium shrink-0 w-36">Membership Expiry</span>
                  {membershipStatus ? (
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${membershipStatus.expired ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'}`}>
                      <BadgeCheck size={11} />
                      {membershipStatus.expired ? `Expired (${membershipStatus.date})` : membershipStatus.date}
                    </span>
                  ) : (
                    <span className="text-xs text-[var(--text-1)] font-medium">—</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Extended Profile */}
          {(!isStaff || member.adminNotes) && (
            <div>
              <p className="text-[10px] font-bold text-[var(--text-4)] uppercase tracking-widest mb-2">Additional Information</p>
              <div className="bg-[var(--hover-bg)] rounded-xl px-4 py-1">
                {!isStaff && <InfoRow label="Occupation" value={member.occupation} />}
                {!isStaff && <InfoRow label="Emergency Contact" value={member.emergencyContactName} />}
                {!isStaff && <InfoRow label="Emergency Phone" value={member.emergencyContactPhone} />}
                <InfoRow label="Admin Notes" value={member.adminNotes} />
              </div>
            </div>
          )}

          {member.phone && onSendBalance && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onSendBalance(member)}
                disabled={sendingBalance}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {sendingBalance ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <MessageCircle size={15} />
                )}
                <span>Send Current Balance via WhatsApp</span>
              </button>
            </div>
          )}

          {!isStaff && onSendBirthdayVoucher && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => onSendBirthdayVoucher(member)}
                className="w-full py-2.5 px-4 rounded-xl bg-pink-500 hover:bg-pink-600 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <Cake size={15} />
                <span>Send Birthday Voucher (WhatsApp)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Edit Member modal ───────────────────────────────────────────────────────
function EditMemberModal({
  member,
  showMembership,
  defaultCountryCode,
  onClose,
  onSaved,
}: {
  member: ProjectMember;
  showMembership: boolean;
  defaultCountryCode?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isStaff = member.memberRole === 'project_admin' || member.memberRole === 'admin';
  const [tab, setTab] = useState<'profile' | 'pin'>('profile');
  const [salutation, setSalutation] = useState(member.gender ?? 'Mr.');
  const [firstName, setFirstName] = useState(member.firstName ?? '');
  const [lastName, setLastName] = useState(member.lastName ?? '');
  const [phone, setPhone] = useState(member.phone ?? '');
  const [dob, setDob] = useState(
    member.dateOfBirth ? member.dateOfBirth.split('T')[0] : ''
  );
  const [occupation, setOccupation] = useState(member.occupation ?? '');
  const [emergencyName, setEmergencyName] = useState(member.emergencyContactName ?? '');
  const [emergencyPhone, setEmergencyPhone] = useState(member.emergencyContactPhone ?? '');
  const [adminNotes, setAdminNotes] = useState(member.adminNotes ?? '');

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!isStaff && !firstName.trim()) {
        throw new Error('First name is required.');
      }
      return membersApi.updateMember({
        memberId: member.id,
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim(),
        phone: phone || undefined,
        gender: salutation || undefined,
        dateOfBirth: dob ? (new Date(dob + 'T00:00:00Z').toISOString() as any) : undefined,
        occupation: occupation || undefined,
        emergencyContactName: emergencyName || undefined,
        emergencyContactPhone: emergencyPhone || undefined,
        adminNotes: adminNotes || undefined,
      });
    },
    onSuccess: () => {
      setError('');
      setSuccessMsg('Profile updated successfully.');
      onSaved();
      setTimeout(() => onClose(), 1200);
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
        || (err as Error)?.message;
      setError(msg ?? 'Failed to update member.');
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 cursor-pointer">
          <X size={18} />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isStaff ? 'bg-amber-50 text-amber-600' : 'bg-indigo-50 text-[#3b5bdb]'}`}>
            <Pencil size={16} />
          </div>
          <div>
            <h3 className="font-bold text-gray-900">{isStaff ? 'Edit Staff Profile' : 'Edit Member Details'}</h3>
            <p className="text-xs text-gray-400">
              {firstName || lastName
                ? `${firstName} ${lastName}`.trim()
                : (member.email || member.phone)}
            </p>
          </div>
        </div>

        {/* Tabs (only show PIN tab for customer accounts) */}
        {!isStaff && (
          <div className="flex border-b border-gray-100 mb-4">
            {(['profile', 'pin'] as const).map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 py-2 text-xs font-bold uppercase tracking-wide transition-colors ${
                  tab === t
                    ? 'border-b-2 border-[#3b5bdb] text-[#3b5bdb]'
                    : 'text-gray-400 hover:text-gray-600'
                }`}
              >
                {t === 'profile' ? 'Registration Fields' : '🔑 Security PIN'}
              </button>
            ))}
          </div>
        )}

        {tab === 'profile' && (
          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
            {/* Salutation / Title */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1">Title / Salutation</label>
              <div className="flex gap-2">
                {(['Mr.', 'Ms.', 'Mrs.'] as const).map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSalutation(s)}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all border ${
                      salutation === s
                        ? 'bg-[var(--brand-hex)] text-white border-[var(--brand-hex)]'
                        : 'border-gray-200 text-gray-700 hover:border-gray-300 bg-gray-50'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Name */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1">
                  First Name {!isStaff && <span className="text-red-500">*</span>}
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={e => setFirstName(e.target.value)}
                  placeholder="e.g. John"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1">
                  Last Name
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={e => setLastName(e.target.value)}
                  placeholder="e.g. Doe"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300"
                />
              </div>
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1">Phone Number</label>
              <PhoneInputWithPrefix
                value={phone}
                onChange={setPhone}
                placeholder="171234567"
              />
            </div>

            {/* Date of Birth */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1">Date of Birth</label>
              <input
                type="date"
                value={dob}
                onChange={e => setDob(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300"
              />
            </div>

            {/* Occupation */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1">Occupation</label>
              <input
                type="text"
                value={occupation}
                onChange={e => setOccupation(e.target.value)}
                placeholder="e.g. Accountant"
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300"
              />
            </div>

            {/* Emergency contact */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1">Emergency Contact Name</label>
              <input
                type="text"
                value={emergencyName}
                onChange={e => setEmergencyName(e.target.value)}
                placeholder="Full name"
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1">Emergency Contact Phone</label>
              <PhoneInputWithPrefix
                value={emergencyPhone}
                onChange={setEmergencyPhone}
                defaultCountryCode={defaultCountryCode}
                placeholder="123456789"
                selectClassName="px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white"
                inputClassName="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300"
              />
            </div>

            {/* Admin notes */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1">Admin Notes</label>
              <textarea
                rows={2}
                value={adminNotes}
                onChange={e => setAdminNotes(e.target.value)}
                placeholder="Internal notes (not visible to member)"
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300 resize-none"
              />
            </div>
          </div>
        )}

        {tab === 'pin' && (
          <div className="space-y-4">
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
              <p className="text-xs text-amber-800 font-medium">
                Reset the customer's 4–6 digit Security PIN used for counter credit redemption.
              </p>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">New Security PIN</label>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 focus-within:border-emerald-500">
                <ShieldCheck size={16} className="text-gray-400 shrink-0" />
                <input
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={6}
                  value={newPin}
                  onChange={e => setNewPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 4-6 digit PIN"
                  className="flex-1 bg-transparent outline-none text-sm font-mono tracking-widest text-gray-900"
                />
                <button type="button" onClick={() => setShowPin(v => !v)} className="text-gray-400 hover:text-gray-600 cursor-pointer">
                  {showPin ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">Confirm Security PIN</label>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 focus-within:border-emerald-500">
                <ShieldCheck size={16} className="text-gray-400 shrink-0" />
                <input
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={6}
                  value={confirmPin}
                  onChange={e => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="Confirm 4-6 digit PIN"
                  className="flex-1 bg-transparent outline-none text-sm font-mono tracking-widest text-gray-900"
                />
              </div>
            </div>
          </div>
        )}

        {error && <p className="text-sm text-red-500 mt-3">{error}</p>}
        {successMsg && <p className="text-sm text-emerald-600 mt-3 font-medium">{successMsg}</p>}

        <div className="flex gap-2 pt-4">
          {tab === 'pin' ? (
            <Button
              className="flex-1 bg-amber-500 hover:bg-amber-600 text-white font-bold"
              disabled={!newPin || newPin.length < 4 || newPin !== confirmPin}
              onClick={async () => {
                setError('');
                if (newPin.length < 4) { setError('PIN must be at least 4 digits'); return; }
                if (newPin !== confirmPin) { setError('PINs do not match'); return; }
                try {
                  const targetPhone = member.phone || member.email || '';
                  await creditApi.resetPin(targetPhone, newPin);
                  setSuccessMsg('Security PIN reset successfully!');
                  setNewPin(''); setConfirmPin('');
                  setTimeout(() => { setSuccessMsg(''); onClose(); }, 1200);
                } catch (err: any) {
                  setError(err?.response?.data?.detail ?? err?.response?.data?.error ?? 'Failed to reset PIN.');
                }
              }}
            >
              Reset Security PIN
            </Button>
          ) : (
            <Button className="flex-1" loading={updateMutation.isPending} onClick={() => updateMutation.mutate()}>
              Save Changes
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </div>
  );
}

// ─── Spend Credit Modal ───────────────────────────────────────────────────────
function SpendCreditModal({ member, onClose, onSuccess }: {
  member: ProjectMember;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [pin, setPin] = useState('');
  const [description, setDescription] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const phone = member.phone || member.email || '';

  const spendMutation = useMutation({
    mutationFn: () => creditApi.spend({
      phone,
      amount: parseFloat(amount),
      securityPin: pin,
      description: description.trim() || 'Counter expense deduction',
    }),
    onSuccess: (res) => {
      const data = (res.data as any)?.data ?? res.data;
      setSuccessMsg(`Successfully spent RM ${parseFloat(amount).toFixed(2)}. New balance: RM ${(data?.newBalance ?? 0).toFixed(2)}`);
      setError('');
      onSuccess();
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.detail ?? err?.response?.data?.error ?? err?.response?.data?.message ?? 'Spend failed. Verify PIN & balance.';
      setError(msg);
    },
  });

  const handleSubmit = () => {
    setError('');
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { setError('Enter a valid amount.'); return; }
    if (pin.length < 4) { setError('Security PIN must be at least 4 digits.'); return; }
    spendMutation.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-[var(--bg-surface)] rounded-2xl shadow-xl w-full max-w-md my-auto" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <MinusCircle size={20} className="text-amber-500" />
            </div>
            <div>
              <h3 className="font-bold text-[var(--text-1)]">Spend Customer Credit</h3>
              <p className="text-xs text-[var(--text-4)]">{member.firstName ? `${member.firstName} ${member.lastName ?? ''}` : member.email}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--hover-bg)] text-[var(--text-4)] cursor-pointer">
            <X size={16} />
          </button>
        </div>

        {successMsg ? (
          <div className="p-6 space-y-4 text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-2">
              <CheckCircle2 size={32} className="text-emerald-500" />
            </div>
            <h4 className="font-bold text-[var(--text-1)] text-lg">Expense Deducted</h4>
            <p className="text-sm text-emerald-600 bg-emerald-50 p-3 rounded-xl font-medium">{successMsg}</p>
            <button onClick={onClose} className="w-full py-3 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm cursor-pointer">
              Done
            </button>
          </div>
        ) : (
          <div className="p-6 space-y-4">
            {/* Amount */}
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
                Expense Amount (RM) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0.1"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="0.00"
                autoFocus
                className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] font-mono text-xl font-bold outline-none focus:border-[var(--brand-hex)]"
              />
            </div>

            {/* Description */}
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Remarks / Reason</label>
              <input
                type="text"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="e.g. Counter meal redemption"
                className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)]"
              />
            </div>

            {/* Security PIN */}
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
                Customer Security PIN <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] focus-within:border-[var(--brand-hex)]">
                <ShieldCheck size={16} className="text-[var(--text-4)] shrink-0" />
                <input
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={6}
                  value={pin}
                  onChange={e => setPin(e.target.value.replace(/\D/g,''))}
                  placeholder="Enter 4-6 digit PIN"
                  className="flex-1 bg-transparent outline-none text-sm font-mono tracking-widest text-[var(--text-1)]"
                />
                <button onClick={() => setShowPin(v => !v)} className="text-[var(--text-4)] hover:text-[var(--text-2)] cursor-pointer">
                  {showPin ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
                <AlertCircle size={14} className="shrink-0" />
                {error}
              </div>
            )}

            <button
              onClick={handleSubmit}
              disabled={!amount || parseFloat(amount) <= 0 || pin.length < 4 || spendMutation.isPending}
              className="w-full py-3.5 rounded-xl bg-amber-500 text-white font-bold text-sm hover:bg-amber-600 disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {spendMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <MinusCircle size={16} />}
              Confirm Deduct RM {parseFloat(amount || '0').toFixed(2)}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Add Admin / Staff Modal ──────────────────────────────────────────────────
function AddAdminModal({ projectSlug, onClose, onAdded }: {
  projectSlug: string;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'project_admin' | 'admin'>('admin');
  const [error, setError] = useState('');

  const addAdminMutation = useMutation({
    mutationFn: () =>
      membersApi.addMember({
        projectSlug,
        email: email.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        password: password || undefined,
        memberRole: role,
      }),
    onSuccess: () => {
      setError('');
      onAdded();
      onClose();
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.detail ?? err?.response?.data?.error ?? 'Failed to add admin/moderator user.';
      setError(msg);
    },
  });

  const handleSubmit = () => {
    setError('');
    if (!email.trim()) { setError('Email is required.'); return; }
    if (!firstName.trim()) { setError('First name is required.'); return; }
    addAdminMutation.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-[var(--bg-surface)] rounded-2xl shadow-xl w-full max-w-md my-auto" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
              <Shield size={20} className="text-[#3b5bdb]" />
            </div>
            <div>
              <h3 className="font-bold text-[var(--text-1)]">Add Staff / Admin</h3>
              <p className="text-xs text-[var(--text-4)]">Assign management roles to outlet staff</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--hover-bg)] text-[var(--text-4)] cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Role selection */}
          <div>
            <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
              Access Role <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('admin')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  role === 'admin'
                    ? 'border-amber-500 bg-amber-50/50 shadow-2xs'
                    : 'border-[var(--border-default)] hover:border-gray-300 bg-[var(--hover-bg)]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs text-amber-800">
                  <UserCheck size={14} /> Moderator
                </div>
                <p className="text-[11px] text-gray-500 mt-1 leading-tight">
                  Can register customers, top-up & spend credit.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setRole('project_admin')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  role === 'project_admin'
                    ? 'border-indigo-500 bg-indigo-50/50 shadow-2xs'
                    : 'border-[var(--border-default)] hover:border-gray-300 bg-[var(--hover-bg)]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs text-indigo-800">
                  <Shield size={14} /> Full Admin
                </div>
                <p className="text-[11px] text-gray-500 mt-1 leading-tight">
                  Full system access & outlet settings.
                </p>
              </button>
            </div>
          </div>

          {/* Email */}
          <div>
            <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
              Staff Email <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="staff@containerverse.dev"
              autoFocus
              className="w-full px-4 py-2.5 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[#3b5bdb]"
            />
          </div>

          {/* First & Last Name */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                placeholder="John"
                className="w-full px-4 py-2.5 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[#3b5bdb]"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Last Name</label>
              <input
                type="text"
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                placeholder="Doe"
                className="w-full px-4 py-2.5 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[#3b5bdb]"
              />
            </div>
          </div>

          {/* Password (for new users) */}
          <div>
            <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
              Initial Password
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Required if creating a new staff user account"
              className="w-full px-4 py-2.5 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[#3b5bdb]"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
              <AlertCircle size={14} className="shrink-0" />
              {error}
            </div>
          )}

          <button
            onClick={handleSubmit}
            disabled={!email || !firstName || addAdminMutation.isPending}
            className="w-full py-3 rounded-xl bg-[#3b5bdb] text-white font-bold text-sm hover:bg-indigo-600 disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {addAdminMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Shield size={16} />}
            Add Staff Role
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Register Customer Modal (Containerverse credit system) ─────────────────────────────
function RegisterCustomerModal({ onClose, onRegistered }: {
  onClose: () => void;
  onRegistered: () => void;
}) {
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
    mutationFn: () => creditApi.registerCustomer({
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
      onRegistered();
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.detail ?? err?.response?.data?.error ?? err?.response?.data?.message ?? 'Registration failed. Please try again.';
      setError(msg);
    },
  });

  const canSubmit = phone.trim() && firstName.trim() && pin.length >= 4 && pin === confirmPin;

  const handleSubmit = () => {
    setError('');
    if (!phone.trim()) { setError('Phone number is required.'); return; }
    if (!firstName.trim()) { setError('First name is required.'); return; }
    if (pin.length < 4) { setError('Security PIN must be at least 4 digits.'); return; }
    if (pin !== confirmPin) { setError('PINs do not match.'); return; }
    registerMutation.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto" onClick={onClose}>
      <div
        className="bg-[var(--bg-surface)] rounded-2xl shadow-xl w-full max-w-md my-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--brand-hex)]/10 flex items-center justify-center">
              <UserPlus size={18} className="text-[var(--brand-hex)]" />
            </div>
            <div>
              <h3 className="font-bold text-[var(--text-1)]">Register Customer</h3>
              <p className="text-xs text-[var(--text-4)]">Add a new loyalty credit customer</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--hover-bg)] text-[var(--text-4)] cursor-pointer">
            <X size={16} />
          </button>
        </div>

        {registered ? (
          /* Success state */
          <div className="p-6 space-y-4">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 size={32} className="text-emerald-500" />
              </div>
              <h4 className="font-bold text-[var(--text-1)] text-lg">Customer Registered!</h4>
              <p className="text-sm text-[var(--text-4)] mt-1">Account created successfully</p>
            </div>
            <div className="bg-[var(--hover-bg)] rounded-xl p-4 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs text-[var(--text-4)]">Name</span>
                <span className="text-sm font-bold text-[var(--text-1)]">{registered.gender ? `${registered.gender} ` : ''}{registered.firstName} {registered.lastName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-[var(--text-4)]">Phone</span>
                <span className="text-sm font-mono text-[var(--text-2)]">{registered.phone}</span>
              </div>
              {registered.dateOfBirth && (
                <div className="flex justify-between items-center">
                  <span className="text-xs text-[var(--text-4)]">Date of Birth</span>
                  <span className="text-sm font-mono text-[var(--text-2)]">{registered.dateOfBirth}</span>
                </div>
              )}
              <div className="flex justify-between items-center pt-2 border-t border-[var(--border-subtle)]">
                <span className="text-xs text-[var(--text-4)]">Credit Balance</span>
                <span className="text-lg font-black text-emerald-500">RM {(registered.creditBalance ?? 0).toFixed(2)}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setPhone(''); setFirstName(''); setLastName('');
                  setEmail(''); setDateOfBirth(''); setPin(''); setConfirmPin('');
                  setRegistered(null); setError('');
                }}
                className="flex-1 py-3 rounded-xl border border-[var(--border-default)] text-[var(--text-2)] font-bold text-sm hover:bg-[var(--hover-bg)] cursor-pointer"
              >
                Register Another
              </button>
              <button
                onClick={onClose}
                className="flex-1 py-3 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm hover:bg-[var(--brand-dark-hex)] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          /* Registration form */
          <div className="p-6 space-y-4">
            {/* Phone */}
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
                Phone Number <span className="text-red-500">*</span>
              </label>
              <PhoneInputWithPrefix
                value={phone}
                onChange={setPhone}
                placeholder="171234567"
              />
            </div>

            {/* Title / Salutation */}
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
                Title / Salutation
              </label>
              <div className="flex gap-2">
                {(['Mr.', 'Ms.', 'Mrs.'] as const).map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSalutation(s)}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      salutation === s
                        ? 'bg-[var(--brand-hex)] text-white border-[var(--brand-hex)] shadow-2xs'
                        : 'border-[var(--border-default)] text-[var(--text-2)] hover:border-[var(--brand-hex)] bg-[var(--hover-bg)]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Name */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
                  First Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={e => setFirstName(e.target.value)}
                  placeholder="Ahmad"
                  className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)] transition-colors"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Last Name</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={e => setLastName(e.target.value)}
                  placeholder="Rahman"
                  className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)] transition-colors"
                />
              </div>
            </div>

            {/* Date of Birth & Email */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Date of Birth</label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={e => setDateOfBirth(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)] transition-colors"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">Email (Optional)</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="customer@email.com"
                  className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] text-[var(--text-1)] text-sm outline-none focus:border-[var(--brand-hex)] transition-colors"
                />
              </div>
            </div>

            {/* Security PIN */}
            <div>
              <label className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wide block mb-1.5">
                Security PIN <span className="text-red-500">*</span>
              </label>
              <p className="text-xs text-[var(--text-4)] mb-2">Customer uses this PIN to redeem credits at the counter.</p>
              <div className="space-y-2">
                <div className="flex items-center gap-2 px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] focus-within:border-[var(--brand-hex)] transition-colors">
                  <ShieldCheck size={15} className="text-[var(--text-4)] shrink-0" />
                  <input
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={6}
                    value={pin}
                    onChange={e => setPin(e.target.value.replace(/\D/g,''))}
                    placeholder="4–6 digit PIN"
                    className="flex-1 bg-transparent outline-none text-sm text-[var(--text-1)] placeholder:text-[var(--text-4)] font-mono tracking-widest"
                  />
                  <button onClick={() => setShowPin(v => !v)} className="text-[var(--text-4)] hover:text-[var(--text-2)] cursor-pointer">
                    {showPin ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                <div className="flex items-center gap-2 px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--hover-bg)] focus-within:border-[var(--brand-hex)] transition-colors">
                  <ShieldCheck size={15} className="text-[var(--text-4)] shrink-0" />
                  <input
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={6}
                    value={confirmPin}
                    onChange={e => setConfirmPin(e.target.value.replace(/\D/g,''))}
                    placeholder="Confirm PIN"
                    onKeyDown={e => e.key === 'Enter' && canSubmit && handleSubmit()}
                    className={`flex-1 bg-transparent outline-none text-sm text-[var(--text-1)] placeholder:text-[var(--text-4)] font-mono tracking-widest`}
                  />
                  {confirmPin && pin && (
                    confirmPin === pin
                      ? <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                      : <AlertCircle size={14} className="text-red-400 shrink-0" />
                  )}
                </div>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
                <AlertCircle size={14} className="shrink-0" />
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              onClick={handleSubmit}
              disabled={!canSubmit || registerMutation.isPending}
              className="w-full py-3.5 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm hover:bg-[var(--brand-dark-hex)] disabled:opacity-40 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {registerMutation.isPending
                ? <><Loader2 size={16} className="animate-spin" /> Registering...</>
                : <><UserPlus size={16} /> Register Customer</>
              }
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Admin Reset Password Modal (Direct password reset for staff) ────────────
function AdminResetPasswordModal({ member, onClose }: {
  member: ProjectMember;
  onClose: () => void;
}) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const resetMutation = useMutation({
    mutationFn: () => membersApi.adminResetPassword({
      projectMemberId: member.id,
      newPassword,
    }),
    onSuccess: () => {
      setSuccess(true);
      setError('');
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? err?.response?.data?.message ?? 'Failed to reset password.';
      setError(msg);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    resetMutation.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4" onClick={onClose}>
      <div className="bg-[var(--bg-surface)] rounded-3xl shadow-2xl w-full max-w-md border border-[var(--border-subtle)] overflow-hidden animate-fade-in" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--border-subtle)] bg-[var(--hover-bg)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <Key size={18} />
            </div>
            <div>
              <h3 className="font-bold text-[var(--text-1)]">Reset Staff Password</h3>
              <p className="text-xs text-[var(--text-4)]">Direct password reset for administrator</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-[var(--hover-bg)] text-[var(--text-4)] cursor-pointer">
            <X size={16} />
          </button>
        </div>

        {success ? (
          <div className="p-6 sm:p-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-3xl shadow-inner">
              <CheckCircle2 size={36} />
            </div>
            <h4 className="font-bold text-lg text-[var(--text-1)]">Password Reset Successfully</h4>
            <p className="text-xs text-[var(--text-4)] max-w-xs mx-auto">
              The new password has been set for <strong className="text-[var(--text-1)]">{member.firstName} {member.lastName}</strong>.
            </p>
            <div className="bg-[var(--hover-bg)] rounded-xl p-3.5 text-xs text-left space-y-1 font-mono">
              <p className="text-[var(--text-4)] font-sans">Account Login:</p>
              <p className="text-[var(--text-1)] font-bold">{member.email || member.phone}</p>
            </div>
            <button
              onClick={onClose}
              className="w-full py-3 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm hover:bg-[var(--brand-dark-hex)] transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
            {/* Target staff summary card */}
            <div className="bg-[var(--hover-bg)] rounded-2xl p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-[var(--text-1)]">{member.firstName} {member.lastName}</p>
                <p className="text-xs text-[var(--text-4)]">{member.email || member.phone}</p>
              </div>
              <RoleBadge role={member.memberRole} />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-4)] mb-1.5">
                New Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  placeholder="Enter new password (min 6 chars)"
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-[var(--border-default)] rounded-xl bg-[var(--bg-surface)] text-[var(--text-1)] outline-none focus:border-[var(--brand-hex)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-4)] hover:text-[var(--text-2)] p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-4)] mb-1.5">
                Confirm New Password <span className="text-red-500">*</span>
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                required
                className={`w-full px-3.5 py-2.5 text-sm border rounded-xl bg-[var(--bg-surface)] text-[var(--text-1)] outline-none ${
                  confirmPassword && newPassword !== confirmPassword
                    ? 'border-red-400 focus:border-red-500'
                    : 'border-[var(--border-default)] focus:border-[var(--brand-hex)]'
                }`}
              />
              {confirmPassword && newPassword !== confirmPassword && (
                <p className="text-xs text-red-500 mt-1 font-medium flex items-center gap-1">
                  <AlertCircle size={12} /> Passwords do not match
                </p>
              )}
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 text-red-600 text-xs flex items-center gap-2 border border-red-200">
                <AlertCircle size={14} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 rounded-xl border border-[var(--border-default)] text-[var(--text-2)] font-bold text-sm hover:bg-[var(--hover-bg)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resetMutation.isPending || !newPassword || newPassword !== confirmPassword}
                className="flex-1 py-3 rounded-xl bg-[var(--brand-hex)] hover:bg-[var(--brand-dark-hex)] text-white font-bold text-sm transition-colors shadow-sm disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
              >
                {resetMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Key size={15} />}
                Set Password
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
const PAGE_SIZE = 10;

export default function MembersPage() {
  const navigate = useNavigate();
  const { activeProject, activeMemberRole } = useProject();
  const showMembership = !!activeProject?.membershipEnabled;
  const canManage = activeMemberRole === 'project_admin' || activeMemberRole === 'admin';
  const isProjectAdmin = activeMemberRole === 'project_admin';

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showAddAdminModal, setShowAddAdminModal] = useState(false);
  const [editingMember, setEditingMember] = useState<ProjectMember | null>(null);
  const [viewingMember, setViewingMember] = useState<ProjectMember | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [spendingMember, setSpendingMember] = useState<ProjectMember | null>(null);
  const [terminatingMember, setTerminatingMember] = useState<ProjectMember | null>(null);
  const [resetPasswordMember, setResetPasswordMember] = useState<ProjectMember | null>(null);
  const [birthdayVoucherMember, setBirthdayVoucherMember] = useState<ProjectMember | null>(null);

  const { toast } = useToast();
  const [sendingBalanceId, setSendingBalanceId] = useState<string | null>(null);

  const handleSendBalanceWhatsApp = async (m: ProjectMember) => {
    if (!m.phone) {
      toast('Customer has no registered phone number.', 'error');
      return;
    }
    try {
      setSendingBalanceId(m.id);
      await creditApi.resendBalanceWhatsApp({ phone: m.phone, memberId: m.id });
      const name = [m.firstName, m.lastName].filter(Boolean).join(' ') || m.phone;
      toast(`Account balance WhatsApp message sent to ${name}!`, 'success');
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || err?.message || 'Failed to send WhatsApp message.';
      toast(msg, 'error');
    } finally {
      setSendingBalanceId(null);
    }
  };

  const terminateMut = useMutation({
    mutationFn: (phone: string) => creditApi.terminateCustomer(phone),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members'] });
      setTerminatingMember(null);
    },
  });

  // Debounce search input
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [search]);

  // Reset page when project changes
  useEffect(() => { setPage(1); setSearch(''); setDebouncedSearch(''); }, [activeProject?.id]);

  const toggleStatusMutation = useMutation({
    mutationFn: ({ memberId, status }: { memberId: string; status: 'Y' | 'N' }) =>
      membersApi.updateMember({ memberId, memberStatus: status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members', activeProject?.id] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.detail ?? err?.response?.data?.message ?? 'Failed to update account status.';
      alert(msg);
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ['members', activeProject?.id, debouncedSearch, page],
    queryFn: () =>
      membersApi.listMembers({ search: debouncedSearch, page, pageSize: PAGE_SIZE }),
    enabled: !!activeProject && canManage,
  });

  // Axios response: data.data = JSON body = { data: MemberListResponse }
  // MemberListResponse: { data: ProjectMember[], totalItems, totalPages, page, pageSize }
  const listResponse = (data?.data?.data as unknown as {
    data: ProjectMember[];
    totalItems: number;
    totalPages: number;
    page: number;
    pageSize: number;
  }) ?? null;

  const { userRole } = useAuth();
  const isSuperAdmin = userRole === 'super_admin';
  const [roleFilter, setRoleFilter] = useState<'all' | 'customer' | 'admin'>('all');

  const rawMembers: ProjectMember[] = listResponse?.data ?? [];
  const members: ProjectMember[] = useMemo(() => {
    let list = rawMembers;
    // Normal admins/moderators (activeMemberRole !== 'project_admin' && !isSuperAdmin) can ONLY view customer records ('user')
    if (!isProjectAdmin && !isSuperAdmin) {
      list = list.filter(m => (m.memberRole || (m as any).role) === 'user');
    }
    // Super admin manual role filter toggle
    if (isSuperAdmin && roleFilter !== 'all') {
      if (roleFilter === 'customer') {
        list = list.filter(m => (m.memberRole || (m as any).role) === 'user');
      } else if (roleFilter === 'admin') {
        list = list.filter(m => (m.memberRole || (m as any).role) !== 'user');
      }
    }
    return list;
  }, [rawMembers, isProjectAdmin, isSuperAdmin, roleFilter]);

  const totalPages = listResponse?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Customers & Staff</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Registered customers and admin users under{' '}
            <span className="font-medium text-gray-700">{activeProject?.name ?? 'your outlet'}</span>
          </p>
        </div>
        {activeProject && canManage && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (members.length === 0) return;
                const headers = ['First Name', 'Last Name', 'Phone', 'Email', 'Date of Birth', 'Role', 'Status', 'Joined Date'];
                const rows = members.map(m => [
                  `"${m.firstName || ''}"`,
                  `"${m.lastName || ''}"`,
                  `"${m.phone || ''}"`,
                  `"${m.email || ''}"`,
                  `"${m.dateOfBirth ? m.dateOfBirth.split('T')[0] : ''}"`,
                  `"${ROLE_LABELS[m.memberRole] || m.memberRole}"`,
                  `"${m.memberStatus === 'Y' ? 'Active' : 'Inactive'}"`,
                  `"${m.createdAt ? new Date(m.createdAt).toLocaleDateString() : ''}"`,
                ]);
                const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
                const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `customers_${activeProject?.id || 'export'}_${new Date().toISOString().split('T')[0]}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              disabled={members.length === 0}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-2)] font-bold text-sm hover:bg-[var(--hover-bg)] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Download size={15} />
              Export CSV
            </button>

            {isProjectAdmin && (
              <button
                onClick={() => setShowAddAdminModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 font-bold text-sm hover:bg-indigo-100 transition-colors cursor-pointer shadow-xs"
              >
                <Shield size={15} />
                Add Admin
              </button>
            )}

            <button
              onClick={() => navigate('/dashboard/register-customer')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm hover:bg-[var(--brand-dark-hex)] transition-colors cursor-pointer shadow-sm"
            >
              <UserPlus size={15} />
              Register Customer
            </button>
          </div>
        )}
      </div>

      {/* No project selected */}
      {!activeProject && (
        <Card className="p-8 text-center">
          <p className="text-gray-500">Select an outlet to manage customers.</p>
        </Card>
      )}

      {/* Access denied */}
      {activeProject && !canManage && (
        <Card className="p-8 text-center">
          <ShieldOff size={36} className="mx-auto mb-3 text-gray-300" />
          <p className="font-semibold text-gray-500">Restricted Access</p>
          <p className="text-sm text-gray-400 mt-1">
            Customer listing requires admin or moderator permissions.
          </p>
        </Card>
      )}

      {/* Member list */}
      {activeProject && canManage && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <Users size={16} className="text-[#3b5bdb]" />
                <h3 className="font-semibold text-gray-800">Customer & Staff Directory</h3>
                {listResponse && (
                  <span className="text-xs text-gray-400">
                    ({listResponse.totalItems} total)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                {/* Super Admin filter toggle */}
                {isSuperAdmin && (
                  <div className="flex items-center p-1 bg-gray-100/80 rounded-xl text-xs font-semibold">
                    <button
                      onClick={() => setRoleFilter('all')}
                      className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                        roleFilter === 'all'
                          ? 'bg-white text-indigo-600 shadow-xs font-bold'
                          : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      All
                    </button>
                    <button
                      onClick={() => setRoleFilter('customer')}
                      className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                        roleFilter === 'customer'
                          ? 'bg-white text-indigo-600 shadow-xs font-bold'
                          : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      Customers
                    </button>
                    <button
                      onClick={() => setRoleFilter('admin')}
                      className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                        roleFilter === 'admin'
                          ? 'bg-white text-indigo-600 shadow-xs font-bold'
                          : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      Admins & Staff
                    </button>
                  </div>
                )}

                {/* Search */}
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by phone number, name, code, email…"
                    className="pl-8 pr-3 py-1.5 text-sm border border-gray-200 rounded-xl w-72 bg-white text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                  />
                </div>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 size={24} className="animate-spin text-gray-300" />
              </div>
            ) : members.length === 0 ? (
              <div className="text-center py-16">
                <Users size={32} className="mx-auto mb-3 text-gray-200" />
                <p className="text-sm text-gray-400">
                  {debouncedSearch ? 'No customers match your search.' : 'No registered customers yet. Click "Register Customer" to add one.'}
                </p>
              </div>
            ) : (
              <>
                {/* Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border-default)] bg-[var(--hover-bg)]">
                        <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-2)] uppercase tracking-wide">Name</th>
                        <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-2)] uppercase tracking-wide">Phone Number</th>
                        <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-2)] uppercase tracking-wide hidden lg:table-cell">Date of Birth</th>
                        <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-2)] uppercase tracking-wide hidden sm:table-cell">Email</th>
                        <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-2)] uppercase tracking-wide">Role</th>
                        <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-2)] uppercase tracking-wide hidden md:table-cell">Status</th>
                        <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-2)] uppercase tracking-wide hidden lg:table-cell">Joined</th>
                        {showMembership && <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-2)] uppercase tracking-wide hidden lg:table-cell">Membership</th>}
                        {/* expand toggle col — mobile only */}
                        <th className="px-3 py-3 sm:hidden" />
                        {canManage && <th className="px-5 py-3" />}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {members.map((m) => {
                        const isExpanded = expandedId === m.id;
                        const membershipEl = (() => {
                          if (!m.membershipExpiresAt) return <span className="text-[var(--text-4)] text-xs">—</span>;
                          const exp = new Date(m.membershipExpiresAt);
                          const expired = new Date() > exp;
                          return (
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${expired ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'}`}>
                              <BadgeCheck size={11} />
                              {expired ? 'Expired' : exp.toLocaleDateString()}
                            </span>
                          );
                        })();
                        return (
                          <React.Fragment key={m.id}>
                            <tr className="hover:bg-[var(--hover-bg)] transition-colors">
                              <td className="px-5 py-3.5">
                                <div className="flex items-center gap-3">
                                  <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                                    <span className="text-xs font-bold text-emerald-700">
                                      {(m.firstName?.[0] ?? m.phone?.[0] ?? '?').toUpperCase()}
                                    </span>
                                  </div>
                                  <div>
                                    <p className="font-bold text-gray-900 leading-tight text-sm">
                                      {m.gender ? `${m.gender} ` : ''}{m.firstName || m.lastName ? `${m.firstName ?? ''} ${m.lastName ?? ''}`.trim() : (m.phone || m.email)}
                                    </p>
                                    {m.phone && <p className="text-xs font-mono text-gray-500 sm:hidden">{m.phone}</p>}
                                  </div>
                                </div>
                              </td>
                              <td className="px-5 py-3.5 font-mono text-sm font-semibold text-emerald-600">
                                {m.phone || '—'}
                              </td>
                              <td className="px-5 py-3.5 font-mono text-xs text-gray-600 hidden lg:table-cell">
                                {m.dateOfBirth ? m.dateOfBirth.split('T')[0] : '—'}
                              </td>
                              <td className="px-5 py-3.5 text-gray-500 hidden sm:table-cell">{m.email}</td>
                              <td className="px-5 py-3.5">
                                <RoleBadge role={m.memberRole} />
                              </td>
                              <td className="px-5 py-3.5 hidden md:table-cell">
                                <span className={`inline-flex items-center gap-1 text-xs font-medium ${m.memberStatus === 'Y' ? 'text-emerald-600' : 'text-gray-400'}`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${m.memberStatus === 'Y' ? 'bg-emerald-400' : 'bg-gray-300'}`} />
                                  {m.memberStatus === 'Y' ? 'Active' : 'Inactive'}
                                </span>
                              </td>
                              <td className="px-5 py-3.5 text-gray-400 text-xs hidden lg:table-cell">
                                {m.createdAt ? new Date(m.createdAt).toLocaleDateString() : '—'}
                              </td>
                              {showMembership && (
                                <td className="px-5 py-3.5 hidden lg:table-cell">
                                  {membershipEl}
                                </td>
                              )}
                              {/* Mobile expand toggle */}
                              <td className="px-3 py-3.5 sm:hidden">
                                <button
                                  onClick={() => setExpandedId(isExpanded ? null : m.id)}
                                  className="p-1.5 rounded-lg hover:bg-[var(--hover-bg)] text-[var(--text-4)] transition-colors cursor-pointer"
                                  aria-label={isExpanded ? 'Collapse' : 'Expand'}
                                >
                                  {isExpanded
                                    ? <ChevronUp size={15} />
                                    : <ChevronDown size={15} />}
                                </button>
                              </td>
                              {canManage && (
                                <td className="px-4 py-3.5 text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    {/* Direct Reset Password — Staff accounts only (project_admin only) */}
                                    {isProjectAdmin && (m.memberRole === 'project_admin' || m.memberRole === 'admin') && (
                                      <button
                                        onClick={() => setResetPasswordMember(m)}
                                        className="p-1.5 rounded-lg hover:bg-amber-50 text-gray-400 hover:text-amber-600 transition-colors cursor-pointer"
                                        title="Reset Staff Password"
                                      >
                                        <Key size={14} />
                                      </button>
                                    )}
                                    {m.memberRole === 'user' && (
                                      <>
                                        <button
                                          onClick={() => handleSendBalanceWhatsApp(m)}
                                          disabled={sendingBalanceId === m.id}
                                          className="p-1.5 rounded-lg hover:bg-emerald-50 text-gray-400 hover:text-emerald-600 transition-colors cursor-pointer disabled:opacity-50"
                                          title="Send Current Account Balance via WhatsApp"
                                        >
                                          {sendingBalanceId === m.id ? (
                                            <Loader2 size={14} className="animate-spin text-emerald-600" />
                                          ) : (
                                            <MessageCircle size={14} />
                                          )}
                                        </button>
                                        <button
                                          onClick={() => {
                                            const name = [m.firstName, m.lastName].filter(Boolean).join(' ') || m.phone || 'Customer';
                                            navigate(`/dashboard/vouchers?memberId=${m.id}&memberName=${encodeURIComponent(name)}`);
                                          }}
                                          className="p-1.5 rounded-lg hover:bg-emerald-50 text-gray-400 hover:text-emerald-600 transition-colors cursor-pointer"
                                          title="View Customer Vouchers & Claims"
                                        >
                                          <Ticket size={14} />
                                        </button>
                                        <button
                                          onClick={() => setBirthdayVoucherMember(m)}
                                          className="p-1.5 rounded-lg hover:bg-pink-50 text-gray-400 hover:text-pink-600 transition-colors cursor-pointer"
                                          title="Send Birthday Voucher (WhatsApp)"
                                        >
                                          <Cake size={14} />
                                        </button>
                                      </>
                                    )}
                                    <button
                                      onClick={() => setViewingMember(m)}
                                      className="p-1.5 rounded-lg hover:bg-indigo-50 text-gray-300 hover:text-[#3b5bdb] transition-colors cursor-pointer"
                                      title="View member details"
                                    >
                                      <Eye size={14} />
                                    </button>
                                    {/* Toggle Status (Active / Inactive) — Staff & Admin accounts */}
                                    {isProjectAdmin && (m.memberRole === 'project_admin' || m.memberRole === 'admin') && (
                                      <button
                                        onClick={() => {
                                          const newStatus = m.memberStatus === 'Y' ? 'N' : 'Y';
                                          const actionText = newStatus === 'N' ? 'deactivate' : 'activate';
                                          if (window.confirm(`Are you sure you want to ${actionText} ${m.firstName || m.email}'s account? ${newStatus === 'N' ? 'Inactive staff cannot log in to the admin portal.' : ''}`)) {
                                            toggleStatusMutation.mutate({ memberId: m.id, status: newStatus });
                                          }
                                        }}
                                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                          m.memberStatus === 'Y'
                                            ? 'hover:bg-red-50 text-gray-300 hover:text-red-600'
                                            : 'hover:bg-emerald-50 text-emerald-500 hover:text-emerald-700'
                                        }`}
                                        title={m.memberStatus === 'Y' ? 'Deactivate staff account (prevent login)' : 'Activate staff account'}
                                      >
                                        {m.memberStatus === 'Y' ? <ShieldOff size={14} /> : <ShieldCheck size={14} />}
                                      </button>
                                    )}
                                    <button
                                      onClick={() => setEditingMember(m)}
                                      className="p-1.5 rounded-lg hover:bg-indigo-50 text-gray-300 hover:text-[#3b5bdb] transition-colors cursor-pointer"
                                      title={m.memberRole === 'user' ? 'Edit customer details' : 'Edit staff profile'}
                                    >
                                      <Pencil size={14} />
                                    </button>
                                    {m.memberRole === 'user' && (
                                      <button
                                        onClick={() => setTerminatingMember(m)}
                                        className="p-1.5 rounded-lg hover:bg-red-50 text-gray-300 hover:text-red-600 transition-colors cursor-pointer"
                                        title="Terminate Account & Release Phone"
                                      >
                                        <UserX size={14} />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              )}
                            </tr>
                            {/* Mobile expanded detail row */}
                            {isExpanded && (
                              <tr className="sm:hidden bg-[var(--hover-bg)]">
                                <td colSpan={canManage ? 4 : 3} className="px-5 py-3">
                                  <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                                    <div>
                                      <p className="text-[var(--text-4)] uppercase tracking-wide font-semibold mb-0.5">Member Code</p>
                                      {m.memberNo
                                        ? <span className="font-mono text-[var(--text-1)]">{m.memberNo}</span>
                                        : <span className="text-[var(--text-4)]">—</span>}
                                    </div>
                                    <div>
                                      <p className="text-[var(--text-4)] uppercase tracking-wide font-semibold mb-0.5">Status</p>
                                      <span className={`inline-flex items-center gap-1 font-medium ${m.memberStatus === 'Y' ? 'text-emerald-600' : 'text-[var(--text-4)]'}`}>
                                        <span className={`w-1.5 h-1.5 rounded-full ${m.memberStatus === 'Y' ? 'bg-emerald-400' : 'bg-gray-300'}`} />
                                        {m.memberStatus === 'Y' ? 'Active' : 'Inactive'}
                                      </span>
                                    </div>
                                    <div>
                                      <p className="text-[var(--text-4)] uppercase tracking-wide font-semibold mb-0.5">Joined</p>
                                      <span className="text-[var(--text-1)]">
                                        {m.createdAt ? new Date(m.createdAt).toLocaleDateString() : '—'}
                                      </span>
                                    </div>
                                    {showMembership && (
                                      <div className="col-span-2">
                                        <p className="text-[var(--text-4)] uppercase tracking-wide font-semibold mb-0.5">Membership</p>
                                        {membershipEl}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between px-5 py-3.5 border-t border-gray-100">
                    <p className="text-xs text-gray-400">
                      Page {page} of {totalPages}
                    </p>
                    <div className="flex items-center gap-1">
                      <button
                        disabled={page === 1}
                        onClick={() => setPage(p => p - 1)}
                        className="p-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        <ChevronLeft size={15} />
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                        .reduce<(number | '...')[]>((acc, p, idx, arr) => {
                          if (idx > 0 && typeof arr[idx - 1] === 'number' && (p as number) - (arr[idx - 1] as number) > 1) {
                            acc.push('...');
                          }
                          acc.push(p);
                          return acc;
                        }, [])
                        .map((p, idx) =>
                          p === '...' ? (
                            <span key={`ellipsis-${idx}`} className="px-1 text-gray-400 text-xs">…</span>
                          ) : (
                            <button
                              key={p}
                              onClick={() => setPage(p as number)}
                              className={`w-7 h-7 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                page === p
                                  ? 'bg-[#3b5bdb] text-white'
                                  : 'hover:bg-gray-100 text-gray-600'
                              }`}
                            >
                              {p}
                            </button>
                          )
                        )}
                      <button
                        disabled={page === totalPages}
                        onClick={() => setPage(p => p + 1)}
                        className="p-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Register customer modal */}
      {showRegisterModal && (
        <RegisterCustomerModal
          onClose={() => setShowRegisterModal(false)}
          onRegistered={() => queryClient.invalidateQueries({ queryKey: ['members', activeProject?.id] })}
        />
      )}

      {/* Add Admin modal */}
      {showAddAdminModal && activeProject && (
        <AddAdminModal
          projectSlug={activeProject.projectSlug}
          onClose={() => setShowAddAdminModal(false)}
          onAdded={() => queryClient.invalidateQueries({ queryKey: ['members', activeProject?.id] })}
        />
      )}

      {/* Spend credit modal */}
      {spendingMember && (
        <SpendCreditModal
          member={spendingMember}
          onClose={() => setSpendingMember(null)}
          onSuccess={() => queryClient.invalidateQueries({ queryKey: ['members', activeProject?.id] })}
        />
      )}

      {/* View member modal */}
      {viewingMember && (
        <ViewMemberModal
          member={viewingMember}
          showMembership={showMembership}
          onClose={() => setViewingMember(null)}
          onEdit={() => { setEditingMember(viewingMember); setViewingMember(null); }}
          onSendBalance={handleSendBalanceWhatsApp}
          sendingBalance={sendingBalanceId === viewingMember.id}
          onSendBirthdayVoucher={(m) => {
            setViewingMember(null);
            setBirthdayVoucherMember(m);
          }}
        />
      )}

      {/* Send Birthday Voucher modal */}
      {birthdayVoucherMember && (
        <SendBirthdayVoucherModal
          member={birthdayVoucherMember}
          onClose={() => setBirthdayVoucherMember(null)}
          onEditMember={() => {
            const m = birthdayVoucherMember;
            setBirthdayVoucherMember(null);
            setEditingMember(m);
          }}
        />
      )}

      {/* Edit member modal */}
      {editingMember && (
        <EditMemberModal
          member={editingMember}
          showMembership={showMembership}
          defaultCountryCode={activeProject?.defaultCountry}
          onClose={() => setEditingMember(null)}
          onSaved={() => queryClient.invalidateQueries({ queryKey: ['members', activeProject?.id] })}
        />
      )}

      {/* Terminate member modal */}
      {terminatingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setTerminatingMember(null)}>
          <div className="w-full max-w-md bg-[var(--bg-surface)] rounded-2xl p-6 shadow-xl border border-[var(--border-subtle)] space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 text-red-600">
              <AlertCircle size={24} />
              <h3 className="text-lg font-bold text-[var(--text-1)]">Terminate Customer Account</h3>
            </div>
            <p className="text-sm text-[var(--text-2)]">
              Are you sure you want to terminate <strong>{terminatingMember.firstName} {terminatingMember.lastName}</strong> ({terminatingMember.phone})?
            </p>
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
              This action will archive the customer account and <strong>release phone number ({terminatingMember.phone})</strong> so it can be registered again.
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setTerminatingMember(null)}
                className="px-4 py-2 text-sm font-semibold rounded-xl border border-[var(--border-default)] hover:bg-[var(--hover-bg)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (terminatingMember.phone) {
                    terminateMut.mutate(terminatingMember.phone);
                  }
                }}
                disabled={terminateMut.isPending}
                className="px-4 py-2 text-sm font-bold rounded-xl bg-red-600 hover:bg-red-700 text-white flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {terminateMut.isPending ? <Loader2 size={16} className="animate-spin" /> : <UserX size={16} />}
                Terminate & Release Phone
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Reset password modal */}
      {resetPasswordMember && (
        <AdminResetPasswordModal
          member={resetPasswordMember}
          onClose={() => setResetPasswordMember(null)}
        />
      )}
    </div>
  );
}
