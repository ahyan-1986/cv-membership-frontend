import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useProject } from '@/contexts/ProjectContext';
import { ProjectProvider } from '@/contexts/ProjectContext';
import { DashboardNavbar } from '@/components/layout/DashboardNavbar';
import { DashboardSidebar } from '@/components/layout/DashboardSidebar';

function DashboardContent() {
  const { activeMemberRole, isMembershipExpired, isMemberInactive } = useProject();
  const { logout } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (isMemberInactive) {
    logout();
    return <Navigate to="/login" state={{ errorMsg: 'Your account is inactive. Please contact administrator.' }} replace />;
  }

  // Membership expiry gate: only regular users are redirected.
  // project_admin / admin bypass the paywall.
  // Wait until activeMemberRole is loaded (not null) before deciding to redirect,
  // to avoid flash-redirecting admins/moderators on initial render.
  const isPrivileged = activeMemberRole === 'project_admin' || activeMemberRole === 'admin';
  const roleKnown = activeMemberRole !== null;

  const isMembershipPage = location.pathname.startsWith('/dashboard/membership');
  // Email verification takes priority — don't apply membership gate while user is on the
  // verify-email page, otherwise both redirects fight each other in an infinite loop.
  const isVerifyEmailPage = location.pathname === '/dashboard/verify-email';

  if (isMembershipExpired && !isPrivileged && roleKnown && !isMembershipPage && !isVerifyEmailPage) {
    return <Navigate to="/dashboard/membership" replace />;
  }

  const lockdownMode = isMembershipExpired && !isPrivileged && roleKnown;

  return (
    <div className="dashboard-shell min-h-screen bg-[var(--bg-page)]">
      <DashboardNavbar onMenuClick={() => setSidebarOpen(true)} />
      <div className="flex">
        {!lockdownMode && (
          <DashboardSidebar
            isOpen={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
          />
        )}
        <main className="flex-1 min-w-0 p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default function DashboardLayout() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--brand-hex)] animate-pulse" />
          <p className="text-sm text-gray-400">Loading…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }


  return (
    <ProjectProvider>
      <DashboardContent />
    </ProjectProvider>
  );
}
