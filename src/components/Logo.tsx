interface LogoProps {
  compact?: boolean;
  dark?: boolean;
}

export function Logo({ compact = false, dark = false }: LogoProps) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 overflow-hidden select-none">
      {/* Tamil-inspired ledger book + Rupee symbol */}
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#087F8C] to-[#0A5A63] shadow-sm ring-1 ring-white/20">
        <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none" aria-hidden="true">
          <rect x="6" y="4" width="24" height="28" rx="4" stroke="white" strokeWidth="2.2" />
          <line x1="11" y1="4" x2="11" y2="32" stroke="white" strokeWidth="1.6" strokeOpacity="0.65" />
          <path
            d="M15.5 12h9M15.5 16h9M17.5 12c2.5 0 4 1.3 4 3.5s-1.5 3.5-4 3.5h-2l6 7"
            stroke="#FDE68A"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className={`truncate text-base font-extrabold tracking-tight ${dark ? 'text-white' : 'text-[#10243A]'}`}>
            NAMMA KANAKKU
          </div>
          <div className={`truncate text-[10px] font-medium ${dark ? 'text-teal-200/90' : 'text-[#087F8C]'}`}>
            நம்ம குடும்பம் • நம்ம தொழில் • நம்ம கணக்கு
          </div>
        </div>
      )}
    </div>
  );
}
