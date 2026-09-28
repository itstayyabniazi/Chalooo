import { IconContext } from '@phosphor-icons/react'
import { MotionConfig } from 'framer-motion'
import { Route, Routes } from 'react-router'
import { StoreProvider } from './data/store'
import BuildingBlocks from './screens/BuildingBlocks'
import Home from './screens/Home'
import NotFound from './screens/NotFound'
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
            <Route path="/blocks" element={<BuildingBlocks />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </StoreProvider>
      </MotionConfig>
    </IconContext.Provider>
  )
}
