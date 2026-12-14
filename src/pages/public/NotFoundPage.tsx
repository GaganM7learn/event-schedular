import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';

export const NotFoundPage: React.FC = () => (
  <div className="min-h-screen bg-[#dff4f7] text-[#0f3d46] flex items-center justify-center p-6">
    <div className="max-w-md w-full text-center bg-[#f7feff] border border-[#c5e8ee] rounded-2xl p-8">
      <h1 className="text-2xl font-bold text-[#0f3d46]">Page Not Found</h1>
      <p className="mt-2 text-sm text-[#4b747d]">
        The page you requested does not exist on this portal.
      </p>
      <div className="mt-5">
        <Link to="/">
          <Button variant="turquoise">Return to Event Calendar</Button>
        </Link>
      </div>
    </div>
  </div>
);
