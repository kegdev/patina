import { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { getLastView } from './spots/lastView';
import { configResult, type AppConfig } from './config/env';
import { NotConfigured } from './components/NotConfigured';
import { ErrorBoundary } from './components/ErrorBoundary';
import { getFirebase } from './services/firebase';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { SpacesProvider } from './spaces/SpacesContext';
import { SignInPage } from './pages/SignInPage';
import { lazyPage } from './lazyPage';
import { SyncToasts } from './sync/SyncToasts';
import { UpdateNotice } from './pwa/UpdateNotice';

// Pages load on demand, so the first download stays small.
const HomePage = lazyPage(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })));
const ListPage = lazyPage(() => import('./pages/ListPage').then((m) => ({ default: m.ListPage })));
const SpaceSettingsPage = lazyPage(() => import('./pages/SpaceSettingsPage').then((m) => ({ default: m.SpaceSettingsPage })));
const SpotEditorPage = lazyPage(() => import('./pages/SpotEditorPage').then((m) => ({ default: m.SpotEditorPage })));
const SpotDetailPage = lazyPage(() => import('./pages/SpotDetailPage').then((m) => ({ default: m.SpotDetailPage })));
const SharedSpace = lazyPage(() => import('./shared/SharedSpace').then((m) => ({ default: m.SharedSpace })));
import type { Firestore } from 'firebase/firestore';

export function App() {
  if (!configResult.ok) {
    return <NotConfigured missing={configResult.missing} />;
  }
  return <ConfiguredApp config={configResult.config} />;
}

function ConfiguredApp({ config }: { config: AppConfig }) {
  const { auth, db } = getFirebase(config.firebase);
  return (
    <ErrorBoundary>
      <AuthProvider auth={auth}>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <Suspense fallback={<main className="screen center">Loading...</main>}>
            <Routes>
              {/* Shared links open without sign-in, read-only. */}
              <Route path="/shared/:spaceId/*" element={<SharedSpace db={db} />} />
              <Route path="*" element={<Gate db={db} />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        <SyncToasts />
        <UpdateNotice />
      </AuthProvider>
    </ErrorBoundary>
  );
}

/** "/" (and the installed app's start page) opens the view used last: map or list. */
function LastView() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: `/${getLastView()}`, search }} replace />;
}

function Gate({ db }: { db: Firestore }) {
  const { state } = useAuth();
  if (state.status === 'loading') return <main className="screen center">Loading...</main>;
  if (state.status === 'signedOut') return <SignInPage />;

  return (
    <SpacesProvider db={db} email={state.email}>
      <Suspense fallback={<main className="screen center">Loading...</main>}>
      <Routes>
        <Route path="/" element={<LastView />} />
        <Route path="/map" element={<HomePage />} />
        <Route path="/list" element={<ListPage />} />
        <Route path="/spaces/:spaceId" element={<SpaceSettingsPage />} />
        <Route path="/spaces/:spaceId/spots/new" element={<SpotEditorPage />} />
        <Route path="/spaces/:spaceId/spots/:spotId" element={<SpotDetailPage />} />
        <Route path="/spaces/:spaceId/spots/:spotId/edit" element={<SpotEditorPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </SpacesProvider>
  );
}
