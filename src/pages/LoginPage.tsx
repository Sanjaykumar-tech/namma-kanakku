import React, { useState } from 'react';
import { Languages, ShieldCheck, Truck, Users, ArrowRight, PlayCircle, HardDrive } from 'lucide-react';
import { Logo } from '../components/Logo';
import { useApp } from '../context/AppContext';

export function LoginPage() {
  const {
    lang,
    setLang,
    t,
    session,
    isSupabaseReady,
    enterDemoMode,
    startLocalWorkspace,
    signInWithSupabase,
    signUpWithSupabase,
    sendPasswordReset,
    createCloudFamily,
    joinCloudFamily,
    signOut,
  } = useApp();
  const [tab, setTab] = useState<'login' | 'signup' | 'forgot' | 'local'>('login');
  const [setupMode, setSetupMode] = useState<'create' | 'join'>('create');
  const [inviteCode, setInviteCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState(session.userName !== 'User' ? session.userName : '');
  const [familyName, setFamilyName] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('TN ');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSupabaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    if (tab === 'forgot') {
      const res = await sendPasswordReset(email);
      setLoading(false);
      if (res.error) setError(res.error);
      else setInfo('Password reset link sent to your email.');
      return;
    }
    const res =
      tab === 'login'
        ? await signInWithSupabase(email, password)
        : await signUpWithSupabase(email, password, fullName);
    setLoading(false);
    if (res.error) setError(res.error);
  };

  const handleCloudFamilySetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res =
      setupMode === 'create'
        ? await createCloudFamily(familyName.trim(), vehicleNumber.trim() || 'TN 00 AA 0000', 'Own Lorry', fullName.trim() || session.userName)
        : await joinCloudFamily(inviteCode.trim(), fullName.trim() || session.userName);
    setLoading(false);
    if (res.error) setError(res.error);
  };

  const handleLocalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyName.trim() || !fullName.trim()) {
      setError(lang === 'ta' ? 'குடும்பப் பெயர் மற்றும் உரிமையாளர் பெயரை உள்ளிடவும்' : 'Please enter family name and owner name.');
      return;
    }
    startLocalWorkspace(familyName.trim(), vehicleNumber.trim() || 'TN 00 AA 0000', fullName.trim());
  };

  return (
    <div className="min-h-screen bg-[#10243A] flex flex-col">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-5 py-4 lg:px-10">
        <Logo dark />
        <button
          type="button"
          onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
          className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/20"
        >
          <Languages className="h-4 w-4 text-teal-300" />
          {lang === 'en' ? 'தமிழ்' : 'English'}
        </button>
      </div>

      {/* Main Grid */}
      <div className="flex flex-1 items-center justify-center px-4 py-8 lg:px-10">
        <div className="grid w-full max-w-5xl grid-cols-1 gap-8 lg:grid-cols-2 lg:items-center">
          {/* Left Hero */}
          <div className="text-white space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full bg-teal-500/20 px-3 py-1 text-xs font-semibold text-teal-200 border border-teal-400/30">
              <Truck className="h-3.5 w-3.5" />
              {lang === 'ta' ? 'குடும்பம் & லாரி கணக்கு மேலாண்மை' : 'Family & Own-Lorry Accounting'}
            </span>
            <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">
              {lang === 'ta'
                ? 'உங்கள் லாரி தொழிலும் குடும்ப கணக்கும் ஒரே இடத்தில்.'
                : 'Separate Lorry Business & Family Ledgers. One Trusted Dashboard.'}
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              {lang === 'ta'
                ? 'பயண வாடகை, டீசல் மைலேஜ், வாடிக்கையாளர் நிலுவை, வீட்டுச் செலவுகள், கடன் EMI மற்றும் குரல் வழி பதிவு — தமிழ் மற்றும் ஆங்கிலத்தில்.'
                : 'Track trip freight & profit, diesel mileage, customer pending dues, household budgets, loan EMIs (principal/interest split), and Tamil/English voice entries.'}
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-slate-200">
              <div className="flex items-center gap-2 rounded-xl bg-white/5 p-3">
                <ShieldCheck className="h-4 w-4 text-teal-300 shrink-0" />
                <span>{lang === 'ta' ? 'RLS பாதுகாப்பு & Audit Log' : 'Row-Level Security & Audit Trail'}</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-white/5 p-3">
                <Users className="h-4 w-4 text-teal-300 shrink-0" />
                <span>{lang === 'ta' ? 'குடும்ப உறுப்பினர் அனுமதிகள்' : 'Family Roles & Permissions'}</span>
              </div>
            </div>
          </div>

          {/* Right Card */}
          <div className="rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            {session.needsFamilySetup ? (
              <div className="space-y-4">
                <h2 className="text-lg font-extrabold text-[#10243A]">
                  {lang === 'ta' ? 'குடும்ப கணக்கை அமைக்கவும்' : 'Set Up Your Family Workspace'}
                </h2>
                {session.cloudError && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                    <strong>Database setup needed:</strong> {session.cloudError}
                    <br />
                    Run migrations <code>001</code>, <code>002</code>, <code>003</code> and <code>seed_categories.sql</code> in Supabase SQL Editor, then refresh.
                  </div>
                )}
                {error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</div>
                )}
                <div className="flex gap-1.5 rounded-2xl bg-[#F3F6FA] p-1">
                  <button type="button" onClick={() => setSetupMode('create')} className={`flex-1 rounded-xl py-2 text-xs font-bold ${setupMode === 'create' ? 'bg-white text-[#10243A] shadow-xs' : 'text-slate-500'}`}>
                    Create Family
                  </button>
                  <button type="button" onClick={() => setSetupMode('join')} className={`flex-1 rounded-xl py-2 text-xs font-bold ${setupMode === 'join' ? 'bg-white text-[#10243A] shadow-xs' : 'text-slate-500'}`}>
                    Join with Code
                  </button>
                </div>
                <form onSubmit={handleCloudFamilySetup} className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Your Name</label>
                    <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" placeholder="e.g. Murugan" />
                  </div>
                  {setupMode === 'create' ? (
                    <>
                      <div>
                        <label className="text-xs font-semibold text-slate-600">Family Name</label>
                        <input type="text" required value={familyName} onChange={(e) => setFamilyName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" placeholder="e.g. Murugan Family" />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-600">Lorry Number</label>
                        <input type="text" value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm uppercase" placeholder="TN 38 BQ 4578" />
                      </div>
                    </>
                  ) : (
                    <div>
                      <label className="text-xs font-semibold text-slate-600">Family Invite Code</label>
                      <input type="text" required value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm uppercase" placeholder="NK-XXXXXX" />
                    </div>
                  )}
                  <button type="submit" disabled={loading} className="w-full rounded-xl bg-[#087F8C] py-3 text-sm font-bold text-white hover:bg-[#06636D] disabled:opacity-50">
                    {loading ? '...' : setupMode === 'create' ? 'Create Cloud Family' : 'Join Family'}
                  </button>
                </form>
                <div className="flex items-center justify-between pt-2 text-xs">
                  <button type="button" onClick={enterDemoMode} className="font-bold text-[#087F8C] hover:underline">
                    Explore Demo Mode
                  </button>
                  <button type="button" onClick={signOut} className="font-semibold text-slate-500 hover:underline">
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
            <>
            <div className="mb-5 flex gap-1.5 rounded-2xl bg-[#F3F6FA] p-1">
              <button
                type="button"
                onClick={() => { setTab('login'); setError(''); setInfo(''); }}
                className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                  tab === 'login' ? 'bg-white text-[#10243A] shadow-xs' : 'text-slate-500'
                }`}
              >
                {lang === 'ta' ? 'உள்நுழை' : 'Cloud Login'}
              </button>
              <button
                type="button"
                onClick={() => { setTab('signup'); setError(''); setInfo(''); }}
                className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                  tab === 'signup' ? 'bg-white text-[#10243A] shadow-xs' : 'text-slate-500'
                }`}
              >
                {lang === 'ta' ? 'புதிய கணக்கு' : 'Sign Up'}
              </button>
              <button
                type="button"
                onClick={() => { setTab('local'); setError(''); setInfo(''); }}
                className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                  tab === 'local' ? 'bg-white text-[#10243A] shadow-xs' : 'text-slate-500'
                }`}
              >
                {lang === 'ta' ? 'உள்ளூர்' : 'Local Start'}
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}
            {info && (
              <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                {info}
              </div>
            )}

            {(tab === 'login' || tab === 'signup' || tab === 'forgot') && (
              <form onSubmit={handleSupabaseSubmit} className="space-y-3.5">
                {!isSupabaseReady && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    {lang === 'ta'
                      ? 'Supabase விவரங்கள் (.env) இன்னும் அமைக்கப்படவில்லை. உடனே பயன்படுத்த கீழே உள்ள டெமோ முறை அல்லது உள்ளூர் தொடக்கத்தைத் தேர்ந்தெடுக்கவும்.'
                      : 'Supabase credentials (.env) are not configured yet. Use Demo Mode or Local Start below to begin immediately.'}
                  </div>
                )}
                {tab === 'signup' && (
                  <div>
                    <label className="text-xs font-semibold text-slate-600">{lang === 'ta' ? 'முழுப் பெயர்' : 'Full Name'}</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#087F8C] focus:outline-none"
                      placeholder="e.g. Murugan"
                    />
                  </div>
                )}
                <div>
                  <label className="text-xs font-semibold text-slate-600">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#087F8C] focus:outline-none"
                    placeholder="family@example.com"
                  />
                </div>
                {tab !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-600">Password</label>
                      {tab === 'login' && (
                        <button type="button" onClick={() => setTab('forgot')} className="text-[11px] font-semibold text-[#087F8C] hover:underline">
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#087F8C] focus:outline-none"
                      placeholder="••••••••"
                    />
                  </div>
                )}
                <button
                  type="submit"
                  disabled={loading || !isSupabaseReady}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#10243A] py-3 text-sm font-bold text-white transition hover:bg-[#1A3654] disabled:opacity-50"
                >
                  {loading
                    ? '...'
                    : tab === 'forgot'
                      ? 'Send Reset Link'
                      : tab === 'login'
                        ? lang === 'ta' ? 'உள்நுழைக' : 'Sign In'
                        : lang === 'ta' ? 'கணக்கு தொடங்கு' : 'Create Account'}
                  <ArrowRight className="h-4 w-4" />
                </button>
                {tab === 'forgot' && (
                  <button type="button" onClick={() => setTab('login')} className="w-full text-center text-xs font-semibold text-slate-500 hover:underline">
                    ← Back to login
                  </button>
                )}
              </form>
            )}

            {tab === 'local' && (
              <form onSubmit={handleLocalSubmit} className="space-y-3.5">
                <p className="text-xs text-slate-500">
                  {lang === 'ta'
                    ? 'தங்கள் குடும்பத்தின் புதிய காலி கணக்கை இந்த உலாவியில் தொடங்கவும்.'
                    : 'Start a fresh empty ledger for your family right in this browser (no fake data).'}
                </p>
                <div>
                  <label className="text-xs font-semibold text-slate-600">{lang === 'ta' ? 'குடும்பப் பெயர்' : 'Family Name'}</label>
                  <input
                    type="text"
                    required
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    placeholder="e.g. Kumar Family"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">{lang === 'ta' ? 'உரிமையாளர் (அப்பா) பெயர்' : 'Owner (Father) Name'}</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    placeholder="e.g. Selvam"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">{lang === 'ta' ? 'லாரி எண்' : 'Lorry Number'}</label>
                  <input
                    type="text"
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm uppercase"
                    placeholder="TN 38 AB 1234"
                  />
                </div>
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#087F8C] py-3 text-sm font-bold text-white transition hover:bg-[#06636D]"
                >
                  <HardDrive className="h-4 w-4" />
                  {lang === 'ta' ? 'என் கணக்கைத் தொடங்கு' : 'Start Fresh Family Ledger'}
                </button>
              </form>
            )}

            <div className="my-5 flex items-center gap-3 text-[11px] font-medium text-slate-400">
              <div className="h-px flex-1 bg-slate-200" />
              <span>OR</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <button
              type="button"
              onClick={enterDemoMode}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#087F8C] bg-[#E6F4F5] py-3 text-sm font-bold text-[#087F8C] transition hover:bg-[#087F8C] hover:text-white"
            >
              <PlayCircle className="h-4.5 w-4.5" />
              {lang === 'ta' ? 'டெமோ முறையில் பார்க்கவும் (மாதிரி தரவு)' : 'Explore Demo Mode (Sample Data)'}
            </button>

            <p className="mt-4 text-center text-[11px] text-slate-400">
              {t('tagline')}
            </p>
            </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
