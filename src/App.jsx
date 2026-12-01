import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
// Add page imports here
import { Navigate } from 'react-router-dom';
import HomePage from './pages/HomePage';
import MemberPortalPage from './pages/MemberPortalPage';
import MyAppealsPage from './pages/MyAppealsPage';
import ApplicationsDirectoryPage from './pages/ApplicationsDirectoryPage';
import ApplicationFormPage from './pages/ApplicationFormPage';
import ManageApplicationsPage from './pages/ManageApplicationsPage';
import NotificationsPage from './pages/NotificationsPage';
import AdminDashboard from './pages/AdminDashboard';
import RobloxOAuthCallbackPage from './pages/RobloxOAuthCallbackPage';
import SupportReplyPage from './pages/SupportReplyPage';
import DestinationPage from './pages/DestinationPage';

import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import Mfa from '@/pages/Mfa';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useDesktopApp } from '@/hooks/useDesktopApp';
import DesktopSplashScreen from '@/components/desktop/DesktopSplashScreen';
import DesktopNotifications from '@/components/desktop/DesktopNotifications';
import { useSeasonalTheme } from '@/hooks/useSeasonalTheme';
import SeasonalEffects from '@/components/SeasonalEffects';
import IpBanCheck from '@/components/IpBanCheck';
import MaintenanceGuard from '@/components/site/MaintenanceGuard';
import AccentApplier from '@/components/AccentApplier';
import LandingRedirect from '@/components/LandingRedirect';
import BackgroundEffectLayer from '@/components/BackgroundEffectLayer';
import WelcomeModal from '@/components/WelcomeModal';
import StaffDestinationModal from '@/components/StaffDestinationModal';
import AutoRefreshOnPublish from '@/components/AutoRefreshOnPublish';
import AppLoadingScreen from '@/components/AppLoadingScreen';
import { useUserPrefs } from '@/lib/userPrefs';

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();
  const isDesktopApp = useDesktopApp();
  const season = useSeasonalTheme();
  const prefs = useUserPrefs();

  const searchParams = new URLSearchParams(window.location.search);
  const isMobileViewport = typeof window !== 'undefined' && (
    window.matchMedia?.('(max-width: 768px)')?.matches ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(window.navigator?.userAgent || '')
  );
  const isLoading = isLoadingPublicSettings || isLoadingAuth || searchParams.has('loading');
  const showDesktopSplash = !isMobileViewport && (isDesktopApp || searchParams.has('splash'));

  if (isLoading) {
    return <AppLoadingScreen />;
  }

  let content;
  if (authError?.type === 'user_not_registered') {
    content = <UserNotRegisteredError />;
  } else if (authError?.type === 'auth_required') {
    navigateToLogin();
    content = null;
  } else {
    content = (
      <Routes>
        {/* Add your page Route elements here */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/mfa" element={<Mfa />} />
        <Route path="/" element={<HomePage />} />
        <Route path="/apply/:id" element={<ApplicationFormPage />} />
        <Route path="/support-reply" element={<SupportReplyPage />} />
        <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
          <Route path="/destination" element={<DestinationPage />} />
          <Route path="/portal" element={<MemberPortalPage />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/applications" element={<ApplicationsDirectoryPage />} />
          <Route path="/my-appeals" element={<MyAppealsPage />} />
          <Route path="/manage-applications" element={<ManageApplicationsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/roblox-callback" element={<RobloxOAuthCallbackPage />} />
        </Route>
        <Route path="*" element={<PageNotFound />} />
      </Routes>
    );
  }

  return (
    <IpBanCheck>
      <MaintenanceGuard>
        <AutoRefreshOnPublish />
        <AccentApplier />
        <BackgroundEffectLayer />
        {!isLoading && <LandingRedirect />}
        {prefs.seasonal_effects && !prefs.reduce_motion && <SeasonalEffects season={season} />}
        {!isLoading && <WelcomeModal />}
        {!isLoading && <StaffDestinationModal />}
        {showDesktopSplash && <DesktopSplashScreen ready={!isLoading} />}
        {isMobileViewport && <AppLoadingScreen ready={!isLoading} />}
        <DesktopNotifications isDesktopApp={isDesktopApp} />
        {content}
      </MaintenanceGuard>
    </IpBanCheck>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App