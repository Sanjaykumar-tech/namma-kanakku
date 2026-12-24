import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Truck,
  Route,
  ArrowLeftRight,
  Users,
  Fuel,
  Home,
  Landmark,
  FileBarChart2,
  Settings,
  Menu,
  X,
  Mic,
  Languages,
  LogOut,
  Info,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { Logo } from './Logo';
import { VoiceEntryModal } from './VoiceEntryModal';
import { useApp } from '../context/AppContext';

export function Layout() {
  const { lang, setLang, t, session, data, signOut, toast } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const navItems = [
    { to: '/', label: t('navDashboard'), icon: LayoutDashboard, end: true },
    { to: '/business', label: t('navBusiness'), icon: Truck },
    { to: '/trips', label: t('navTrips'), icon: Route },
    { to: '/transactions', label: t('navTransactions'), icon: ArrowLeftRight },
    { to: '/customers', label: t('navCustomers'), icon: Users },
    { to: '/diesel-maintenance', label: t('navDiesel'), icon: Fuel },
    { to: '/family', label: t('navFamily'), icon: Home },
    { to: '/loans', label: t('navLoans'), icon: Landmark },
    { to: '/reports', label: t('navReports'), icon: FileBarChart2 },
    { to: '/settings', label: t('navSettings'), icon: Settings },
  ];

  const bannerConfig =
    session.mode === 'supabase'
      ? { cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: CheckCircle2, text: t('cloudLiveBanner') }
      : session.mode === 'demo'
        ? { cls: 'bg-amber-50 text-amber-900 border-amber-200', icon: AlertTriangle, text: t('demoBanner') }
        : { cls: 'bg-sky-50 text-sky-900 border-sky-200', icon: Info, text: t('localModeBanner') };

  const BannerIcon = bannerConfig.icon;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F3F6FA] flex">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#10243A]/50 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col overflow-hidden bg-[#10243A] text-white transition-transform duration-200 lg:static lg:translate-x-0 lg:visible lg:pointer-events-auto no-print ${
          sidebarOpen
            ? 'translate-x-0 visible pointer-events-auto'
            : '-translate-x-full invisible pointer-events-none'
        }`}
        aria-hidden={!sidebarOpen ? undefined : false}
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-4">
          <div className="min-w-0 flex-1 overflow-hidden">
            <Logo dark />
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="shrink-0 rounded-lg p-1.5 text-slate-300 hover:bg-white/10 lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 py-3 border-b border-white/10">
          <div className="rounded-xl bg-white/5 px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-300">
              {data.family.vehicleNumber}
            </div>
            <div className="truncate text-sm font-semibold text-white">{data.family.name}</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#087F8C] text-white shadow-sm'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="mb-2 flex items-center gap-2.5 px-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#087F8C] text-xs font-bold">
              {session.userName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold">{session.userName}</div>
              <div className="text-[10px] capitalize text-slate-400">{session.role}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-red-500/20 hover:text-red-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t('signOut')}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-4 backdrop-blur no-print lg:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#10243A] hover:bg-slate-50 active:scale-95 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 lg:hidden">
              <span className="block truncate text-sm font-extrabold text-[#10243A]">{t('brand')}</span>
            </div>
            <div className="hidden lg:block">
              <span className="text-xs font-medium text-slate-500">{t('tagline')}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Voice Entry trigger */}
            <button
              type="button"
              onClick={() => setVoiceOpen(true)}
              className="flex items-center gap-1.5 rounded-xl bg-[#087F8C] px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#06636D]"
            >
              <Mic className="h-4 w-4" />
              <span className="hidden sm:inline">{t('voiceEntry')}</span>
            </button>

            {/* Language Toggle */}
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#10243A] transition hover:bg-slate-100"
              title="Switch Language / மொழி மாற்றுக"
            >
              <Languages className="h-4 w-4 text-[#087F8C]" />
              <span>{lang === 'en' ? 'தமிழ்' : 'English'}</span>
            </button>
          </div>
        </header>

        {/* Mode Banner */}
        <div className={`flex items-center gap-2 border-b px-4 py-2 text-xs font-medium no-print lg:px-6 ${bannerConfig.cls}`}>
          <BannerIcon className="h-4 w-4 shrink-0" />
          <span className="truncate">{bannerConfig.text}</span>
        </div>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-6 pb-20 lg:pb-6">
          <Outlet />
        </main>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[60] max-w-sm rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg no-print ${
            toast.type === 'error'
              ? 'bg-[#C93B3B]'
              : toast.type === 'info'
                ? 'bg-[#10243A]'
                : 'bg-[#0F8A5F]'
          }`}
        >
          {toast.message}
        </div>
      )}

      <VoiceEntryModal open={voiceOpen} onClose={() => setVoiceOpen(false)} />
    </div>
  );
}
