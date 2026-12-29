/// <reference types="vite/client" />
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { PulmaProvider, usePulma } from './context/PulmaContext';
import { AppShell } from './components/layout/AppShell';
import { WelcomePage } from './pages/WelcomePage';
import { CreateWorkspacePage } from './pages/CreateWorkspacePage';
import { ExplorePage } from './pages/ExplorePage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { HistoryPage } from './pages/HistoryPage';
import { SettingsPage } from './pages/SettingsPage';
import { DevBenchmarkPage } from './pages/DevBenchmarkPage';

function RootRoute() {
  const { welcomeSeen } = usePulma();
  if (!welcomeSeen) {
    return <WelcomePage />;
  }
  return (
    <AppShell>
      <CreateWorkspacePage />
    </AppShell>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <PulmaProvider>
        <BrowserRouter>
          <Routes>
          <Route path="/boas-vindas" element={<WelcomePage />} />
          <Route path="/" element={<RootRoute />} />
          <Route
            path="/criar"
            element={
              <AppShell>
                <CreateWorkspacePage />
              </AppShell>
            }
          />
          <Route
            path="/explorar"
            element={
              <AppShell>
                <ExplorePage />
              </AppShell>
            }
          />
          <Route
            path="/projectos"
            element={
              <AppShell>
                <ProjectsPage />
              </AppShell>
            }
          />
          <Route
            path="/projecto/:id"
            element={
              <AppShell>
                <ProjectDetailPage />
              </AppShell>
            }
          />
          <Route
            path="/projecto/:id/resultados"
            element={
              <AppShell>
                <ProjectDetailPage />
              </AppShell>
            }
          />
          <Route
            path="/historico"
            element={
              <AppShell>
                <HistoryPage />
              </AppShell>
            }
          />
          <Route
            path="/definicoes"
            element={
              <AppShell>
                <SettingsPage />
              </AppShell>
            }
          />
          <Route path="/perfil" element={<Navigate to="/definicoes" replace />} />
          {import.meta.env.DEV && (
            <Route
              path="/dev/benchmark"
              element={
                <AppShell>
                  <DevBenchmarkPage />
                </AppShell>
              }
            />
          )}
          <Route path="*" element={<Navigate to="/criar" replace />} />
          </Routes>
        </BrowserRouter>
      </PulmaProvider>
    </MotionConfig>
  );
}

export default App;
