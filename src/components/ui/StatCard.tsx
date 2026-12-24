import React from 'react';
import { formatINR } from '../../lib/format';

interface StatCardProps {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone?: 'navy' | 'teal' | 'income' | 'expense' | 'amber';
  subtext?: string;
}

const TONE_CLASSES = {
  navy: { bg: 'bg-slate-100', text: 'text-[#10243A]', val: 'text-[#10243A]' },
  teal: { bg: 'bg-[#E6F4F5]', text: 'text-[#087F8C]', val: 'text-[#087F8C]' },
  income: { bg: 'bg-[#E8F7F0]', text: 'text-[#0F8A5F]', val: 'text-[#0F8A5F]' },
  expense: { bg: 'bg-[#FCEEEE]', text: 'text-[#C93B3B]', val: 'text-[#C93B3B]' },
  amber: { bg: 'bg-amber-50', text: 'text-amber-700', val: 'text-amber-700' },
};

export function StatCard({ label, value, icon, tone = 'navy', subtext }: StatCardProps) {
  const c = TONE_CLASSES[tone];
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 leading-snug">{label}</span>
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${c.bg} ${c.text}`}>
          {icon}
        </div>
      </div>
      <div className={`mt-2.5 text-xl font-extrabold tabular-nums tracking-tight sm:text-2xl ${c.val}`}>
        {formatINR(value)}
      </div>
      {subtext && <p className="mt-1 text-[11px] text-slate-400">{subtext}</p>}
    </div>
  );
}
