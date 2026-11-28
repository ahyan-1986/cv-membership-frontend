import { NavLink, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import {
  LayoutDashboard,
  Users,
  UserPlus,
  Zap,
  Wallet,
  Star,
  Settings,
  Tag,
  ClipboardList,
  BarChart3,
  X,
  MessageCircle,
  Trophy,
  Sparkles,
  Ticket,
  Eye,
  History,
  Cake,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useProject } from '@/contexts/ProjectContext';
import { useAuth } from '@/contexts/AuthContext';

// ── Types ──────────────────────────────────────────────────────────────────
type NavItem = {
  to: string;
  icon: React.ElementType;
  label: string;
  end?: boolean;
  minRole?: string;
  membershipOnly?: boolean;
  superAdminOnly?: boolean;
};

type NavCategory = {
  heading: string;
  items: NavItem[];
};

// ── Navigation Structure ────────────────────────────────────────────────────
const NAV_CATEGORIES: NavCategory[] = [
  {
    heading: 'Core Operations',
    items: [
      { to: '/dashboard', icon: LayoutDashboard, label: 'Overview', end: true },
      { to: '/dashboard/quick-topup', icon: Zap, label: 'Quick Top-Up & Redeem', minRole: 'admin' },
      { to: '/dashboard/register-customer', icon: UserPlus, label: 'Register Customer', minRole: 'admin' },
      { to: '/dashboard/spin-execute', icon: Sparkles, label: 'Spin Terminal & Voucher Redemption', minRole: 'admin' },
      { to: '/dashboard/members', icon: Users, label: 'Customer List', minRole: 'admin' },
    ],
  },
  {
    heading: 'Loyalty & Credit',
    items: [
      { to: '/dashboard/wallet', icon: Wallet, label: 'Credit Wallet', minRole: 'admin' },
      { to: '/dashboard/vouchers', icon: Ticket, label: 'Vouchers & Claims', minRole: 'admin' },
      { to: '/dashboard/birthday-vouchers', icon: Cake, label: 'Birthday Vouchers', minRole: 'admin' },
      { to: '/dashboard/lucky-draw-history', icon: History, label: 'Lucky Draw History', minRole: 'admin' },
      { to: '/dashboard/wheel-preview', icon: Eye, label: 'Wheel Preview', minRole: 'moderator' },
      { to: '/dashboard/spin-wheel', icon: Trophy, label: 'Wheel Settings', minRole: 'project_admin' },
    ],
  },
  {
    heading: 'System & Config',
    items: [
      { to: '/dashboard/whatsapp', icon: MessageCircle, label: 'WhatsApp API', minRole: 'project_admin' },
      { to: '/dashboard/reports', icon: BarChart3, label: 'Reports', minRole: 'admin' },
      { to: '/dashboard/activity-log', icon: ClipboardList, label: 'Activity Log', minRole: 'admin' },
    ],
  },
];

// ── Role helpers ─────────────────────────────────────────────────────────────
// Correct hierarchy: user < moderator < admin < project_admin
const HIERARCHY = ['user', 'moderator', 'admin', 'project_admin'];

function hasMinRole(role: string | null, minRole?: string, isSuperAdmin?: boolean): boolean {
  if (isSuperAdmin) return true;
  if (!minRole) return true;
  if (!role) return false;
  return HIERARCHY.indexOf(role) >= HIERARCHY.indexOf(minRole);
}

// ── Link component ───────────────────────────────────────────────────────────
function SidebarLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const Icon = item.icon;
  return (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'group flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all duration-200',
          isActive
            ? 'bg-[var(--brand-hex)] text-white font-semibold shadow-sm sidebar-active-glow'
            : 'text-[var(--text-3)] font-medium hover:bg-[var(--hover-bg)] hover:text-[var(--text-1)] hover:translate-x-0.5'
        )
      }
    >
      {({ isActive }: { isActive: boolean }) => (
        <>
          <span className={cn(
            'flex items-center justify-center w-7 h-7 rounded-md transition-colors shrink-0',
            isActive ? 'bg-white/20' : 'group-hover:bg-[var(--hover-bg)]'
          )}>
            <Icon size={15} />
          </span>
          {item.label}
        </>
      )}
    </NavLink>
  );
}

// ── Sidebar inner content ─────────────────────────────────────────────────────
function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { activeMemberRole, activeProject } = useProject();
  const { userRole } = useAuth();

  const visibleCategories = NAV_CATEGORIES.map((cat) => ({
    ...cat,
    items: cat.items.filter(
      (item) =>
        (!item.superAdminOnly || userRole === 'super_admin') &&
        (item.superAdminOnly || userRole === 'super_admin' || hasMinRole(activeMemberRole, item.minRole, userRole === 'super_admin')) &&
        (!item.membershipOnly || activeProject?.membershipEnabled)
    ),
  })).filter((cat) => cat.items.length > 0);

  return (
    <>

      <nav className="flex-1 px-2 py-3 overflow-y-auto space-y-4">
        {visibleCategories.map((cat) => (
          <div key={cat.heading}>
            {cat.heading !== 'Overview' && (
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-4)] px-3 mb-1 mt-1 select-none">
                {cat.heading}
              </p>
            )}
            <div className="space-y-0.5">
              {cat.items.map((item) => (
                <SidebarLink key={item.to} item={item} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-2 border-t border-[var(--border-subtle)]" />
    </>
  );
}

// ── Public component ──────────────────────────────────────────────────────────
interface DashboardSidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function DashboardSidebar({ isOpen = false, onClose }: DashboardSidebarProps) {
  const location = useLocation();

  // Close mobile drawer on route change
  useEffect(() => {
    if (onClose) onClose();
  }, [location.pathname]);

  return (
    <>
      {/* ── Desktop sidebar ───────────────────────────────────── */}
      <aside className="hidden lg:flex lg:flex-col w-60 bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] min-h-[calc(100vh-4rem)]">
        <SidebarContent />
      </aside>

      {/* ── Mobile drawer backdrop ──────────────────────────────── */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* ── Mobile drawer panel ─────────────────────────────────── */}
      <aside
        className={cn(
          'fixed top-0 left-0 z-50 h-full w-72 bg-[var(--bg-surface)] shadow-xl flex flex-col transition-transform duration-300 lg:hidden',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Drawer header */}
        <div className="flex items-center justify-between px-4 h-16 border-b border-[var(--border-subtle)]">
          <span className="text-sm font-semibold text-[var(--text-1)]">Menu</span>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-[var(--text-3)] hover:bg-[var(--hover-bg)] transition-colors"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>
        <SidebarContent onNavigate={onClose} />
      </aside>
    </>
  );
}

