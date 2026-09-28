import { IconContext } from '@phosphor-icons/react'
import { MotionConfig } from 'framer-motion'
import { Route, Routes } from 'react-router'
import { StoreProvider } from './data/store'
import BuildingBlocks from './screens/BuildingBlocks'
import Home from './screens/Home'
import NotFound from './screens/NotFound'
import Activity from './screens/activity/Activity'
import EntryDetails from './screens/entry/EntryDetails'
import PoolDetails from './screens/pool/PoolDetails'
import SettleUp from './screens/settle/SettleUp'
import TripDashboard from './screens/TripDashboard'

export default function App() {
  return (
    // Phosphor Light everywhere; animations follow the phone's reduce-motion setting.
    <IconContext.Provider value={{ weight: 'light' }}>
      <MotionConfig reducedMotion="user">
        <StoreProvider>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/trip/:tripId" element={<TripDashboard />} />
            <Route path="/trip/:tripId/settle" element={<SettleUp />} />
            <Route path="/trip/:tripId/pool" element={<PoolDetails />} />
            <Route path="/trip/:tripId/activity" element={<Activity />} />
            <Route path="/trip/:tripId/entry/:entryId" element={<EntryDetails />} />
            <Route path="/blocks" element={<BuildingBlocks />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </StoreProvider>
      </MotionConfig>
    </IconContext.Provider>
  )
}
