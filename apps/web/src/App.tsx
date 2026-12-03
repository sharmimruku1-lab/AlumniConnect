import { Navigate, Route, Routes } from 'react-router-dom';
import { LoginScreen } from '@/features/auth/LoginScreen';
import { RegisterScreen } from '@/features/auth/RegisterScreen';
import { VerifyScreen } from '@/features/auth/VerifyScreen';
import { ForgotPasswordScreen } from '@/features/auth/ForgotPasswordScreen';
import { ResetPasswordScreen } from '@/features/auth/ResetPasswordScreen';
import { SearchScreen } from '@/features/search/SearchScreen';
import { AppShell } from '@/features/shell/AppShell';
import { RequireAdmin } from '@/features/shell/RequireAdmin';
import { HomeRedirect, RequireMember } from '@/features/shell/RequireMember';
import { SettingsScreen } from '@/features/shell/SettingsScreen';
import { FeedScreen } from '@/features/feed/FeedScreen';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { PublicProfileScreen } from '@/features/profile/PublicProfileScreen';
import { NetworkScreen } from '@/features/network/NetworkScreen';
import { JobsScreen } from '@/features/jobs/JobsScreen';
import { EventsScreen } from '@/features/events/EventsScreen';
import { MessagesScreen } from '@/features/messaging/MessagesScreen';
import { AdminScreen } from '@/features/admin/AdminScreen';
import { ModerationScreen } from '@/features/moderation/ModerationScreen';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to={import.meta.env.VITE_PREVIEW === 'true' ? '/app' : '/login'} replace />} />
      <Route path="/login" element={<LoginScreen />} />
      <Route path="/register" element={<RegisterScreen />} />
      <Route path="/verify" element={<VerifyScreen />} />
      <Route path="/forgot-password" element={<ForgotPasswordScreen />} />
      <Route path="/reset-password" element={<ResetPasswordScreen />} />

      <Route path="/app" element={<AppShell />}>
        <Route index element={<HomeRedirect />} />
        {/* member features — admin accounts are redirected to their dashboard */}
        <Route path="feed" element={<RequireMember><FeedScreen /></RequireMember>} />
        <Route path="profile" element={<RequireMember><ProfileScreen /></RequireMember>} />
        <Route path="network" element={<RequireMember><NetworkScreen /></RequireMember>} />
        <Route path="search" element={<RequireMember><SearchScreen /></RequireMember>} />
        <Route path="jobs" element={<RequireMember><JobsScreen /></RequireMember>} />
        <Route path="events" element={<RequireMember><EventsScreen /></RequireMember>} />
        <Route path="messages" element={<RequireMember><MessagesScreen /></RequireMember>} />
        {/* batch moderators only — the screen sends anyone else back to the feed */}
        <Route path="moderate" element={<RequireMember><ModerationScreen /></RequireMember>} />
        {/* open to both: a member opens any approved member; a department admin opens their own department's */}
        <Route path="profile/:userId" element={<PublicProfileScreen />} />
        <Route path="settings" element={<SettingsScreen />} />
        <Route
          path="admin"
          element={
            <RequireAdmin>
              <AdminScreen />
            </RequireAdmin>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
