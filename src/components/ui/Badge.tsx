import React from 'react';

export type BadgeTone = 'blue' | 'teal' | 'turquoise' | 'amber' | 'red' | 'neutral';

const toneClasses: Record<BadgeTone, string> = {
  blue: 'bg-[#e3f1fc] text-[#1d5e99] border-[#c4e0f9]',
  teal: 'bg-[#d8f1f5] text-[#0f3d46] border-[#b7e2ea]',
  turquoise: 'bg-[#d4f9f7] text-[#0a5b5e] border-[#9eeae6]',
  amber: 'bg-[#fef3c7] text-[#92400e] border-[#fde68a]',
  red: 'bg-[#fee2e2] text-[#991b1b] border-[#fecaca]',
  neutral: 'bg-[#eef7f9] text-[#4b747d] border-[#d3e8ed]',
};

export interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ tone = 'teal', children, className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${toneClasses[tone]} ${className}`}
  >
    {children}
  </span>
);
