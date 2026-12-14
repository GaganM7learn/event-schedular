import React from 'react';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  className = '',
}) => (
  <div
    className={`flex flex-col items-center justify-center text-center px-6 py-8 rounded-2xl bg-[#f7feff] border border-[#c5e8ee] ${className}`}
  >
    {icon && (
      <div className="mb-3 flex items-center justify-center w-11 h-11 rounded-full bg-[#dff4f7] text-[#2d82c9]">
        {icon}
      </div>
    )}
    <h3 className="text-sm sm:text-base font-semibold text-[#0f3d46]">{title}</h3>
    <p className="mt-1 max-w-md text-xs sm:text-sm text-[#4b747d] leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
