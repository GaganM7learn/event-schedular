import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, LogOut } from 'lucide-react';
import { useHostAuth } from '../../auth/AuthContext';
import { Button } from '../ui/Button';

export interface HostLayoutProps {
  children: React.ReactNode;
}

export const HostLayout: React.FC<HostLayoutProps> = ({ children }) => {
  const { profile, logout } = useHostAuth();

  return (
    <div className="min-h-screen bg-[#dff4f7] text-[#0f3d46]">
      <header className="bg-[#f7feff] border-b border-[#c5e8ee] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0d4b56] text-white flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-bold text-[#0f3d46] truncate">
                Host Administration Portal
              </p>
              {profile && (
                <p className="text-xs text-[#4b747d] truncate">
                  Signed in as {profile.email} ({profile.role})
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/"
              className="inline-flex items-center justify-center h-9 px-3 rounded-xl bg-[#eefafd] hover:bg-[#daf3f8] border border-[#bfe3ea] text-xs sm:text-sm font-medium text-[#0f3d46] transition-colors"
            >
              Public Calendar
            </Link>
            <Button variant="secondary" size="sm" onClick={() => void logout()}>
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">{children}</main>
    </div>
  );
};
