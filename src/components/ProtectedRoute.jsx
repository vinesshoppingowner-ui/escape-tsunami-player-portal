import { useEffect } from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import AppLoadingScreen from '@/components/AppLoadingScreen';

const DefaultFallback = () => <AppLoadingScreen />;

export default function ProtectedRoute({ fallback = <DefaultFallback />, unauthenticatedElement }) {
  const { isAuthenticated, isLoadingAuth, authChecked, authError, checkUserAuth } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (!authChecked && !isLoadingAuth) {
      checkUserAuth();
    }
  }, [authChecked, isLoadingAuth, checkUserAuth]);

  if (isLoadingAuth || !authChecked) {
    return fallback;
  }

  const returnTarget = `${location.pathname}${location.search || ''}`;
  const loginRedirect =
    returnTarget && returnTarget !== '/' && returnTarget !== '/login'
      ? <Navigate to={`/login?returnTo=${encodeURIComponent(returnTarget)}`} replace />
      : unauthenticatedElement;

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    }
    return loginRedirect;
  }

  if (!isAuthenticated) {
    return loginRedirect;
  }

  return <Outlet />;
}