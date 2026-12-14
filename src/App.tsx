import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { ProtectedHostRoute } from './auth/ProtectedHostRoute';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { CalendarPortalPage } from './pages/public/CalendarPortalPage';
import { NotFoundPage } from './pages/public/NotFoundPage';

const HostLoginPage = lazy(() =>
  import('./pages/host/HostLoginPage').then((mod) => ({ default: mod.HostLoginPage })),
);
const HostDashboardPage = lazy(() =>
  import('./pages/host/HostDashboardPage').then((mod) => ({ default: mod.HostDashboardPage })),
);

const RouteFallback: React.FC = () => (
  <div className="min-h-screen bg-[#dff4f7] flex items-center justify-center p-6">
    <div className="px-4 py-2.5 rounded-xl bg-[#f7feff] border border-[#c5e8ee] text-sm font-medium text-[#0f3d46]">
      Loading portal...
    </div>
  </div>
);

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<CalendarPortalPage />} />
              <Route path="/host/login" element={<HostLoginPage />} />
              <Route
                path="/host"
                element={
                  <ProtectedHostRoute>
                    <HostDashboardPage />
                  </ProtectedHostRoute>
                }
              />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
