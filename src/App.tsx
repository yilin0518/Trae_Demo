import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { Toaster } from 'sonner'
import Layout from './components/Layout'
import Home from './pages/Home'
import VehicleSetup from './pages/VehicleSetup'
import BatteryCalculator from './pages/BatteryCalculator'
import MapPlanning from './pages/MapPlanning'
import SimulationResult from './pages/SimulationResult'

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <Layout>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/vehicle-setup" element={<VehicleSetup />} />
            <Route path="/battery-calculator" element={<BatteryCalculator />} />
            <Route path="/map-planning" element={<MapPlanning />} />
            <Route path="/simulation-result" element={<SimulationResult />} />
          </Routes>
        </Layout>
        <Toaster position="top-right" />
      </div>
    </Router>
  )
}

export default App
