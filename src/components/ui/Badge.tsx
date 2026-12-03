'use client';

import React from 'react';
import { Jenjang } from '@/lib/types';

export type BadgeVariant =
  | 'default'
  | 'info'
  | 'success'
  | 'warning'
  | 'danger'
  | 'purple';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  className = '',
}) => {
  const styles: Record<BadgeVariant, string> = {
    default: 'bg-slate-100 text-slate-700',
    info: 'bg-blue-100 text-blue-700',
    success: 'bg-emerald-100 text-emerald-700',
    warning: 'bg-amber-100 text-amber-800',
    danger: 'bg-rose-100 text-rose-700',
    purple: 'bg-purple-100 text-purple-700',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${styles[variant]} ${className}`.trim()}
    >
      {children}
    </span>
  );
};

export interface JenjangBadgeProps {
  jenjang?: Jenjang | string | null;
  className?: string;
}

export const JenjangBadge: React.FC<JenjangBadgeProps> = ({
  jenjang,
  className = '',
}) => {
  const value = (jenjang ?? 'TK').toString();
  const upper = value.toUpperCase();

  if (upper === 'TK') {
    return (
      <Badge variant="info" className={className}>
        TK
      </Badge>
    );
  }
  if (upper === 'KB' || upper === 'PAUD') {
    return (
      <Badge variant="purple" className={className}>
        {upper}
      </Badge>
    );
  }
  if (upper === 'TPA') {
    return (
      <Badge variant="success" className={className}>
        TPA
      </Badge>
    );
  }

  return (
    <Badge variant="warning" className={className}>
      {value}
    </Badge>
  );
};