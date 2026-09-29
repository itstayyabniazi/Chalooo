import { IconContext } from '@phosphor-icons/react'
import { MotionConfig } from 'framer-motion'
import { Route, Routes } from 'react-router'
import { AuthGate } from './auth/AuthGate'
import { AuthProvider } from './auth/AuthProvider'
import { Notice } from './components/Notice'
import { StoreProvider } from './data/store'
import Home from './screens/Home'
import NotFound from './screens/NotFound'
import Activity from './screens/activity/Activity'
import EntryDetails from './screens/entry/EntryDetails'
import PoolDetails from './screens/pool/PoolDetails'
import PaymentDetails from './screens/profile/PaymentDetails'
import Privacy from './screens/profile/Privacy'
import Profile from './screens/profile/Profile'
import SettleUp from './screens/settle/SettleUp'
import JoinTrip from './screens/invite/JoinTrip'
import CreateTrip from './screens/trip/CreateTrip'
import TripDashboard from './screens/TripDashboard'

export default function App() {
  return (
    // Phosphor Light everywhere; animations follow the phone's reduce-motion setting.
    <IconContext.Provider value={{ weight: 'light' }}>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <AuthGate>
            <StoreProvider>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/new" element={<CreateTrip />} />
                <Route path="/join/:code" element={<JoinTrip />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/profile/payments" element={<PaymentDetails />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/trip/:tripId" element={<TripDashboard />} />
                <Route path="/trip/:tripId/settle" element={<SettleUp />} />
                <Route path="/trip/:tripId/pool" element={<PoolDetails />} />
                <Route path="/trip/:tripId/activity" element={<Activity />} />
                <Route path="/trip/:tripId/entry/:entryId" element={<EntryDetails />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
              <Notice />
            </StoreProvider>
          </AuthGate>
        </AuthProvider>
      </MotionConfig>
    </IconContext.Provider>
  )
}
