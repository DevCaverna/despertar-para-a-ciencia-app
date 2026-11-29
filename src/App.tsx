import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from 'react-router';

import { LoadingState } from '@/components/LoadingState';
import { RouteStatus } from '@/components/RouteStatus';
import { useSession } from '@/contexts/SessionContext';
import { AppLayout } from '@/layouts/AppLayout';
import { FeedPage } from '@/pages/FeedPage';
import { PostDetailPage } from '@/pages/PostDetailPage';
import { getAuthDestination } from '@/utils/auth-destination';

const AcademicWorksPage = lazy(() =>
  import('@/pages/AcademicWorksPage').then((module) => ({ default: module.AcademicWorksPage })),
);
const AcademicWorkDetailPage = lazy(() =>
  import('@/pages/AcademicWorkDetailPage').then((module) => ({
    default: module.AcademicWorkDetailPage,
  })),
);

function AcademicWorkGenerateRedirect() {
  const { id } = useParams();
  return (
    <Navigate
      to={id ? `/academic-works/${encodeURIComponent(id)}` : '/academic-works'}
      replace
    />
  );
}

const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((module) => ({ default: module.DashboardPage })),
);
const LoginPage = lazy(() =>
  import('@/pages/LoginPage').then((module) => ({ default: module.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('@/pages/RegisterPage').then((module) => ({ default: module.RegisterPage })),
);
const SessionProblemPage = lazy(() =>
  import('@/pages/SessionProblemPage').then((module) => ({ default: module.SessionProblemPage })),
);

function WaitForSession() {
  const { t } = useTranslation();
  const { status } = useSession();
  return status === 'initializing' ? <LoadingState label={t('loadingSession')} /> : <Outlet />;
}

const DraftListPage = lazy(() =>
  import('@/pages/DraftListPage').then((module) => ({ default: module.DraftListPage })),
);
const DraftEditorPage = lazy(() =>
  import('@/pages/DraftEditorPage').then((module) => ({ default: module.DraftEditorPage })),
);

function DraftRoute() {
  const { t } = useTranslation();
  const { user, profileStatus, editorAccess } = useSession();
  const location = useLocation();
  const state = { from: location };
  if (!user) return <Navigate to="/login" replace state={state} />;
  if (profileStatus === 'loading' || profileStatus === 'none' || editorAccess === 'checking')
    return <LoadingState label={t('checkingProfile')} />;
  if (profileStatus === 'not-found') return <Navigate to="/register" replace state={state} />;
  if (profileStatus !== 'ready') return <SessionProblemPage />;
  if (editorAccess !== 'allowed')
    return <RouteStatus title={t('draftAccessDenied')} message={t('draftAccessDeniedMessage')} />;
  return <Outlet />;
}

function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useTranslation();
  const { user, profileStatus } = useSession();
  const { state } = useLocation();

  if (user) {
    if (profileStatus === 'loading' || profileStatus === 'none') {
      return <LoadingState label={t('checkingProfile')} />;
    }
    if (profileStatus === 'ready') return <Navigate to={getAuthDestination(state)} replace />;
    if (profileStatus === 'not-found' && mode === 'login') {
      return <Navigate to="/register" replace state={state} />;
    }
    if (profileStatus === 'inactive' || profileStatus === 'error') return <SessionProblemPage />;
  }

  return mode === 'login' ? <LoginPage /> : <RegisterPage />;
}

function EditorRoute() {
  const { user, profileStatus, editorAccess } = useSession();
  const { t } = useTranslation();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (profileStatus === 'loading' || profileStatus === 'none' || editorAccess === 'checking')
    return <LoadingState label={t('checkingProfile')} />;
  if (profileStatus === 'not-found')
    return <Navigate to="/register" replace state={{ from: location }} />;
  if (profileStatus !== 'ready') return <SessionProblemPage />;
  if (editorAccess !== 'allowed')
    return (
      <RouteStatus
        title={t('academicWorkAccessDenied')}
        message={t('academicWorkAccessDeniedMessage')}
      />
    );
  return <Outlet />;
}

export default function App() {
  return (
    <AppLayout>
      <Suspense fallback={<LoadingState />}>
        <Routes>
          <Route path="/" element={<FeedPage />} />
          <Route path="/posts/:id" element={<PostDetailPage />} />
          <Route element={<WaitForSession />}>
            <Route element={<EditorRoute />}>
              <Route path="/academic-works" element={<AcademicWorksPage />} />
              <Route path="/academic-works/:id" element={<AcademicWorkDetailPage />} />
              <Route
                path="/academic-works/:id/generate"
                element={<AcademicWorkGenerateRedirect />}
              />
            </Route>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route path="/session" element={<SessionProblemPage />} />
            <Route element={<DraftRoute />}>
              <Route path="/drafts" element={<DraftListPage />} />
              <Route path="/drafts/new" element={<DraftEditorPage />} />
              <Route path="/drafts/:id/edit" element={<DraftEditorPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppLayout>
  );
}
