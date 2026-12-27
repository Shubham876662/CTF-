import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer } from './components/ToastContainer';
import { PublicLayout } from './layouts/PublicLayout';
import { WorkspaceLayout } from './layouts/WorkspaceLayout';
import { NotFoundPage } from './pages/NotFoundPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminEventAndGeneratorPage } from './pages/admin/AdminEventAndGeneratorPage';
import { AdminEventWorkspacePage } from './pages/admin/AdminEventWorkspacePage';
import { AdminEventsPage } from './pages/admin/AdminEventsPages';
import {
  DeveloperDashboardPage,
  DeveloperLoginPage,
  DeveloperPricingPage,
  DeveloperSettingsPage,
} from './pages/developer/DeveloperPages';
import {
  AdminEnquiriesPage,
  AdminPricingPage,
  AdminSettingsPage,
} from './pages/admin/AdminManagementPages';
import {
  PlayerCertificatesPage,
  PlayerProfilePage,
} from './pages/player/PlayerAccountPages';
import { PlayerChallengeSolvePage } from './pages/player/PlayerChallengesPage';
import { PlayerDashboardPage } from './pages/player/PlayerDashboardPage';
import { PlayerEventWorkspacePage } from './pages/player/PlayerEventWorkspacePage';
import {
  PlayerExploreEventsPage,
  PlayerMyEventsPage,
} from './pages/player/PlayerEventsAndTeamPages';
import { AboutPage } from './pages/public/AboutPage';
import { LoginPage, RegisterPage } from './pages/public/AuthPages';
import { ContactPage } from './pages/public/ContactPage';
import { EventDetailsPage } from './pages/public/EventDetailsPage';
import { EventsPage } from './pages/public/EventsPage';
import { HomePage } from './pages/public/HomePage';
import { PricingPage } from './pages/public/PricingPage';
import { AutoCTFProvider, useAutoCTF } from './store/AutoCTFContext';
import { ThemeProvider } from './store/ThemeContext';
import { UserRoleType } from './types/database';

const RequireRole: React.FC<{
  allowed: UserRoleType[];
  loginPath?: string;
  children: React.ReactNode;
}> = ({ allowed, loginPath = '/login', children }) => {
  const { currentUser, currentRole } = useAutoCTF();
  if (!currentUser) {
    return <Navigate to={loginPath} replace />;
  }
  if (!currentRole || !allowed.includes(currentRole)) {
    const fallback =
      currentRole === 'developer' ? '/developer' : currentRole === 'player' ? '/player' : '/admin';
    return <Navigate to={fallback} replace />;
  }
  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AutoCTFProvider>
          <BrowserRouter>
          <Routes>
            {/* Public Website */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/events" element={<EventsPage />} />
              <Route path="/events/:slug" element={<EventDetailsPage />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* Admin / Organizer Workspace */}
            <Route
              path="/admin"
              element={
                <RequireRole allowed={['admin', 'organizer']}>
                  <WorkspaceLayout mode="admin" />
                </RequireRole>
              }
            >
              <Route index element={<AdminDashboardPage />} />
              <Route path="events" element={<AdminEventsPage />} />
              <Route path="events/:eventId" element={<AdminEventWorkspacePage />} />
              <Route path="create-event" element={<AdminEventAndGeneratorPage />} />
              <Route path="generator" element={<Navigate to="/admin/create-event?tab=generate" replace />} />
              <Route path="library" element={<Navigate to="/admin/events" replace />} />
              <Route path="instances" element={<Navigate to="/admin/events" replace />} />
              <Route path="participants" element={<Navigate to="/admin/events" replace />} />
              <Route path="teams" element={<Navigate to="/admin/events" replace />} />
              <Route path="submissions" element={<Navigate to="/admin/events" replace />} />
              <Route path="leaderboard" element={<Navigate to="/admin/events" replace />} />
              <Route path="certificates" element={<Navigate to="/admin/events" replace />} />
              <Route path="pricing" element={<AdminPricingPage />} />
              <Route path="enquiries" element={<AdminEnquiriesPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>

            {/* Internal Developer Portal (excluded from public site navigation) */}
            <Route path="/developer-login" element={<DeveloperLoginPage />} />
            <Route
              path="/developer"
              element={
                <RequireRole allowed={['developer']} loginPath="/developer-login">
                  <WorkspaceLayout mode="developer" />
                </RequireRole>
              }
            >
              <Route index element={<DeveloperDashboardPage />} />
              <Route path="pricing" element={<DeveloperPricingPage />} />
              <Route path="enquiries" element={<AdminEnquiriesPage />} />
              <Route path="settings" element={<DeveloperSettingsPage />} />
            </Route>

            {/* Player Workspace */}
            <Route
              path="/player"
              element={
                <RequireRole allowed={['player', 'admin', 'organizer']}>
                  <WorkspaceLayout mode="player" />
                </RequireRole>
              }
            >
              <Route index element={<PlayerDashboardPage />} />
              <Route path="explore" element={<PlayerExploreEventsPage />} />
              <Route path="events" element={<PlayerMyEventsPage />} />
              <Route path="events/:eventId" element={<PlayerEventWorkspacePage />} />
              <Route
                path="events/:eventId/challenges/:challengeId"
                element={<PlayerChallengeSolvePage />}
              />
              <Route path="team" element={<Navigate to="/player/events" replace />} />
              <Route path="challenges" element={<Navigate to="/player/events" replace />} />
              <Route
                path="challenges/:eventId/:challengeId"
                element={<PlayerChallengeSolvePage />}
              />
              <Route path="submissions" element={<Navigate to="/player/events" replace />} />
              <Route path="leaderboard" element={<Navigate to="/player/events" replace />} />
              <Route path="certificates" element={<PlayerCertificatesPage />} />
              <Route path="profile" element={<PlayerProfilePage />} />
            </Route>
            </Routes>
            <ToastContainer />
          </BrowserRouter>
        </AutoCTFProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
};

export default App;
