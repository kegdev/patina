import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { getLastView } from './spots/lastView';
import { configResult, type AppConfig } from './config/env';
import { NotConfigured } from './components/NotConfigured';
import { ErrorBoundary } from './components/ErrorBoundary';
import { getFirebase } from './services/firebase';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { SpacesProvider } from './spaces/SpacesContext';
import { SignInPage } from './pages/SignInPage';
import { HomePage } from './pages/HomePage';
import { SpaceSettingsPage } from './pages/SpaceSettingsPage';
import { SpotEditorPage } from './pages/SpotEditorPage';
import { SpotDetailPage } from './pages/SpotDetailPage';
import { ListPage } from './pages/ListPage';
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
          <Gate db={db} />
        </BrowserRouter>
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
    </SpacesProvider>
  );
}
