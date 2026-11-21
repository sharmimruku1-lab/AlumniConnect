import { Navigate, Route, Routes } from 'react-router-dom';
import { LoginScreen } from '@/features/auth/LoginScreen';
import { RegisterScreen } from '@/features/auth/RegisterScreen';
import { VerifyScreen } from '@/features/auth/VerifyScreen';
import { ForgotPasswordScreen } from '@/features/auth/ForgotPasswordScreen';
import { ResetPasswordScreen } from '@/features/auth/ResetPasswordScreen';
import { SearchScreen } from '@/features/search/SearchScreen';
import { AppShell } from '@/features/shell/AppShell';
import { RequireAdmin } from '@/features/shell/RequireAdmin';
import { FeedScreen } from '@/features/feed/FeedScreen';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { PublicProfileScreen } from '@/features/profile/PublicProfileScreen';
import { NetworkScreen } from '@/features/network/NetworkScreen';
import { JobsScreen } from '@/features/jobs/JobsScreen';
import { EventsScreen } from '@/features/events/EventsScreen';
import { MessagesScreen } from '@/features/messaging/MessagesScreen';
import { AdminScreen } from '@/features/admin/AdminScreen';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginScreen />} />
      <Route path="/register" element={<RegisterScreen />} />
      <Route path="/verify" element={<VerifyScreen />} />
      <Route path="/forgot-password" element={<ForgotPasswordScreen />} />
      <Route path="/reset-password" element={<ResetPasswordScreen />} />

      <Route path="/app" element={<AppShell />}>
        <Route index element={<Navigate to="feed" replace />} />
        <Route path="feed" element={<FeedScreen />} />
        <Route path="profile" element={<ProfileScreen />} />
        <Route path="profile/:userId" element={<PublicProfileScreen />} />
        <Route path="network" element={<NetworkScreen />} />
        <Route path="search" element={<SearchScreen />} />
        <Route path="jobs" element={<JobsScreen />} />
        <Route path="events" element={<EventsScreen />} />
        <Route path="messages" element={<MessagesScreen />} />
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
