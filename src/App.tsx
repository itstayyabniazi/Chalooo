import { Route, Routes } from 'react-router'
import StyleCheck from './screens/StyleCheck'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<StyleCheck />} />
    </Routes>
  )
}
