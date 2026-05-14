import { Routes, Route } from 'react-router-dom'
import { AnalysisProvider } from './contexts/AnalysisContext'
import NavBar from './components/NavBar'
import UploadPage from './pages/UploadPage'
import RunsPage from './pages/RunsPage'
import ReportsPage from './pages/ReportsPage'
import ReportPage from './pages/ReportPage'

export default function App() {
  return (
    <AnalysisProvider>
      <NavBar />
      <div className="pt-14">
        <Routes>
          <Route path="/" element={<UploadPage />} />
          <Route path="/runs" element={<RunsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/report/:id" element={<ReportPage />} />
        </Routes>
      </div>
    </AnalysisProvider>
  )
}
