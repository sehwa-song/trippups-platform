import { lazy, Suspense } from 'react'
import { BrowserRouter, Outlet, Routes, Route } from 'react-router-dom'

import HomePage from './pages/HomePage'
import DiscoverPage from './pages/DiscoverPage'
import Layout from './components/Layout'
import { AuthProvider, RequireAuth } from './features/auth/AuthProvider'
import { ProfileProvider } from './features/profile/ProfileProvider'

const LoginPage = lazy(() => import('./pages/LoginPage'))
const SwipePage = lazy(() => import('./pages/SwipePage'))
const SavedDestinationsPage = lazy(() => import('./pages/SavedDestinationsPage'))
const AccountPage = lazy(() => import('./pages/AccountPage'))
const MyTripPage = lazy(() => import('./pages/MyTripPage'))
const ActivitiesPage = lazy(() => import('./pages/ActivitiesPage'))

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ProfileProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/discover" element={<DiscoverPage />} />
              <Route element={<Suspense fallback={<p role="status">화면을 불러오는 중입니다.</p>}><Outlet /></Suspense>}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/swipe" element={<SwipePage />} />
                <Route path="/activities" element={<ActivitiesPage />} />
                <Route path="/activities/:activityId" element={<ActivitiesPage />} />
                <Route element={<RequireAuth />}>
                  <Route path="/saved" element={<SavedDestinationsPage />} />
                  <Route path="/account" element={<AccountPage />} />
                  <Route path="/trips" element={<MyTripPage />} />
                </Route>
              </Route>
            </Route>
          </Routes>
        </ProfileProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
