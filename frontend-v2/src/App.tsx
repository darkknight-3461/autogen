import React from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import DesktopGuard from './components/DesktopGuard'
import LandingPage from './pages/LandingPage'
import AgentBuilderPage from './pages/AgentBuilderPage'

export default function App() {
  return (
    <BrowserRouter>
      <DesktopGuard>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/agents" element={<AgentBuilderPage />} />
        </Routes>
      </DesktopGuard>
    </BrowserRouter>
  )
}
