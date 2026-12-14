import { Navigate, Route, Routes } from 'react-router-dom'
import { useApp } from './store/AppContext'
import Layout from './components/Layout'
import { Toasts } from './components/Notifications'
import Login from './pages/Login'
import Register from './pages/Register'
import ParentTracking from './pages/parent/ParentTracking'
import ParentAttendance from './pages/parent/ParentAttendance'
import ParentNotifications from './pages/parent/ParentNotifications'
import DriverTrip from './pages/driver/DriverTrip'
import DriverBus from './pages/driver/DriverBus'
import DriverStudents from './pages/driver/DriverStudents'
import AdminOverview from './pages/admin/AdminOverview'
import AdminParents from './pages/admin/AdminParents'
import AdminDrivers from './pages/admin/AdminDrivers'
import AdminBuses from './pages/admin/AdminBuses'
import AdminStudents from './pages/admin/AdminStudents'
import AdminActivity from './pages/admin/AdminActivity'

function Loading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-slate-500">
      <div className="animate-bounce text-4xl">🚌</div>
      <p className="text-sm">Loading SafeRide…</p>
    </div>
  )
}

function RequireRole({ role }) {
  const { currentUser, booting } = useApp()
  if (booting) return <Loading />
  if (!currentUser) return <Navigate to="/login" replace />
  if (currentUser.role !== role) return <Navigate to={`/${currentUser.role}`} replace />
  return <Layout />
}

function Home() {
  const { currentUser, booting } = useApp()
  if (booting) return <Loading />
  return <Navigate to={currentUser ? `/${currentUser.role}` : '/login'} replace />
}

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route path="/parent" element={<RequireRole role="parent" />}>
          <Route index element={<ParentTracking />} />
          <Route path="attendance" element={<ParentAttendance />} />
          <Route path="notifications" element={<ParentNotifications />} />
        </Route>

        <Route path="/driver" element={<RequireRole role="driver" />}>
          <Route index element={<DriverTrip />} />
          <Route path="bus" element={<DriverBus />} />
          <Route path="students" element={<DriverStudents />} />
        </Route>

        <Route path="/admin" element={<RequireRole role="admin" />}>
          <Route index element={<AdminOverview />} />
          <Route path="parents" element={<AdminParents />} />
          <Route path="drivers" element={<AdminDrivers />} />
          <Route path="buses" element={<AdminBuses />} />
          <Route path="students" element={<AdminStudents />} />
          <Route path="activity" element={<AdminActivity />} />
        </Route>

        <Route path="*" element={<Home />} />
      </Routes>
      <Toasts />
    </>
  )
}
