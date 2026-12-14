import { lazy, Suspense } from 'react'
import { BrowserRouter, Outlet, Routes, Route } from 'react-router-dom'

import HomePage from './pages/HomePage'
import DiscoverPage from './pages/DiscoverPage'
import Layout from './components/Layout'
import NotFoundPage from './pages/NotFoundPage'
import { AuthProvider, RequireAuth } from './features/auth/AuthProvider'
import { ProfileProvider } from './features/profile/ProfileProvider'

const LoginPage = lazy(() => import('./pages/LoginPage'))
const SwipePage = lazy(() => import('./pages/SwipePage'))
const SavedDestinationsPage = lazy(() => import('./pages/SavedDestinationsPage'))
const AccountPage = lazy(() => import('./pages/AccountPage'))
const MyTripPage = lazy(() => import('./pages/MyTripPage'))
const ActivitiesPage = lazy(() => import('./pages/ActivitiesPage'))
const MatesPage = lazy(() => import('./pages/MatesPage'))
const GuidePage = lazy(() => import('./pages/GuidePage'))
const TravelToolsPage = lazy(() => import('./pages/TravelToolsPage'))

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
                <Route path="/mates" element={<MatesPage />} />
                <Route path="/guide" element={<GuidePage />} />
                <Route path="/tools" element={<TravelToolsPage />} />
                <Route path="/activities" element={<ActivitiesPage />} />
                <Route path="/activities/:activityId" element={<ActivitiesPage />} />
                <Route element={<RequireAuth />}>
                  <Route path="/saved" element={<SavedDestinationsPage />} />
                  <Route path="/account" element={<AccountPage />} />
                  <Route path="/trips" element={<MyTripPage />} />
                </Route>
              </Route>
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </ProfileProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
