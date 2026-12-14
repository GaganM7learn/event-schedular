import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useHostAuth } from './AuthContext';

export const ProtectedHostRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticatedHost, isLoading } = useHostAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#dff4f7] flex items-center justify-center p-6">
        <div className="px-5 py-3 rounded-2xl bg-[#f7feff] border border-[#c5e8ee] text-sm font-medium text-[#0f3d46] shadow-xs">
          Verifying host session...
        </div>
      </div>
    );
  }

  if (!isAuthenticatedHost) {
    return <Navigate to="/host/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
};
