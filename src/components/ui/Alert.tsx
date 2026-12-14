import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';

export type AlertVariant = 'info' | 'success' | 'warning' | 'error';

const alertStyles: Record<
  AlertVariant,
  { container: string; icon: React.ComponentType<{ className?: string }> }
> = {
  info: {
    container: 'bg-[#e7f6fa] border-[#b6e1ec] text-[#0f3d46]',
    icon: Info,
  },
  success: {
    container: 'bg-[#e3f9f2] border-[#a5e8cf] text-[#0c513b]',
    icon: CheckCircle2,
  },
  warning: {
    container: 'bg-[#fef7e0] border-[#f6dc8d] text-[#7a4f01]',
    icon: AlertTriangle,
  },
  error: {
    container: 'bg-[#fdecec] border-[#f4b9b9] text-[#8d1f1f]',
    icon: AlertCircle,
  },
};

export interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export const Alert: React.FC<AlertProps> = ({
  variant = 'info',
  title,
  children,
  className = '',
}) => {
  const { container, icon: Icon } = alertStyles[variant];

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 px-3.5 py-3 rounded-xl border text-sm ${container} ${className}`}
    >
      <Icon className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div className="text-xs sm:text-sm leading-relaxed">{children}</div>
      </div>
    </div>
  );
};
