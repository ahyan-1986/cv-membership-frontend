import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { ColorModeProvider } from '@/contexts/ColorModeContext';

// Pages
import LandingPage from '@/pages/landing/LandingPage';
import AboutPage from '@/pages/landing/AboutPage';
import ProductPage from '@/pages/landing/ProductPage';
import PricingPage from '@/pages/landing/PricingPage';
import ContactPage from '@/pages/landing/ContactPage';
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import SubscribePage from '@/pages/auth/SubscribePage';
import VerifyEmailPage from '@/pages/auth/VerifyEmailPage';
import InvitePage from '@/pages/auth/InvitePage';
import JoinPage from '@/pages/auth/JoinPage';
import ReferralRedirectPage from '@/pages/auth/ReferralRedirectPage';
import SocialRedirectPage from '@/pages/auth/SocialRedirectPage';
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage';
import PrivacyPolicyPage from '@/pages/legal/PrivacyPolicyPage';
import TermsOfServicePage from '@/pages/legal/TermsOfServicePage';
import DashboardLayout from '@/pages/dashboard/DashboardLayout';
import OverviewPage from '@/pages/dashboard/OverviewPage';
import MembersPage from '@/pages/dashboard/MembersPage';
import RankingsPage from '@/pages/dashboard/RankingsPage';
import PointsPage from '@/pages/dashboard/PointsPage';
import ReferralsPage from '@/pages/dashboard/ReferralsPage';
import WalletPage from '@/pages/dashboard/WalletPage';
import CreateProjectPage from '@/pages/dashboard/CreateProjectPage';
import AssociationSettingsPage from '@/pages/dashboard/AssociationSettingsPage';
import AssociationProfilePage from '@/pages/dashboard/AssociationProfilePage';
import ProfilePage from '@/pages/dashboard/ProfilePage';
import AnnouncementsPage from '@/pages/dashboard/AnnouncementsPage';
import ForumPage from '@/pages/dashboard/ForumPage';
import PostDetailPage from '@/pages/dashboard/PostDetailPage';
import InboxPage from '@/pages/dashboard/InboxPage';
import EventsPage from '@/pages/dashboard/EventsPage';
import EventDetailPage from '@/pages/dashboard/EventDetailPage';
import CalendarPage from '@/pages/dashboard/CalendarPage';
import MyTicketsPage from '@/pages/dashboard/MyTicketsPage';
import OrdersPage from '@/pages/dashboard/OrdersPage';
import TicketScanPage from '@/pages/dashboard/TicketScanPage';
import VerifyEmailRequiredPage from '@/pages/dashboard/VerifyEmailRequiredPage';
import MerchandisePage from '@/pages/dashboard/MerchandisePage';
import MembershipPage from '@/pages/dashboard/MembershipPage';
import ActivityLogPage from '@/pages/dashboard/ActivityLogPage';
import ReportsPage from '@/pages/dashboard/ReportsPage';
import WhatsAppPage from '@/pages/dashboard/WhatsAppPage';
import VouchersPage from '@/pages/dashboard/VouchersPage';
import AffiliatePage from '@/pages/dashboard/AffiliatePage';
import DebugLogsPage from '@/pages/dashboard/DebugLogsPage';
import QuickTopUpPage from '@/pages/dashboard/QuickTopUpPage';
import SpinWheelPage from '@/pages/dashboard/SpinWheelPage';
import WheelPreviewPage from '@/pages/dashboard/WheelPreviewPage';
import ExecuteSpinPage from '@/pages/dashboard/ExecuteSpinPage';
import LuckyDrawHistoryPage from '@/pages/dashboard/LuckyDrawHistoryPage';
import BirthdayVouchersPage from '@/pages/dashboard/BirthdayVouchersPage';
import PromotionsPage from '@/pages/dashboard/PromotionsPage';
import RegisterCustomerPage from '@/pages/dashboard/RegisterCustomerPage';
import { ToastProvider } from '@/components/ui/Toast';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

function SuperAdminRoute({ children }: { children: React.ReactNode }) {
  const { userRole } = useAuth();
  if (userRole === null) return null; // still loading
  return userRole === 'super_admin' ? <>{children}</> : <Navigate to="/dashboard" replace />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ColorModeProvider>
        <ThemeProvider>
        <ToastProvider>
        <BrowserRouter>
          <Routes>
            {/* Public */}
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/about" element={<Navigate to="/login" replace />} />
            <Route path="/products" element={<Navigate to="/login" replace />} />
            <Route path="/pricing" element={<Navigate to="/login" replace />} />
            <Route path="/contact" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<Navigate to="/login" replace />} />
            <Route path="/subscribe" element={<SubscribePage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/invite/:token" element={<InvitePage />} />
            <Route path="/join/:slug" element={<JoinPage />} />
            <Route path="/r/:slug" element={<ReferralRedirectPage />} />
            <Route path="/s/:memberNo/:channel" element={<SocialRedirectPage />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsOfServicePage />} />

            {/* Protected dashboard */}
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<OverviewPage />} />
              <Route path="members" element={<MembersPage />} />
              <Route path="rankings" element={<RankingsPage />} />
              <Route path="points" element={<PointsPage />} />
              <Route path="referrals" element={<ReferralsPage />} />
              <Route path="wallet" element={<WalletPage />} />
              <Route path="affiliate" element={<AffiliatePage />} />
              <Route path="announcements" element={<AnnouncementsPage />} />
              <Route path="posts" element={<ForumPage />} />
              <Route path="posts/:id" element={<PostDetailPage />} />
              <Route path="inbox" element={<InboxPage />} />
              <Route path="events" element={<EventsPage />} />
              <Route path="events/:id" element={<EventDetailPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="my-tickets" element={<MyTicketsPage />} />
              <Route path="orders" element={<OrdersPage />} />
              <Route path="merchandise" element={<MerchandisePage />} />
              <Route path="vouchers" element={<VouchersPage />} />
              <Route path="birthday-vouchers" element={<BirthdayVouchersPage />} />
              <Route path="membership" element={<MembershipPage />} />
              <Route path="whatsapp" element={<WhatsAppPage />} />
              <Route path="activity-log" element={<ActivityLogPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="ticket-scan" element={<TicketScanPage />} />
              <Route path="verify-email" element={<VerifyEmailRequiredPage />} />
              <Route path="create-project" element={
                <SuperAdminRoute><CreateProjectPage /></SuperAdminRoute>
              } />
              <Route path="debug-logs" element={
                <SuperAdminRoute><DebugLogsPage /></SuperAdminRoute>
              } />
              <Route path="association" element={
                <SuperAdminRoute><AssociationProfilePage /></SuperAdminRoute>
              } />
              <Route path="settings" element={
                <SuperAdminRoute><AssociationSettingsPage /></SuperAdminRoute>
              } />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="quick-topup" element={<QuickTopUpPage />} />
              <Route path="register-customer" element={<RegisterCustomerPage />} />
              <Route path="spin-execute" element={<ExecuteSpinPage />} />
              <Route path="spin-wheel" element={<SpinWheelPage />} />
              <Route path="lucky-draw-history" element={<LuckyDrawHistoryPage />} />
              <Route path="spin-history" element={<Navigate to="/dashboard/lucky-draw-history" replace />} />
              <Route path="wheel-preview" element={<WheelPreviewPage />} />
              <Route path="promotions" element={<PromotionsPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        </ToastProvider>
        </ThemeProvider>
        </ColorModeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
