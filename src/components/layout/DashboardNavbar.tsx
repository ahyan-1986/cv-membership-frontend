import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Bell, LogOut, ChevronDown, Menu, X, Check, UserCircle, Palette, Sun, Moon, Star } from 'lucide-react';
import { api, tokenStorage } from '@/api/client';
import { useAuth } from '@/contexts/AuthContext';
import { useProject } from '@/contexts/ProjectContext';
import { useTheme, THEMES } from '@/contexts/ThemeContext';
import { useColorMode } from '@/contexts/ColorModeContext';
import { notificationsApi, type AppNotification } from '@/api/notifications';
import { useWebSocket } from '@/hooks/useWebSocket';
import type { AppProject } from '@/types';
import updateLog from '@/config/update-log.json';

interface UpdateLogEntry {
  version: string;
  date: string;
  title: string;
  items: string[];
}

interface DashboardNavbarProps {
  onMenuClick?: () => void;
}

export function DashboardNavbar({ onMenuClick }: DashboardNavbarProps) {
  const APP_VERSION = (import.meta as any)?.env?.VITE_APP_VERSION || 'v1.0.0';
  const { user, logout, userRole } = useAuth();
  const { projects, activeProject, setActiveProject } = useProject();
  const { theme, setTheme } = useTheme();
  const { mode, toggleMode } = useColorMode();
  const queryClient = useQueryClient();
  const [showProjectPicker, setShowProjectPicker] = useState(false);
  const [projectSearch, setProjectSearch] = useState('');
  const [defaultProjectId, setDefaultProjectIdState] = useState<string | null>(
    () => tokenStorage.getDefaultProjectId()
  );

  const setDefaultMutation = useMutation({
    mutationFn: (projectId: string) => api.patch('/api/user/default-project', { projectId }),
    onSuccess: (_: unknown, projectId: string) => {
      tokenStorage.setDefaultProjectId(projectId);
      setDefaultProjectIdState(projectId);
    },
  });
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUpdateLog, setShowUpdateLog] = useState(false);
  const navigate = useNavigate();
  const pickerRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();

  // ── WebSocket for real-time notifications ──────────────────────────────
  useWebSocket(activeProject?.id);

  // ── Notifications (HTTP fallback, long interval) ───────────────────────
  const { data: unreadData } = useQuery({
    queryKey: ['notif-unread', activeProject?.id],
    queryFn: () => notificationsApi.unreadCount().then((r) => r.data),
    enabled: !!activeProject,
    refetchInterval: 30_000,
    staleTime: 0,
  });
  const { data: notifList } = useQuery({
    queryKey: ['notif-list', activeProject?.id],
    queryFn: () => notificationsApi.list({ size: 20 }).then((r) => r.data),
    enabled: !!activeProject && showNotifications,
    staleTime: 0,
  });
  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notif-unread', activeProject?.id] });
      qc.invalidateQueries({ queryKey: ['notif-list', activeProject?.id] });
    },
  });
  const markOneMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notif-unread', activeProject?.id] });
      qc.invalidateQueries({ queryKey: ['notif-list', activeProject?.id] });
    },
  });

  const unreadCount = unreadData?.count ?? 0;
  const apiNotifs: AppNotification[] = notifList?.data ?? [];
  const updates = (updateLog as UpdateLogEntry[]).length > 0 ? (updateLog as UpdateLogEntry[]) : [{
    version: APP_VERSION,
    date: '2026-03-29',
    title: 'Initial Release',
    items: ['System initialized.'],
  }];

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setShowProjectPicker(false);
        setProjectSearch('');
      }
    }
    if (showProjectPicker) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showProjectPicker]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    }
    if (showUserMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showUserMenu]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    }
    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showNotifications]);

  const filteredProjects = projects.filter((p: AppProject) =>
    p.name.toLowerCase().includes(projectSearch.toLowerCase()) ||
    p.projectSlug.toLowerCase().includes(projectSearch.toLowerCase())
  );

  const handleLogout = () => {
    queryClient.clear();
    logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-50 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] shadow-sm nav-top-accent">
      <div className="px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
        {/* Logo */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Hamburger — mobile only */}
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 -ml-1 rounded-lg text-[var(--text-3)] hover:bg-[var(--hover-bg)] transition-colors"
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <Link to="/dashboard" className="flex items-center gap-2">
            <img src="/logo_horizontal.png" alt="Lai Yan Dining & Lai Lai Kopitiam" className="h-9 w-auto object-contain logo-adaptive" />
          </Link>
        </div>

        {/* Fixed Company Profile Badge (Exclusive for Lai Yan Dining & Lai Lai Kopitiam) */}
        <div className="hidden md:flex items-center mx-4">
          <div className="flex items-center gap-3 px-3.5 py-1.5 rounded-2xl border border-amber-500/20 bg-gradient-to-r from-amber-50/60 via-white to-amber-50/40 dark:from-amber-950/20 dark:via-neutral-900 dark:to-amber-950/10 text-xs font-semibold text-[var(--text-1)] select-none shadow-2xs">
            <div className="flex items-center gap-1.5 shrink-0">
              <img src="/logo_vertical.png" alt="Lai Yan Dining & Lai Lai Kopitiam" className="h-6 w-auto object-contain" />
            </div>
            <div className="flex flex-col">
              <span className="truncate max-w-72 font-black text-xs text-[var(--text-1)] tracking-tight">
                {activeProject?.name === 'Lai Lai Kopitiam Demo'
                  ? 'Lai Yan Dining & Lai Lai Kopitiam'
                  : (activeProject?.name ?? 'Lai Yan Dining & Lai Lai Kopitiam')}
              </span>
              <span className="text-[10px] text-[var(--text-4)] font-medium">Official Member System</span>
            </div>
          </div>
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2 shrink-0 ml-auto">
          {/* System version */}
          <button
            onClick={() => setShowUpdateLog(true)}
            className="hidden lg:flex items-center px-2.5 py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--hover-bg)]/60 backdrop-blur-sm hover:bg-[var(--hover-bg)] transition-colors"
            title="View updates"
          >
            <span className="text-[11px] font-semibold tracking-wide text-[var(--text-4)]">{APP_VERSION}</span>
          </button>

          {/* Bell with notification badge */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => { setShowNotifications(!showNotifications); }}
              className="p-2 rounded-lg text-[var(--text-4)] hover:bg-[var(--hover-bg)] transition-colors cursor-pointer relative"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 bg-red-500 rounded-full text-white text-[10px] font-bold flex items-center justify-center px-0.5">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
            {showNotifications && (
              <div className="absolute top-full right-0 mt-1 bg-[var(--bg-surface)] rounded-xl shadow-lg border border-[var(--border-subtle)] py-2 w-80 z-50 max-h-[420px] flex flex-col">
                <div className="flex items-center justify-between px-4 py-1 shrink-0">
                  <p className="text-xs font-semibold text-[var(--text-4)] uppercase tracking-wide">Notifications</p>
                  {unreadCount > 0 && (
                    <button
                      onClick={() => { markAllMutation.mutate(); setShowNotifications(false); }}
                      className="text-xs text-brand hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="overflow-y-auto flex-1">
                  {/* API notifications */}
                  {apiNotifs.length === 0 && (
                    <p className="px-4 py-3 text-sm text-[var(--text-4)]">No new notifications</p>
                  )}
                  {apiNotifs.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => {
                        if (!n.isRead) markOneMutation.mutate(n.id);
                        setShowNotifications(false);
                        if (n.link) {
                          if (/^https?:\/\//i.test(n.link)) {
                            window.location.assign(n.link);
                          } else {
                            navigate(n.link);
                          }
                        }
                      }}
                      className={`w-full text-left px-4 py-2.5 hover:bg-[var(--hover-bg)] transition-colors border-l-2 ${
                        n.isRead ? 'border-transparent' : 'border-brand'
                      }`}
                    >
                      <p className={`text-sm ${n.isRead ? 'text-[var(--text-3)]' : 'font-medium text-[var(--text-1)]'}`}>{n.title}</p>
                      {n.body && <p className="text-xs text-[var(--text-4)] mt-0.5 truncate">{n.body}</p>}
                      <p className="text-xs text-[var(--text-4)] mt-0.5">{new Date(n.createdAt).toLocaleString()}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Dark mode toggle */}
          <button
            onClick={toggleMode}
            className="p-2 rounded-lg text-[var(--text-4)] hover:bg-[var(--hover-bg)] transition-colors cursor-pointer"
            aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {mode === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {/* User avatar */}
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setShowUserMenu(v => !v)}
              className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-[var(--hover-bg)] transition-colors cursor-pointer"
            >
              <div className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center shrink-0">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt="avatar" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-brand flex items-center justify-center text-white text-sm font-bold">
                    {(user?.firstName?.charAt(0) ?? user?.email?.charAt(0) ?? 'U').toUpperCase()}
                  </div>
                )}
              </div>
              <span className="hidden sm:block text-sm font-medium text-[var(--text-2)] max-w-28 truncate">
                {[user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email}
              </span>
            </button>

            {showUserMenu && (
              <div className="absolute top-full right-0 mt-1 bg-[var(--bg-surface)] rounded-xl shadow-lg border border-[var(--border-subtle)] py-1 min-w-52 z-50">
                <Link
                  to="/dashboard/profile"
                  className="flex items-center gap-2 px-4 py-2 text-sm text-[var(--text-2)] hover:bg-[var(--hover-bg)]"
                  onClick={() => setShowUserMenu(false)}
                >
                  <UserCircle size={15} />
                  My Profile
                </Link>
                {/* Theme colour picker */}
                <div className="px-4 py-2 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center gap-1.5 mb-2">
                    <Palette size={13} className="text-[var(--text-4)]" />
                    <span className="text-xs font-medium text-[var(--text-4)] uppercase tracking-wide">Theme</span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {THEMES.map((t) => (
                      <button
                        key={t.name}
                        title={t.label}
                        onClick={() => { setTheme(t.name); setShowUserMenu(false); }}
                        className="w-6 h-6 rounded-full transition-transform hover:scale-110 ring-offset-1"
                        style={{
                          backgroundColor: t.hex,
                          outline: theme === t.name ? `2px solid ${t.hex}` : '2px solid transparent',
                          outlineOffset: '2px',
                        }}
                        aria-label={t.label}
                      />
                    ))}
                  </div>
                </div>
                <hr className="my-1 border-[var(--border-subtle)]" />
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-500 hover:bg-red-50 cursor-pointer"
                >
                  <LogOut size={15} />
                  Log Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile project switcher */}
      <div className="md:hidden border-t border-gray-100 px-4 py-3 space-y-2 hidden">
        {/* Kept for potential future use; sidebar drawer handles nav now */}
      </div>

      {/* Updates modal */}
      {showUpdateLog && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center pt-20 px-4 pb-6" onClick={() => setShowUpdateLog(false)}>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
          <div
            className="relative w-full max-w-2xl max-h-[80vh] overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
              <div>
                <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--text-4)] font-semibold">System Updates</p>
                <h3 className="text-lg font-bold text-[var(--text-1)] mt-0.5">What&apos;s New</h3>
              </div>
              <button
                onClick={() => setShowUpdateLog(false)}
                className="w-8 h-8 rounded-lg hover:bg-[var(--hover-bg)] flex items-center justify-center"
                aria-label="Close updates"
              >
                <X size={16} className="text-[var(--text-4)]" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {updates.map((entry) => (
                <div key={`${entry.version}-${entry.date}`} className="rounded-xl border border-[var(--border-subtle)] p-4 bg-[var(--hover-bg)]/35">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-bold text-[var(--text-1)]">{entry.title}</p>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--brand-hex)]/15 text-[var(--brand-hex)] shrink-0">{entry.version}</span>
                  </div>
                  <p className="text-[11px] text-[var(--text-4)] mt-1">{entry.date}</p>
                  <ul className="mt-2 space-y-1.5">
                    {entry.items.map((item) => (
                      <li key={item} className="text-[13px] text-[var(--text-2)] leading-relaxed">• {item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
