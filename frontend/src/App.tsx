import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { VirtualOfficePage } from './pages/VirtualOfficePage';
import { AIChatPage } from './pages/AIChatPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { TaskBoardPage } from './pages/TaskBoardPage';
import { DevWorkspacePage } from './pages/DevWorkspacePage';
import { CodeReviewPage } from './pages/CodeReviewPage';
import { MultimodalPage } from './pages/MultimodalPage';
import { HRInterviewPage } from './pages/HRInterviewPage';
import { PerformanceReportPage } from './pages/PerformanceReportPage';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/office" element={<VirtualOfficePage />} />
                <Route path="/chat" element={<AIChatPage />} />
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="/tasks" element={<TaskBoardPage />} />
                <Route path="/workspace" element={<DevWorkspacePage />} />
                <Route path="/reviews" element={<CodeReviewPage />} />
                <Route path="/multimodal" element={<MultimodalPage />} />
                <Route path="/interview" element={<HRInterviewPage />} />
                <Route path="/reports" element={<PerformanceReportPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
