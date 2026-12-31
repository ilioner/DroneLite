import { Routes, Route, HashRouter, Navigate } from 'react-router-dom';

// 页面组件
import HomePage from '@/pages/HomePage';
import MainLayout from '@/components/Layout/MainLayout';

// 功能模块页面
import StructurePage from '@/pages/StructurePage';
import CircuitPage from '@/pages/CircuitPage';
import AssemblyPage from '@/pages/AssemblyPage';
import FaultPage from '@/pages/FaultPage';
import FlightPage from '@/pages/FlightPage';
import ScenariosPage from '@/pages/ScenariosPage';
import CropProtectionPage from '@/pages/CropProtectionPage';
import SurveyingPage from '@/pages/SurveyingPage';
import DroneFootballPage from '@/pages/DroneFootballPage';
import ExamPage from '@/pages/ExamPage';

function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<MainLayout />}>
          <Route index element={<HomePage />} />
          <Route path="/structure" element={<StructurePage />} />
          <Route path="/components" element={<Navigate to="/structure" replace />} />
          <Route path="/circuit" element={<CircuitPage />} />
          <Route path="/assembly" element={<AssemblyPage />} />
          <Route path="/fault" element={<FaultPage />} />
          <Route path="/flight" element={<FlightPage />} />
          <Route path="/scenarios" element={<ScenariosPage />} />
          <Route path="/scenarios/crop-protection" element={<CropProtectionPage />} />
          <Route path="/scenarios/surveying" element={<SurveyingPage />} />
          <Route path="/scenarios/drone-football" element={<DroneFootballPage />} />
          <Route path="/exam" element={<ExamPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

export default App;
