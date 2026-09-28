import { IconContext } from '@phosphor-icons/react'
import { MotionConfig } from 'framer-motion'
import { Route, Routes } from 'react-router'
import BuildingBlocks from './screens/BuildingBlocks'

export default function App() {
  return (
    // Phosphor Light everywhere; animations follow the phone's reduce-motion setting.
    <IconContext.Provider value={{ weight: 'light' }}>
      <MotionConfig reducedMotion="user">
        <Routes>
          <Route path="/" element={<BuildingBlocks />} />
        </Routes>
      </MotionConfig>
    </IconContext.Provider>
  )
}
