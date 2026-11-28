import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Settings, Globe, PlusCircle, CheckCircle2, BadgeCheck, DollarSign,
  Building2, Phone, Mail, MapPin, Link2, Upload, FileText, Clock,
  CreditCard, ArrowUpCircle, AlertTriangle, Receipt, Printer, ChevronDown, ChevronUp,
  Cake, Play, RefreshCw,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useProject } from '@/contexts/ProjectContext';
import { projectsApi } from '@/api/projects';
import { walletApi } from '@/api/wallet';
import { birthdayApi, type BirthdayJobSummary } from '@/api/birthday';
import { api } from '@/api/client';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import PhoneInputWithPrefix from '@/components/ui/PhoneInputWithPrefix';
import type { DynamicWalletType } from '@/types';

const CURRENCIES = ['MYR', 'USD', 'SGD', 'IDR', 'THB', 'PHP', 'AUD', 'GBP', 'EUR'];

const COUNTRIES: { code: string; name: string }[] = [
  { code: 'MY', name: 'Malaysia' },
  { code: 'SG', name: 'Singapore' },
  { code: 'ID', name: 'Indonesia' },
  { code: 'TH', name: 'Thailand' },
  { code: 'PH', name: 'Philippines' },
  { code: 'VN', name: 'Vietnam' },
  { code: 'AU', name: 'Australia' },
  { code: 'NZ', name: 'New Zealand' },
  { code: 'IN', name: 'India' },
  { code: 'CN', name: 'China' },
  { code: 'HK', name: 'Hong Kong' },
  { code: 'TW', name: 'Taiwan' },
  { code: 'JP', name: 'Japan' },
  { code: 'KR', name: 'South Korea' },
  { code: 'US', name: 'United States' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'CA', name: 'Canada' },
  { code: 'DE', name: 'Germany' },
  { code: 'FR', name: 'France' },
  { code: 'AE', name: 'United Arab Emirates' },
  { code: 'SA', name: 'Saudi Arabia' },
  { code: 'BN', name: 'Brunei' },
  { code: 'MM', name: 'Myanmar' },
  { code: 'KH', name: 'Cambodia' },
  { code: 'LA', name: 'Laos' },
  { code: 'BD', name: 'Bangladesh' },
  { code: 'LK', name: 'Sri Lanka' },
  { code: 'PK', name: 'Pakistan' },
];

const TIMEZONES = [
  'Asia/Kuala_Lumpur',
  'Asia/Singapore',
  'Asia/Jakarta',
  'Asia/Bangkok',
  'Asia/Manila',
  'Asia/Ho_Chi_Minh',
  'Asia/Yangon',
  'Asia/Phnom_Penh',
  'Asia/Vientiane',
  'Asia/Brunei',
  'Asia/Kolkata',
  'Asia/Colombo',
  'Asia/Dhaka',
  'Asia/Karachi',
  'Asia/Shanghai',
  'Asia/Hong_Kong',
  'Asia/Taipei',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Asia/Dubai',
  'Asia/Riyadh',
  'Australia/Sydney',
  'Australia/Melbourne',
  'Australia/Perth',
  'Pacific/Auckland',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Vancouver',
  'UTC',
];

function extractHandle(url: string, prefix: string): string {
  if (!url) return '';
  const stripped = url.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const prefixClean = prefix.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  if (stripped.toLowerCase().startsWith(prefixClean.toLowerCase())) {
    return stripped.slice(prefixClean.length).replace(/^\/+/, '');
  }
  if (!url.includes('/')) return url;
  return url;
}

const COUNTRY_TO_TIMEZONE: Record<string, string> = {
  MY: 'Asia/Kuala_Lumpur', SG: 'Asia/Singapore', ID: 'Asia/Jakarta',
  TH: 'Asia/Bangkok', PH: 'Asia/Manila', VN: 'Asia/Ho_Chi_Minh',
  MM: 'Asia/Yangon', KH: 'Asia/Phnom_Penh', LA: 'Asia/Vientiane',
  BN: 'Asia/Brunei', IN: 'Asia/Kolkata', LK: 'Asia/Colombo',
  BD: 'Asia/Dhaka', PK: 'Asia/Karachi', CN: 'Asia/Shanghai',
  HK: 'Asia/Hong_Kong', TW: 'Asia/Taipei', JP: 'Asia/Tokyo',
  KR: 'Asia/Seoul', AE: 'Asia/Dubai', SA: 'Asia/Riyadh',
  AU: 'Australia/Sydney', NZ: 'Pacific/Auckland',
  GB: 'Europe/London', DE: 'Europe/Berlin', FR: 'Europe/Paris',
  US: 'America/New_York', CA: 'America/Toronto',
};

export default function AssociationSettingsPage() {
  const { userRole, user } = useAuth();
  const { activeProject, activeMemberRole, refetch, setActiveProject } = useProject();
  const navigate = useNavigate();
  const isSuperAdmin = userRole === 'super_admin';
  const isProjectAdmin = activeMemberRole === 'project_admin';
  const queryClient = useQueryClient();

  // ── Allow Public Join toggle ──────────────────────────────────────────────
  const [toggleMsg, setToggleMsg] = useState('');

  const togglePublicJoin = useMutation({
    mutationFn: (allow: boolean) =>
      projectsApi.updateSettings(activeProject!.id, { allowPublicJoin: allow }),
    onSuccess: () => {
      refetch();
      setToggleMsg('Saved!');
      setTimeout(() => setToggleMsg(''), 2000);
    },
  });

  // ── Global Defaults (project_admin only) ──────────────────────────────────
  const [globalForm, setGlobalForm] = useState({
    defaultCurrency: activeProject?.defaultCurrency ?? 'MYR',
    defaultCountry: activeProject?.defaultCountry ?? 'MY',
  });
  const [globalMsg, setGlobalMsg] = useState('');

  // ── Sync all form states when activeProject changes ──────────────────────
  useEffect(() => {
    if (!activeProject) return;
    setGlobalForm({
      defaultCurrency: activeProject.defaultCurrency ?? 'MYR',
      defaultCountry: activeProject.defaultCountry ?? 'MY',
    });
  }, [activeProject?.id]);

  const saveGlobalSettings = useMutation({
    mutationFn: () =>
      projectsApi.updateSettings(activeProject!.id, {
        defaultCurrency: globalForm.defaultCurrency,
        defaultCountry: globalForm.defaultCountry,
      }),
    onSuccess: () => {
      refetch();
      setGlobalMsg('Saved!');
      setTimeout(() => setGlobalMsg(''), 2500);
    },
  });

  // ── Membership Subscription Settings (project_admin only) ────────────────
  const [membershipForm, setMembershipForm] = useState({
    membershipEnabled: activeProject?.membershipEnabled ?? false,
    membershipFeeMonthly: activeProject?.membershipFeeMonthly
      ? String(activeProject.membershipFeeMonthly)
      : '',
    membershipFeeYearly: activeProject?.membershipFeeYearly
      ? String(activeProject.membershipFeeYearly)
      : '',
    membershipCurrency: activeProject?.membershipCurrency ?? '',
    membershipAllowMonthly: activeProject?.membershipAllowMonthly ?? true,
    membershipAllowYearly: activeProject?.membershipAllowYearly ?? true,
    membershipAllowOnline: activeProject?.membershipAllowOnline ?? true,
    membershipAllowWallet: activeProject?.membershipAllowWallet ?? true,
    membershipAllowPoints: activeProject?.membershipAllowPoints ?? true,
    membershipFeePointsMonthly: activeProject?.membershipFeePointsMonthly
      ? String(activeProject.membershipFeePointsMonthly)
      : '',
    membershipFeePointsYearly: activeProject?.membershipFeePointsYearly
      ? String(activeProject.membershipFeePointsYearly)
      : '',
    membershipWalletTypeId: activeProject?.membershipWalletTypeId ?? '',
  });
  const [membershipMsg, setMembershipMsg] = useState('');

  useEffect(() => {
    if (!activeProject) return;
    setMembershipForm({
      membershipEnabled: activeProject.membershipEnabled ?? false,
      membershipFeeMonthly: activeProject.membershipFeeMonthly
        ? String(activeProject.membershipFeeMonthly) : '',
      membershipFeeYearly: activeProject.membershipFeeYearly
        ? String(activeProject.membershipFeeYearly) : '',
      membershipCurrency: activeProject.membershipCurrency ?? '',
      membershipAllowMonthly: activeProject.membershipAllowMonthly ?? true,
      membershipAllowYearly: activeProject.membershipAllowYearly ?? true,
      membershipAllowOnline: activeProject.membershipAllowOnline ?? true,
      membershipAllowWallet: activeProject.membershipAllowWallet ?? true,
      membershipAllowPoints: activeProject.membershipAllowPoints ?? true,
      membershipFeePointsMonthly: activeProject.membershipFeePointsMonthly
        ? String(activeProject.membershipFeePointsMonthly) : '',
      membershipFeePointsYearly: activeProject.membershipFeePointsYearly
        ? String(activeProject.membershipFeePointsYearly) : '',
      membershipWalletTypeId: activeProject.membershipWalletTypeId ?? '',
    });
  }, [activeProject?.id]);

  // ── All tiers (to determine if user is on highest tier) ──────────────────
  const { data: tiersData } = useQuery({
    queryKey: ['public-tiers'],
    queryFn: () => api.get<{ data: { tierLevel: number }[] }>('/api/public/tiers').then((r) => r.data.data ?? []),
    staleTime: 5 * 60 * 1000,
  });

  // ── Subscription billing history ─────────────────────────────────────────
  const [showBilling, setShowBilling] = useState(false);
  const { data: billingData } = useQuery({
    queryKey: ['subscription-orders'],
    queryFn: () => api.get<{ data: { orders: any[]; total: number } }>('/api/system/subscription-orders?page=1&size=50').then((r) => r.data.data),
    enabled: isProjectAdmin && showBilling,
    staleTime: 30 * 1000,
  });

  // ── Wallet types (for membership payment config) ─────────────────────────
  const { data: walletTypesRes } = useQuery({
    queryKey: ['walletTypes', activeProject?.id],
    queryFn: () => walletApi.listWalletTypes(activeProject!.id),
    enabled: !!activeProject,
  });
  const walletTypes: DynamicWalletType[] = (walletTypesRes as any)?.data?.data ?? [];

  const saveMembershipSettings = useMutation({
    mutationFn: () =>
      projectsApi.updateSettings(activeProject!.id, {
        membershipEnabled: membershipForm.membershipEnabled,
        membershipFeeMonthly: Number(membershipForm.membershipFeeMonthly) || 0,
        membershipFeeYearly: Number(membershipForm.membershipFeeYearly) || 0,
        membershipCurrency: membershipForm.membershipCurrency,
        membershipAllowMonthly: membershipForm.membershipAllowMonthly,
        membershipAllowYearly: membershipForm.membershipAllowYearly,
        membershipAllowOnline: membershipForm.membershipAllowOnline,
        membershipAllowWallet: membershipForm.membershipAllowWallet,
        membershipAllowPoints: membershipForm.membershipAllowPoints,
        membershipFeePointsMonthly: Number(membershipForm.membershipFeePointsMonthly) || 0,
        membershipFeePointsYearly: Number(membershipForm.membershipFeePointsYearly) || 0,
        membershipWalletTypeId: membershipForm.membershipWalletTypeId,
      }),
    onSuccess: () => {
      refetch();
      setMembershipMsg('Saved!');
      setTimeout(() => setMembershipMsg(''), 2500);
    },
  });

  // ── Birthday Voucher Settings (project_admin only) ─────────────────────────
  const [bdayForm, setBdayForm] = useState({
    enabled: true,
    amount: '50.00',
    minSpend: '200.00',
    daysBefore: 7,
    daysAfter: 7,
    testMode: true,
    testPhones: '+60178381800,+60123711762',
  });
  const [bdayMsg, setBdayMsg] = useState('');
  const [jobSummary, setJobSummary] = useState<BirthdayJobSummary | null>(null);

  const { data: bdaySettingsRes, refetch: refetchBday } = useQuery({
    queryKey: ['birthdaySettings', activeProject?.id],
    queryFn: () => birthdayApi.getSettings(),
    enabled: !!activeProject && isProjectAdmin,
  });

  useEffect(() => {
    if (bdaySettingsRes?.data?.data) {
      const d = bdaySettingsRes.data.data;
      setBdayForm({
        enabled: d.enabled,
        amount: String(d.amount ?? 50),
        minSpend: String(d.minSpend ?? 200),
        daysBefore: d.daysBefore || 7,
        daysAfter: d.daysAfter || 7,
        testMode: d.testMode ?? true,
        testPhones: d.testPhones || '+60178381800,+60123711762',
      });
    }
  }, [bdaySettingsRes]);

  const saveBdaySettings = useMutation({
    mutationFn: () =>
      birthdayApi.updateSettings({
        enabled: bdayForm.enabled,
        amount: Number(bdayForm.amount) || 50,
        minSpend: Number(bdayForm.minSpend) || 200,
        daysBefore: Number(bdayForm.daysBefore) || 7,
        daysAfter: Number(bdayForm.daysAfter) || 7,
        testMode: bdayForm.testMode,
        testPhones: bdayForm.testPhones.trim(),
      }),
    onSuccess: () => {
      refetchBday();
      setBdayMsg('Birthday voucher settings saved!');
      setTimeout(() => setBdayMsg(''), 2500);
    },
  });

  const runBdayJobMutation = useMutation({
    mutationFn: () => birthdayApi.runJob(),
    onSuccess: (res) => {
      setJobSummary(res.data.data);
    },
  });

  // ── Create new association ────────────────────────────────────────────────
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    projectSlug: '',
  });
  const [createError, setCreateError] = useState('');
  const [createSuccess, setCreateSuccess] = useState('');

  const handleSlugFromName = (name: string) => {
    setCreateForm((f) => ({
      ...f,
      name,
      projectSlug: name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
    }));
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      const slug = createForm.projectSlug.toLowerCase().replace(/\s+/g, '-');
      return projectsApi.create({
        name: createForm.name,
        projectSlug: slug,
      });
    },
    onSuccess: (res) => {
      const newProject = (res as any)?.data?.data ?? (res as any)?.data;
      refetch();
      queryClient.invalidateQueries({ queryKey: ['own-projects'] });
      if (newProject?.id) setActiveProject(newProject);
      setCreateSuccess(`"${createForm.name}" created! Complete your profile in Settings.`);
      setCreateForm({ name: '', projectSlug: '' });
      setShowCreate(false);
    },
    onError: (err: any) => setCreateError(err?.response?.data?.error || 'Failed to create. The slug may already be taken.'),
  });

  const isCreateValid = createForm.name && createForm.projectSlug;

  // ── Association Profile (branding) ───────────────────────────────────────
  const [profileForm, setProfileForm] = useState({
    name: activeProject?.name ?? '',
    description: activeProject?.description ?? '',
  });
  const [profileMsg, setProfileMsg] = useState('');

  useEffect(() => {
    if (!activeProject) return;
    setProfileForm({
      name: activeProject.name ?? '',
      description: activeProject.description ?? '',
    });
  }, [activeProject?.id]);

  const saveProfileSettings = useMutation({
    mutationFn: () =>
      projectsApi.updateSettings(activeProject!.id, {
        name: profileForm.name || undefined,
        description: profileForm.description || undefined,
      }),
    onSuccess: () => {
      refetch();
      setProfileMsg('Saved!');
      setTimeout(() => setProfileMsg(''), 2500);
    },
  });

  const logoInputRef  = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const policyInputRef = useRef<HTMLInputElement>(null);
  const [uploadingLogo, setUploadingLogo]   = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadingPolicy, setUploadingPolicy] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');

  const handleLogoUpload = async (file: File) => {
    setUploadingLogo(true);
    try {
      await projectsApi.uploadLogo(activeProject!.id, file);
      refetch();
      setUploadMsg('Logo updated!');
      setTimeout(() => setUploadMsg(''), 2500);
    } catch (err: any) {
      setUploadMsg(err?.response?.data?.error || 'Logo upload failed. Please try again.');
      setTimeout(() => setUploadMsg(''), 5000);
    } finally { setUploadingLogo(false); }
  };

  const handleBannerUpload = async (file: File) => {
    setUploadingBanner(true);
    try {
      await projectsApi.uploadBanner(activeProject!.id, file);
      refetch();
      setUploadMsg('Banner updated!');
      setTimeout(() => setUploadMsg(''), 2500);
    } catch (err: any) {
      setUploadMsg(err?.response?.data?.error || 'Banner upload failed. Please try again.');
      setTimeout(() => setUploadMsg(''), 5000);
    } finally { setUploadingBanner(false); }
  };

  const handlePolicyUpload = async (file: File) => {
    setUploadingPolicy(true);
    try {
      await projectsApi.uploadPolicy(activeProject!.id, file);
      refetch();
      setUploadMsg('Policy updated!');
      setTimeout(() => setUploadMsg(''), 2500);
    } catch (err: any) {
      setUploadMsg(err?.response?.data?.error || 'Policy upload failed. Please try again.');
      setTimeout(() => setUploadMsg(''), 5000);
    } finally { setUploadingPolicy(false); }
  };

  // ── Contact & Location ────────────────────────────────────────────────────
  const [contactForm, setContactForm] = useState({
    contactPhone: activeProject?.contactPhone ?? '',
    contactEmail: activeProject?.contactEmail ?? '',
    website:      activeProject?.website ?? '',
    address:      activeProject?.address ?? '',
    city:         activeProject?.city ?? '',
    state:        activeProject?.state ?? '',
    postcode:     activeProject?.postcode ?? '',
  });
  const [contactMsg, setContactMsg] = useState('');

  useEffect(() => {
    if (!activeProject) return;
    setContactForm({
      contactPhone: activeProject.contactPhone ?? '',
      contactEmail: activeProject.contactEmail ?? '',
      website:      activeProject.website ?? '',
      address:      activeProject.address ?? '',
      city:         activeProject.city ?? '',
      state:        activeProject.state ?? '',
      postcode:     activeProject.postcode ?? '',
    });
  }, [activeProject?.id]);

  const saveContactSettings = useMutation({
    mutationFn: () =>
      projectsApi.updateSettings(activeProject!.id, {
        contactPhone: contactForm.contactPhone || undefined,
        contactEmail: contactForm.contactEmail || undefined,
        website:      contactForm.website || undefined,
        address:      contactForm.address || undefined,
        city:         contactForm.city || undefined,
        state:        contactForm.state || undefined,
        postcode:     contactForm.postcode || undefined,
      }),
    onSuccess: () => {
      refetch();
      setContactMsg('Saved!');
      setTimeout(() => setContactMsg(''), 2500);
    },
  });

  // ── Legal & Social ────────────────────────────────────────────────────────
  const [legalForm, setLegalForm] = useState({
    registrationNumber: activeProject?.registrationNumber ?? '',
    taxNumber:          activeProject?.taxNumber ?? '',
    facebookHandle:     extractHandle(activeProject?.facebookUrl ?? '', 'https://facebook.com/'),
    instagramHandle:    extractHandle(activeProject?.instagramUrl ?? '', 'https://instagram.com/'),
    timezone:           activeProject?.timezone || COUNTRY_TO_TIMEZONE[activeProject?.defaultCountry ?? 'MY'] || 'Asia/Kuala_Lumpur',
  });
  const [legalMsg, setLegalMsg] = useState('');

  useEffect(() => {
    if (!activeProject) return;
    setLegalForm({
      registrationNumber: activeProject.registrationNumber ?? '',
      taxNumber:          activeProject.taxNumber ?? '',
      facebookHandle:     extractHandle(activeProject.facebookUrl ?? '', 'https://facebook.com/'),
      instagramHandle:    extractHandle(activeProject.instagramUrl ?? '', 'https://instagram.com/'),
      timezone:           activeProject.timezone || COUNTRY_TO_TIMEZONE[activeProject.defaultCountry ?? 'MY'] || 'Asia/Kuala_Lumpur',
    });
  }, [activeProject?.id]);

  const saveLegalSettings = useMutation({
    mutationFn: () =>
      projectsApi.updateSettings(activeProject!.id, {
        registrationNumber: legalForm.registrationNumber || undefined,
        taxNumber:          legalForm.taxNumber || undefined,
        facebookUrl:        legalForm.facebookHandle ? `https://facebook.com/${legalForm.facebookHandle}` : undefined,
        instagramUrl:       legalForm.instagramHandle ? `https://instagram.com/${legalForm.instagramHandle}` : undefined,
        timezone:           legalForm.timezone || undefined,
      }),
    onSuccess: () => {
      refetch();
      setLegalMsg('Saved!');
      setTimeout(() => setLegalMsg(''), 2500);
    },
  });

  if (!activeProject) {
    return (
      <div className="max-w-2xl mx-auto">
        <Card className="p-8 text-center">
          <p className="text-gray-500">Select an association first.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Association Settings</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Manage settings for <span className="font-semibold">{activeProject.name}</span>
        </p>
      </div>

      {/* ── Association Info ─────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Settings size={18} className="text-gray-500" />
            <h3 className="font-bold text-gray-900">Association Info</h3>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="space-y-3">
            <div className="flex items-center justify-between py-2 border-b border-gray-50">
              <dt className="text-xs text-gray-500 font-medium uppercase tracking-wide">Name</dt>
              <dd className="text-sm font-semibold text-gray-800">{activeProject.name}</dd>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-gray-50">
              <dt className="text-xs text-gray-500 font-medium uppercase tracking-wide">Slug</dt>
              <dd className="text-sm font-mono text-gray-700">{activeProject.projectSlug}</dd>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-gray-50">
              <dt className="text-xs text-gray-500 font-medium uppercase tracking-wide">Status</dt>
              <dd>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  activeProject.projectStatus === 'Y'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-red-100 text-red-700'
                }`}>
                  {activeProject.projectStatus === 'Y' ? 'Active' : 'Inactive'}
                </span>
              </dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-xs text-gray-500 font-medium uppercase tracking-wide">Association ID</dt>
              <dd className="text-xs font-mono text-gray-400">{activeProject.id}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* ── Subscription & Plan ──────────────────────────────────────────── */}
      {isProjectAdmin && (() => {
        const tier = activeProject.tier;
        const tierName = tier?.tierName ?? 'Unknown';
        const tierCode = tier?.tierCode ?? '';
        const isFree = tierCode === 'FREE' || (!tier?.priceMonthly && !tier?.priceYearly);
        const period = user?.subscriptionPeriod;
        const expiresAt = user?.subscriptionExpiresAt ? new Date(user.subscriptionExpiresAt) : null;
        const startedAt = user?.subscriptionStartedAt ? new Date(user.subscriptionStartedAt) : null;
        const isExpired = expiresAt ? expiresAt < new Date() : false;
        const daysLeft = expiresAt ? Math.max(0, Math.ceil((expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24))) : null;
        const isExpiringSoon = daysLeft !== null && daysLeft <= 7 && !isExpired;
        const maxTierLevel = tiersData ? Math.max(...tiersData.map((t) => t.tierLevel)) : 0;
        const isHighestTier = !isFree && (tier?.tierLevel ?? 0) >= maxTierLevel && tiersData && tiersData.length > 0;

        return (
          <Card className={isExpired ? 'border-red-200 bg-red-50/30' : isExpiringSoon ? 'border-amber-200 bg-amber-50/30' : ''}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard size={18} className="text-[#3b5bdb]" />
                  <h3 className="font-bold text-gray-900">Subscription & Plan</h3>
                  <span
                    title="You can renew your plan up to 7 days before it expires. Renewing before expiry stacks the new period on top of your remaining time."
                    className="ml-1 w-4 h-4 rounded-full bg-gray-200 text-gray-500 text-[10px] font-bold flex items-center justify-center cursor-default select-none"
                  >
                    ?
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {isExpired ? (
                    <>
                      {!isHighestTier && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => navigate('/subscribe')}
                          className="gap-1.5"
                        >
                          <ArrowUpCircle size={14} />
                          Upgrade Plan
                        </Button>
                      )}
                      <Button
                        size="sm"
                        onClick={() => navigate(`/subscribe?renew=true&tier=${tierCode}&period=${period || 'yearly'}`)}
                        className="gap-1.5 bg-red-600 hover:bg-red-700"
                      >
                        <ArrowUpCircle size={14} />
                        Renew Now
                      </Button>
                    </>
                  ) : isExpiringSoon ? (
                    <>
                      <Button
                        size="sm"
                        onClick={() => navigate(`/subscribe?renew=true&tier=${tierCode}&period=${period || 'yearly'}`)}
                        className="gap-1.5 bg-amber-500 hover:bg-amber-600"
                      >
                        <ArrowUpCircle size={14} />
                        Renew
                      </Button>
                      {!isHighestTier && (
                        <Button size="sm" variant="outline" onClick={() => navigate('/subscribe')} className="gap-1.5">
                          Change Plan
                        </Button>
                      )}
                    </>
                  ) : isFree ? (
                    <Button size="sm" onClick={() => navigate('/subscribe')} className="gap-1.5">
                      <ArrowUpCircle size={14} />
                      Upgrade
                    </Button>
                  ) : !isHighestTier ? (
                    <Button size="sm" variant="outline" onClick={() => navigate('/subscribe')} className="gap-1.5">
                      <ArrowUpCircle size={14} />
                      Upgrade Plan
                    </Button>
                  ) : null}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isExpired && (
                <div className="flex items-start gap-3 mb-5 p-4 bg-red-50 border border-red-200 rounded-2xl">
                  <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center shrink-0 mt-0.5">
                    <AlertTriangle size={15} className="text-red-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-red-800 mb-0.5">Subscription expired</p>
                    <p className="text-xs text-red-600 leading-relaxed">Your association is limited to Free plan features. Renew to restore full access.</p>
                  </div>
                  <button
                    onClick={() => navigate(`/subscribe?renew=true&tier=${tierCode}&period=${period || 'yearly'}`)}
                    className="shrink-0 text-xs font-semibold text-red-600 hover:text-red-800 underline underline-offset-2 transition-colors"
                  >
                    Renew →
                  </button>
                </div>
              )}
              {isExpiringSoon && (
                <div className="flex items-start gap-3 mb-5 p-4 bg-amber-50 border border-amber-200 rounded-2xl">
                  <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center shrink-0 mt-0.5">
                    <AlertTriangle size={15} className="text-amber-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-amber-800 mb-0.5">Expiring soon</p>
                    <p className="text-xs text-amber-700 leading-relaxed">Your plan expires in <strong>{daysLeft} day{daysLeft !== 1 ? 's' : ''}</strong>. Renew now to avoid interruption.</p>
                  </div>
                </div>
              )}
              <dl className="space-y-3">
                <div className="flex items-center justify-between py-2 border-b border-gray-50">
                  <dt className="text-xs text-gray-500 font-medium uppercase tracking-wide">Current Plan</dt>
                  <dd>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      isExpired ? 'bg-red-100 text-red-700' :
                      isFree ? 'bg-gray-100 text-gray-600' :
                      'bg-blue-100 text-blue-700'
                    }`}>
                      {tierName}
                      {isExpired && ' (Expired)'}
                    </span>
                  </dd>
                </div>
                {!isFree && (
                  <>
                    <div className="flex items-center justify-between py-2 border-b border-gray-50">
                      <dt className="text-xs text-gray-500 font-medium uppercase tracking-wide">Billing Period</dt>
                      <dd className="text-sm text-gray-800 capitalize">{period || '—'}</dd>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-gray-50">
                      <dt className="text-xs text-gray-500 font-medium uppercase tracking-wide">Started</dt>
                      <dd className="text-sm text-gray-800">
                        {startedAt ? startedAt.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-gray-50">
                      <dt className="text-xs text-gray-500 font-medium uppercase tracking-wide">Expires</dt>
                      <dd className={`text-sm font-semibold ${isExpired ? 'text-red-600' : isExpiringSoon ? 'text-amber-600' : 'text-gray-800'}`}>
                        {expiresAt ? expiresAt.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}
                      </dd>
                    </div>
                  </>
                )}
                {tier && (
                  <>
                    <div className="flex items-center justify-between py-2 border-b border-gray-50">
                      <dt className="text-xs text-gray-500 font-medium uppercase tracking-wide">Max Members</dt>
                      <dd className="text-sm text-gray-800">{tier.maxMembers >= 999999 ? 'Unlimited' : tier.maxMembers.toLocaleString()}</dd>
                    </div>
                    <div className="flex items-center justify-between py-2">
                      <dt className="text-xs text-gray-500 font-medium uppercase tracking-wide">Max Associations</dt>
                      <dd className="text-sm text-gray-800">{tier.maxProjects >= 999 ? 'Unlimited' : tier.maxProjects}</dd>
                    </div>
                  </>
                )}
              </dl>

              {/* ── Billing History toggle ─────────────────────────────── */}
              <div className="mt-4 pt-4 border-t border-gray-100">
                <button
                  onClick={() => setShowBilling((v) => !v)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#3b5bdb] hover:text-[#364fc7] transition-colors"
                >
                  <Receipt size={14} />
                  Billing History
                  {showBilling ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>

                {showBilling && (
                  <div className="mt-3">
                    {!billingData?.orders?.length ? (
                      <p className="text-xs text-gray-400">No billing records yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {billingData.orders.map((o: any) => {
                          let notes: any = {};
                          try { notes = o.notes ? JSON.parse(o.notes) : {}; } catch { /* ignore */ }
                          const tierName = notes.tierName || '—';
                          const period = notes.period || '';
                          const currency = notes.currency || 'MYR';
                          const subType = notes.orderSubType?.replace(/_/g, ' ') || o.orderType || '';
                          return (
                          <div
                            key={o.id}
                            className="flex items-center justify-between p-3 bg-gray-50 rounded-xl text-xs"
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-0.5">
                                <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  o.status === 'paid' ? 'bg-green-100 text-green-700' :
                                  o.status === 'free' ? 'bg-gray-100 text-gray-600' :
                                  'bg-red-100 text-red-700'
                                }`}>
                                  {o.status}
                                </span>
                                <span className="font-semibold text-gray-800 capitalize">{subType}</span>
                              </div>
                              <p className="text-gray-500">
                                {tierName} · {period} · {new Date(o.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                              </p>
                            </div>
                            <div className="text-right shrink-0 ml-3">
                              <p className="font-bold text-gray-900">
                                {o.totalAmount > 0 ? `${currency} ${Number(o.totalAmount).toFixed(2)}` : 'Free'}
                              </p>
                              <p className="text-[10px] text-gray-400 font-mono">{o.id.slice(0, 8).toUpperCase()}</p>
                            </div>
                          </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* ── Global Defaults (project_admin only) — moved up ────────────── */}
      {isProjectAdmin && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Globe size={18} className="text-[#3b5bdb]" />
              <h3 className="font-bold text-gray-900">Global Defaults</h3>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-gray-500">
              Default currency and country applied across events, merchandise, and membership fees. Individual records can still override these.
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                  Default Currency
                </label>
                <select
                  value={globalForm.defaultCurrency}
                  onChange={(e) => setGlobalForm((f) => ({ ...f, defaultCurrency: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#3b5bdb] bg-white"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                  Default Country
                </label>
                <select
                  value={globalForm.defaultCountry}
                  onChange={(e) => setGlobalForm((f) => ({ ...f, defaultCountry: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#3b5bdb] bg-white"
                >
                  <option value="">— Select country —</option>
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>{c.name} ({c.code})</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex items-center justify-between pt-1">
              {globalMsg ? (
                <div className="flex items-center gap-2 text-emerald-600 text-sm font-medium">
                  <CheckCircle2 size={14} /> {globalMsg}
                </div>
              ) : <span />}
              <Button
                size="sm"
                onClick={() => saveGlobalSettings.mutate()}
                loading={saveGlobalSettings.isPending}
              >
                Save Changes
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Association Profile (project_admin only) ──────────────────────── */}
      {isProjectAdmin && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 size={18} className="text-[#3b5bdb]" />
              <h3 className="font-bold text-gray-900">Association Profile</h3>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Logo / Banner / Policy upload row */}
            <input ref={logoInputRef}   type="file" accept="image/*"       className="hidden" onChange={e => e.target.files?.[0] && handleLogoUpload(e.target.files[0])} />
            <input ref={bannerInputRef} type="file" accept="image/*"       className="hidden" onChange={e => e.target.files?.[0] && handleBannerUpload(e.target.files[0])} />
            <input ref={policyInputRef} type="file" accept="application/pdf" className="hidden" onChange={e => e.target.files?.[0] && handlePolicyUpload(e.target.files[0])} />

            <div className="flex flex-wrap gap-3">
              {/* Logo */}
              <div className="flex flex-col items-center gap-2">
                <div className="w-20 h-20 rounded-2xl border-2 border-dashed border-gray-200 overflow-hidden flex items-center justify-center bg-gray-50 relative">
                  {activeProject.logoUrl
                    ? <img src={activeProject.logoUrl} alt="logo" className="w-full h-full object-cover" />
                    : <Upload size={20} className="text-gray-300" />}
                </div>
                <button
                  onClick={() => logoInputRef.current?.click()}
                  disabled={uploadingLogo}
                  className="text-[11px] font-semibold text-[#3b5bdb] hover:underline disabled:opacity-50"
                >
                  {uploadingLogo ? 'Uploading…' : 'Upload Logo'}
                </button>
              </div>
              {/* Banner */}
              <div className="flex flex-col items-center gap-2">
                <div className="w-36 h-20 rounded-2xl border-2 border-dashed border-gray-200 overflow-hidden flex items-center justify-center bg-gray-50">
                  {activeProject.bannerUrl
                    ? <img src={activeProject.bannerUrl} alt="banner" className="w-full h-full object-cover" />
                    : <Upload size={20} className="text-gray-300" />}
                </div>
                <button
                  onClick={() => bannerInputRef.current?.click()}
                  disabled={uploadingBanner}
                  className="text-[11px] font-semibold text-[#3b5bdb] hover:underline disabled:opacity-50"
                >
                  {uploadingBanner ? 'Uploading…' : 'Upload Banner'}
                </button>
              </div>
              {/* Policy PDF */}
              <div className="flex flex-col items-center gap-2">
                <div className="w-20 h-20 rounded-2xl border-2 border-dashed border-gray-200 flex items-center justify-center bg-gray-50">
                  <FileText size={20} className={activeProject.policyUrl ? 'text-[#3b5bdb]' : 'text-gray-300'} />
                </div>
                <button
                  onClick={() => policyInputRef.current?.click()}
                  disabled={uploadingPolicy}
                  className="text-[11px] font-semibold text-[#3b5bdb] hover:underline disabled:opacity-50"
                >
                  {uploadingPolicy ? 'Uploading…' : activeProject.policyUrl ? 'Replace Policy' : 'Upload Policy'}
                </button>
              </div>
            </div>

            {uploadMsg && (
              <div className="flex items-center gap-2 text-emerald-600 text-sm font-medium">
                <CheckCircle2 size={14} /> {uploadMsg}
              </div>
            )}

            {/* Name & Description */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Association Name</label>
                <input
                  type="text"
                  value={profileForm.name}
                  onChange={e => setProfileForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#3b5bdb] bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Description</label>
                <textarea
                  rows={3}
                  value={profileForm.description}
                  onChange={e => setProfileForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="A short description of your association…"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#3b5bdb] bg-white resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              {profileMsg ? (
                <div className="flex items-center gap-2 text-emerald-600 text-sm font-medium">
                  <CheckCircle2 size={14} /> {profileMsg}
                </div>
              ) : <span />}
              <Button size="sm" onClick={() => saveProfileSettings.mutate()} loading={saveProfileSettings.isPending}>
                Save Changes
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Contact & Location (project_admin only) ───────────────────────── */}
      {isProjectAdmin && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Phone size={18} className="text-emerald-600" />
              <h3 className="font-bold text-gray-900">Contact &amp; Location</h3>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Contact Phone</label>
                <PhoneInputWithPrefix
                  value={contactForm.contactPhone}
                  onChange={(value) => setContactForm(f => ({ ...f, contactPhone: value }))}
                  defaultCountryCode={activeProject?.defaultCountry}
                  placeholder="123456789"
                  selectClassName="px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white"
                  inputClassName="flex-1 px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Contact Email</label>
                <input type="email" value={contactForm.contactEmail} onChange={e => setContactForm(f => ({ ...f, contactEmail: e.target.value }))}
                  placeholder="contact@example.org"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Website</label>
              <input type="url" value={contactForm.website} onChange={e => setContactForm(f => ({ ...f, website: e.target.value }))}
                placeholder="https://www.example.org"
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Address</label>
              <input type="text" value={contactForm.address} onChange={e => setContactForm(f => ({ ...f, address: e.target.value }))}
                placeholder="Street address"
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white" />
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">City</label>
                <input type="text" value={contactForm.city} onChange={e => setContactForm(f => ({ ...f, city: e.target.value }))}
                  placeholder="Kuala Lumpur"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">State</label>
                <input type="text" value={contactForm.state} onChange={e => setContactForm(f => ({ ...f, state: e.target.value }))}
                  placeholder="Selangor"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Postcode</label>
                <input type="text" value={contactForm.postcode} onChange={e => setContactForm(f => ({ ...f, postcode: e.target.value }))}
                  placeholder="50000"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white" />
              </div>
            </div>
            <div className="flex items-center justify-between pt-1">
              {contactMsg ? (
                <div className="flex items-center gap-2 text-emerald-600 text-sm font-medium">
                  <CheckCircle2 size={14} /> {contactMsg}
                </div>
              ) : <span />}
              <Button size="sm" onClick={() => saveContactSettings.mutate()} loading={saveContactSettings.isPending}>
                Save Changes
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Legal & Social (project_admin only) ──────────────────────────── */}
      {isProjectAdmin && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Link2 size={18} className="text-purple-600" />
              <h3 className="font-bold text-gray-900">Legal &amp; Social</h3>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Registration Number</label>
                <input type="text" value={legalForm.registrationNumber} onChange={e => setLegalForm(f => ({ ...f, registrationNumber: e.target.value }))}
                  placeholder="e.g. PPM-012-14-29012000"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Tax Number</label>
                <input type="text" value={legalForm.taxNumber} onChange={e => setLegalForm(f => ({ ...f, taxNumber: e.target.value }))}
                  placeholder="e.g. C123456789"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white" />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Facebook</label>
                <div className="flex">
                  <span className="inline-flex items-center px-3 py-2.5 rounded-l-xl border border-r-0 border-gray-200 bg-gray-50 text-xs text-gray-500 whitespace-nowrap">facebook.com/</span>
                  <input type="text" value={legalForm.facebookHandle} onChange={e => setLegalForm(f => ({ ...f, facebookHandle: e.target.value.replace(/\s/g, '') }))}
                    placeholder="your.page"
                    className="flex-1 min-w-0 px-3 py-2.5 rounded-r-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Instagram</label>
                <div className="flex">
                  <span className="inline-flex items-center px-3 py-2.5 rounded-l-xl border border-r-0 border-gray-200 bg-gray-50 text-xs text-gray-500 whitespace-nowrap">instagram.com/</span>
                  <input type="text" value={legalForm.instagramHandle} onChange={e => setLegalForm(f => ({ ...f, instagramHandle: e.target.value.replace(/\s/g, '') }))}
                    placeholder="your.page"
                    className="flex-1 min-w-0 px-3 py-2.5 rounded-r-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white" />
                </div>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Timezone</label>
              <select
                value={legalForm.timezone}
                onChange={e => setLegalForm(f => ({ ...f, timezone: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white"
              >
                <option value="">— Select timezone —</option>
                {TIMEZONES.map(tz => (
                  <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-between pt-1">
              {legalMsg ? (
                <div className="flex items-center gap-2 text-emerald-600 text-sm font-medium">
                  <CheckCircle2 size={14} /> {legalMsg}
                </div>
              ) : <span />}
              <Button size="sm" onClick={() => saveLegalSettings.mutate()} loading={saveLegalSettings.isPending}>
                Save Changes
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Public Join Settings (project_admin only) ─────────────────────── */}
      {isProjectAdmin && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Globe size={18} className="text-[#3b5bdb]" />
              <h3 className="font-bold text-gray-900">Public Membership</h3>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-gray-500">
              When public signup is enabled, anyone with a referral link can join this association without an admin invitation.
            </p>

            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-200">
              <div>
                <p className="text-sm font-semibold text-gray-800">Allow Public Signup via Referral</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  Members share their referral link; new users click it to join.
                </p>
              </div>
              <button
                onClick={() => togglePublicJoin.mutate(!activeProject.allowPublicJoin)}
                disabled={togglePublicJoin.isPending}
                aria-label="Toggle public join"
                className={`relative w-12 h-6 rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#3b5bdb] ${
                  activeProject.allowPublicJoin ? 'bg-emerald-500' : 'bg-gray-300'
                } ${togglePublicJoin.isPending ? 'opacity-50' : ''}`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 ${
                    activeProject.allowPublicJoin ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {toggleMsg && (
              <div className="flex items-center gap-2 text-emerald-600 text-sm font-medium">
                <CheckCircle2 size={14} />
                {toggleMsg}
              </div>
            )}

            <div className={`p-3 rounded-xl border text-sm ${
              activeProject.allowPublicJoin
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-gray-50 border-gray-200 text-gray-500'
            }`}>
              {activeProject.allowPublicJoin ? (
                <>
                  ✅ <strong>Public signup is active.</strong> Members can share their referral link at:
                  <br />
                  <span className="font-mono text-xs mt-1 block">
                    {window.location.origin}/join/{activeProject.projectSlug}?ref=&#123;CODE&#125;
                  </span>
                </>
              ) : (
                '🔒 Public signup is disabled. Only admin-invited users can join.'
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* (Global Defaults card moved above Association Profile) */}

      {/* ── Membership Subscription Settings (project_admin only) ────────── */}
      {isProjectAdmin && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <BadgeCheck size={18} className="text-[#f59f00]" />
              <h3 className="font-bold text-gray-900">Membership Subscription</h3>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <p className="text-sm text-gray-500">
              When enabled, members must maintain an active paid subscription to access the dashboard. Admins and moderators are always exempt.
            </p>

            {/* Enable toggle */}
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-200">
              <div>
                <p className="text-sm font-semibold text-gray-800">Enable Paid Membership</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  Expired members will be redirected to the renewal page.
                </p>
              </div>
              <button
                onClick={() => setMembershipForm((f) => ({ ...f, membershipEnabled: !f.membershipEnabled }))}
                aria-label="Toggle membership subscription"
                className={`relative w-12 h-6 rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#f59f00] ${
                  membershipForm.membershipEnabled ? 'bg-amber-500' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 ${
                    membershipForm.membershipEnabled ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Fee currency + wallet type */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                  Fee Currency
                </label>
                <select
                  value={membershipForm.membershipCurrency}
                  onChange={(e) => setMembershipForm((f) => ({ ...f, membershipCurrency: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                >
                  <option value="">— Use Global Default ({globalForm.defaultCurrency}) —</option>
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Payment methods */}
            <div>
              <p className="text-xs font-semibold text-gray-600 mb-2 uppercase tracking-wide">Payment Methods</p>
              <div className="flex flex-wrap gap-2 mb-3">
                {([
                  { key: 'membershipAllowOnline' as const, label: 'Online' },
                  { key: 'membershipAllowWallet' as const, label: 'Wallet' },
                  { key: 'membershipAllowPoints' as const, label: 'Points' },
                ] as const).map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMembershipForm((f) => ({ ...f, [key]: !f[key] }))}
                    className={`px-4 py-1.5 rounded-lg text-sm border transition-colors ${
                      membershipForm[key]
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-white text-gray-500 border-gray-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Wallet sub-options */}
              {membershipForm.membershipAllowWallet && (
                <div className="pl-3 border-l-2 border-amber-200 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                      Payment Wallet Type
                    </label>
                    <select
                      value={membershipForm.membershipWalletTypeId}
                      onChange={(e) => setMembershipForm((f) => ({ ...f, membershipWalletTypeId: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                    >
                      <option value="">— Any wallet type —</option>
                      {walletTypes.map((wt) => (
                        <option key={wt.id} value={wt.id}>{wt.name} ({wt.currency})</option>
                      ))}
                    </select>
                    <p className="text-xs text-gray-400 mt-1">Members must pay from this wallet.</p>
                    {(() => {
                      const mshipCurrency = membershipForm.membershipCurrency || globalForm.defaultCurrency;
                      const selectedWt = membershipForm.membershipWalletTypeId
                        ? walletTypes.find((w) => w.id === membershipForm.membershipWalletTypeId)
                        : null;
                      if (selectedWt && selectedWt.currency && mshipCurrency && selectedWt.currency.toUpperCase() !== mshipCurrency.toUpperCase()) {
                        return (
                          <p className="text-xs text-amber-600 mt-1 flex items-center gap-1">
                            ⚠️ Wallet currency ({selectedWt.currency}) does not match membership currency ({mshipCurrency}). Members will be blocked from paying.
                          </p>
                        );
                      }
                      return null;
                    })()}
                  </div>
                </div>
              )}

              {/* Points sub-options — label only, costs are inside each period card */}
              {membershipForm.membershipAllowPoints && (
                <div className={`pl-3 border-l-2 border-amber-200 ${membershipForm.membershipAllowWallet ? 'mt-3' : ''}`}>
                  <p className="text-xs text-gray-400">Points cost is set per renewal period below.</p>
                </div>
              )}
            </div>

            {/* Renewal periods */}
            <div>
              <p className="text-xs font-semibold text-gray-600 mb-2 uppercase tracking-wide">Available Renewal Periods</p>
              <div className="grid sm:grid-cols-2 gap-4">
                {/* Monthly */}
                <div className="p-3 rounded-xl border border-gray-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-800">Monthly</p>
                    <button
                      onClick={() => setMembershipForm((f) => ({ ...f, membershipAllowMonthly: !f.membershipAllowMonthly }))}
                      aria-label="Toggle monthly"
                      className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer focus:outline-none ${
                        membershipForm.membershipAllowMonthly ? 'bg-amber-500' : 'bg-gray-300'
                      }`}
                    >
                      <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200 ${
                        membershipForm.membershipAllowMonthly ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>
                  {membershipForm.membershipAllowMonthly && (
                    <>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 font-medium">
                          {membershipForm.membershipCurrency || globalForm.defaultCurrency}
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={membershipForm.membershipFeeMonthly}
                          onChange={(e) => {
                            const v = e.target.value;
                            if (/^\d*\.?\d*$/.test(v)) setMembershipForm((f) => ({ ...f, membershipFeeMonthly: v }));
                          }}
                          className="w-full pl-12 pr-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                        />
                      </div>
                      {membershipForm.membershipAllowPoints && (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder="0"
                            value={membershipForm.membershipFeePointsMonthly}
                            onChange={(e) => {
                              const v = e.target.value;
                              if (/^\d*$/.test(v)) setMembershipForm((f) => ({ ...f, membershipFeePointsMonthly: v }));
                            }}
                            className="w-28 px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                          />
                          <span className="text-xs text-gray-500">pts</span>
                        </div>
                      )}
                    </>
                  )}
                </div>
                {/* Yearly */}
                <div className="p-3 rounded-xl border border-gray-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-800">Yearly</p>
                    <button
                      onClick={() => setMembershipForm((f) => ({ ...f, membershipAllowYearly: !f.membershipAllowYearly }))}
                      aria-label="Toggle yearly"
                      className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer focus:outline-none ${
                        membershipForm.membershipAllowYearly ? 'bg-amber-500' : 'bg-gray-300'
                      }`}
                    >
                      <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200 ${
                        membershipForm.membershipAllowYearly ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>
                  {membershipForm.membershipAllowYearly && (
                    <>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 font-medium">
                          {membershipForm.membershipCurrency || globalForm.defaultCurrency}
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={membershipForm.membershipFeeYearly}
                          onChange={(e) => {
                            const v = e.target.value;
                            if (/^\d*\.?\d*$/.test(v)) setMembershipForm((f) => ({ ...f, membershipFeeYearly: v }));
                          }}
                          className="w-full pl-12 pr-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                        />
                      </div>
                      {membershipForm.membershipAllowPoints && (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder="0"
                            value={membershipForm.membershipFeePointsYearly}
                            onChange={(e) => {
                              const v = e.target.value;
                              if (/^\d*$/.test(v)) setMembershipForm((f) => ({ ...f, membershipFeePointsYearly: v }));
                            }}
                            className="w-28 px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                          />
                          <span className="text-xs text-gray-500">pts</span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              {membershipMsg ? (
                <div className="flex items-center gap-2 text-emerald-600 text-sm font-medium">
                  <CheckCircle2 size={14} /> {membershipMsg}
                </div>
              ) : <span />}
              <Button
                size="sm"
                onClick={() => saveMembershipSettings.mutate()}
                loading={saveMembershipSettings.isPending}
              >
                Save Changes
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Birthday Voucher Settings ────────────────────────────────────────── */}
      {isProjectAdmin && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cake size={18} className="text-pink-500" />
                <h3 className="font-bold text-gray-900">Birthday Voucher Settings</h3>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => runBdayJobMutation.mutate()}
                  loading={runBdayJobMutation.isPending}
                  title="Manually trigger the daily auto-issue check for today"
                  className="text-xs"
                >
                  <Play size={14} className="mr-1 text-pink-600 fill-pink-600" />
                  Run Daily Check Now
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-gray-500">
              Configure automatic birthday voucher issuance for members. Eligible members whose birthday falls within the trigger window will automatically receive a birthday voucher and WhatsApp notification.
            </p>

            {jobSummary && (
              <div className="p-3.5 bg-pink-50 border border-pink-200 rounded-xl space-y-1.5 text-xs text-pink-900">
                <div className="flex items-center justify-between font-semibold">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-pink-600" />
                    Auto-Issue Job Finished
                  </span>
                  <button
                    onClick={() => setJobSummary(null)}
                    className="text-pink-500 hover:text-pink-800 text-xs font-normal underline"
                  >
                    Dismiss
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2 pt-1 font-medium text-gray-700">
                  <div className="bg-white p-2 rounded border border-pink-100">
                    <div className="text-[10px] text-gray-400 uppercase">Eligible</div>
                    <div className="text-sm font-bold text-gray-900">{jobSummary.eligibleCount}</div>
                  </div>
                  <div className="bg-white p-2 rounded border border-pink-100">
                    <div className="text-[10px] text-gray-400 uppercase">Issued</div>
                    <div className="text-sm font-bold text-pink-600">{jobSummary.issuedCount}</div>
                  </div>
                  <div className="bg-white p-2 rounded border border-pink-100">
                    <div className="text-[10px] text-gray-400 uppercase">Skipped</div>
                    <div className="text-sm font-bold text-gray-600">{jobSummary.skippedCount}</div>
                  </div>
                  <div className="bg-white p-2 rounded border border-pink-100">
                    <div className="text-[10px] text-gray-400 uppercase">Errors</div>
                    <div className="text-sm font-bold text-red-600">{jobSummary.errorCount}</div>
                  </div>
                </div>
                {jobSummary.details && jobSummary.details.length > 0 && (
                  <div className="mt-2 text-gray-700 font-mono text-[11px] bg-white p-2 rounded border border-pink-100 max-h-32 overflow-y-auto space-y-1">
                    {jobSummary.details.map((d, idx) => (
                      <div key={idx} className="flex justify-between border-b border-gray-50 pb-0.5">
                        <span>{d.memberName || d.memberPhone || d.memberId}: {d.status}</span>
                        {d.claimCode && <span className="text-pink-600 font-bold">{d.claimCode}</span>}
                        {d.message && <span className="text-red-500">{d.message}</span>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="p-3 bg-gray-50 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-800">Auto-issue Birthday Vouchers</p>
                  <p className="text-xs text-gray-400">
                    When enabled, the daily job checks and issues birthday vouchers automatically.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBdayForm((f) => ({ ...f, enabled: !f.enabled }))}
                  aria-label="Toggle birthday voucher"
                  className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer focus:outline-none ${
                    bdayForm.enabled ? 'bg-pink-500' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200 ${
                      bdayForm.enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">
                    Voucher Value (Discount Amount)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 font-medium">
                      RM
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="50.00"
                      value={bdayForm.amount}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (/^\d*\.?\d*$/.test(v)) setBdayForm((f) => ({ ...f, amount: v }));
                      }}
                      className="w-full pl-10 pr-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400 bg-white"
                    />
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1">Value of the discount voucher given to the member.</p>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">
                    Minimum Spend
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 font-medium">
                      RM
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="200.00"
                      value={bdayForm.minSpend}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (/^\d*\.?\d*$/.test(v)) setBdayForm((f) => ({ ...f, minSpend: v }));
                      }}
                      className="w-full pl-10 pr-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400 bg-white"
                    />
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1">Required minimum spend before this voucher can be redeemed.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">
                    Issue Window (Days Before Birthday)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={bdayForm.daysBefore}
                    onChange={(e) => setBdayForm((f) => ({ ...f, daysBefore: Math.max(1, parseInt(e.target.value) || 1) }))}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400 bg-white"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">
                    Issued and valid starting {bdayForm.daysBefore} days before birthday.
                  </p>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">
                    Validity Window (Days After Birthday)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={bdayForm.daysAfter}
                    onChange={(e) => setBdayForm((f) => ({ ...f, daysAfter: Math.max(1, parseInt(e.target.value) || 1) }))}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400 bg-white"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">
                    Voucher expires {bdayForm.daysAfter} days after birthday.
                  </p>
                </div>
              </div>

              {/* Test Mode / Tester Whitelist */}
              <div className={`p-3 rounded-xl border space-y-2.5 ${bdayForm.testMode ? 'bg-amber-50/70 border-amber-200' : 'bg-white border-gray-200'}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-gray-800">Test Mode (Restrict Auto-Job to Testers Only)</p>
                      {bdayForm.testMode && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white uppercase">
                          Test Mode ON
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500">
                      When ON, the daily scheduler ONLY sends to the tester phone numbers below instead of real customers. Turn OFF when ready to go live.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBdayForm((f) => ({ ...f, testMode: !f.testMode }))}
                    aria-label="Toggle birthday voucher test mode"
                    className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer focus:outline-none shrink-0 ${
                      bdayForm.testMode ? 'bg-amber-500' : 'bg-gray-300'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200 ${
                        bdayForm.testMode ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {bdayForm.testMode && (
                  <div>
                    <label className="text-xs font-semibold text-amber-900 mb-1 block">
                      Tester Phone Numbers (comma-separated)
                    </label>
                    <input
                      type="text"
                      placeholder="+60178381800,+60123711762"
                      value={bdayForm.testPhones}
                      onChange={(e) => setBdayForm((f) => ({ ...f, testPhones: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-amber-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                    />
                    <p className="text-[11px] text-amber-700 mt-1">
                      Only members matching these phone numbers will receive auto-issued birthday vouchers during Test Mode.
                    </p>
                  </div>
                )}
              </div>

              <div className="p-2.5 bg-amber-50 rounded-lg border border-amber-100 text-xs text-amber-800">
                <strong>Rules enforced:</strong> Max 1 birthday voucher per member per year. Valid From is strictly enforced (cannot be redeemed early or after expiration).
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              {bdayMsg ? (
                <div className="flex items-center gap-2 text-emerald-600 text-sm font-medium">
                  <CheckCircle2 size={14} /> {bdayMsg}
                </div>
              ) : <span />}
              <Button
                size="sm"
                onClick={() => saveBdaySettings.mutate()}
                loading={saveBdaySettings.isPending}
              >
                Save Changes
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Create New Association ─────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PlusCircle size={18} className="text-[#7950f2]" />
              <h3 className="font-bold text-gray-900">Create New Association</h3>
            </div>
            {!showCreate && (
              <Button size="sm" variant="outline" onClick={() => setShowCreate(true)}>
                New Association
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {createSuccess && (
            <div className="mb-4 flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm">
              <CheckCircle2 size={16} />
              {createSuccess}
            </div>
          )}

          {!showCreate && (
            <p className="text-sm text-gray-500">
              Click <strong>New Association</strong> to create a new association. You will be automatically enrolled as the admin.
            </p>
          )}

          {showCreate && (
            <div className="space-y-4">
              {createError && !createError.startsWith('PLAN_LIMIT:') && (
                <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm">
                  {createError}
                </div>
              )}
              {createError && createError.startsWith('PLAN_LIMIT:') && (
                <div className="px-4 py-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                  <p className="text-sm font-semibold text-amber-800">Association Limit Reached</p>
                  <p className="text-xs text-amber-700">{createError.replace('PLAN_LIMIT: ', '')}</p>
                  <a
                    href="/subscribe"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-1 px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
                  >
                    Upgrade Plan
                  </a>
                </div>
              )}

              <Input
                label="Association Name"
                placeholder="e.g. Malaysia Travel Association"
                value={createForm.name}
                onChange={(e) => handleSlugFromName(e.target.value)}
              />
              <div>
                <Input
                  label="URL Slug"
                  placeholder="malaysia-travel-association"
                  value={createForm.projectSlug}
                  onChange={(e) =>
                    setCreateForm((f) => ({
                      ...f,
                      projectSlug: e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
                    }))
                  }
                />
                <p className="text-xs text-gray-400 mt-1">
                  Referral URL: {window.location.origin}/join/<strong>{createForm.projectSlug || 'your-slug'}</strong>
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  onClick={() => createMutation.mutate()}
                  disabled={!isCreateValid}
                  loading={createMutation.isPending}
                  className="flex-1"
                >
                  Create Association
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowCreate(false);
                    setCreateError('');
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
