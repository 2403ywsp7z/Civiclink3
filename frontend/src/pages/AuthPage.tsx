import React, { useState, useEffect } from 'react';
import { AntigravityBackground } from '../components/3d/AntigravityBackground';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { api } from '../services/api';
import { Ward } from '../types';
import {
  Layers, Lock, Mail, User as UserIcon, Phone,
  ArrowRight, ShieldCheck, Sparkles, RefreshCw, KeyRound
} from 'lucide-react';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
  setCurrentTab: (tab: string) => void;
}

const DEMO_PERSONAS = [
  { role: 'CITIZEN', name: 'Citizen Aarav', email: 'citizen.aarav@gmail.com', desc: 'Report & Track Own Grievances' },
  { role: 'NAGAR_SEVAK', name: 'Nagar Sevak Priya', email: 'nagarsevak.ward12@civiclink.gov.in', desc: 'Ward 12 Administration' },
  { role: 'OFFICER', name: 'Sanitation Officer Vikram', email: 'officer.sanitation@civiclink.gov.in', desc: 'Zonal Department Queue' },
  { role: 'ENGINEER', name: 'Roads Engineer Ananya', email: 'engineer.roads@civiclink.gov.in', desc: 'Technical & Site Sign-off' },
  { role: 'CONTRACTOR', name: 'Contractor Ramesh (Apex)', email: 'contractor.apex@civiclink.gov.in', desc: 'Contract Progress & Evidence' },
  { role: 'ADMIN', name: 'Administrator Rajesh', email: 'admin@civiclink.gov.in', desc: 'Global Control & RBAC Matrix' },
];

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode = 'login',
  setCurrentTab,
}) => {
  const { login, register, isAuthenticated, user } = useAuth();
  const { showToast } = useNotifications();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [selectedWardId, setSelectedWardId] = useState('');
  const [wards, setWards] = useState<Ward[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    api.getWards().then((w) => {
      setWards(w);
      if (w.length > 0) setSelectedWardId(w[0].id);
    });
  }, []);

  const handleFillDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('CivicLink@2026');
    setMode('login');
    showToast('info', 'Demo Credentials Filled', `Email: ${demoEmail} | Password: CivicLink@2026`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (mode === 'login') {
        await login(email.trim(), password);
        showToast('success', 'Welcome Back', 'Authentication successful.');
        setCurrentTab('citizen-dashboard');
      } else {
        if (password !== confirmPassword) {
          showToast('error', 'Mismatch', 'Passwords do not match.');
          setIsLoading(false);
          return;
        }
        await register({
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          password,
          confirm_password: confirmPassword,
          ward_id: selectedWardId || undefined,
        });
        showToast('success', 'Registration Complete', 'Citizen account created.');
        setCurrentTab('citizen-dashboard');
      }
    } catch (err: any) {
      showToast('error', 'Auth Failed', err.message || 'Authentication error.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-[92vh] flex items-center justify-center p-4 sm:p-6 lg:p-8">
      <AntigravityBackground density={60} />

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        
        {/* Left Side: Auth Card Form */}
        <div className="md:col-span-7 bg-slate-900/90 rounded-3xl border border-cyan-500/30 shadow-2xl p-6 sm:p-8 backdrop-blur-2xl">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 p-0.5 shadow-glow-cyan">
                <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                  <Layers className="w-4 h-4 text-cyan-400" />
                </div>
              </div>
              <div>
                <h2 className="text-lg font-black text-white leading-tight">
                  {mode === 'login' ? 'Sign In to CivicLink' : 'Citizen Registration'}
                </h2>
                <p className="text-[11px] text-slate-400">
                  {mode === 'login' ? 'Enter credentials or select a demo persona below' : 'Create citizen portal profile for grievance redressal'}
                </p>
              </div>
            </div>

            {/* Toggle Mode */}
            <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  mode === 'login' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  mode === 'register' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                Register
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Full Legal Name *
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. Aarav Mehta"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Mobile Phone Number (Optional)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      placeholder="+91 98200 XXXXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Residential Municipal Ward *
                  </label>
                  <select
                    value={selectedWardId}
                    onChange={(e) => setSelectedWardId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
                  >
                    {wards.map((w) => (
                      <option key={w.id} value={w.id}>
                        Ward #{w.ward_number}: {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
                Official Email Address *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  placeholder="e.g. citizen.aarav@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
                Password *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
                  Confirm Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    placeholder="••••••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 rounded-xl font-extrabold text-sm text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 shadow-glow-cyan flex items-center justify-center gap-2 transition-all disabled:opacity-50 mt-2"
            >
              {isLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : mode === 'login' ? (
                <>
                  Authenticate & Enter Dashboard
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  Complete Registration (CITIZEN)
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right Side: Demo Persona Matrix Quick Fill */}
        <div className="md:col-span-5 space-y-3">
          <div className="p-5 rounded-3xl bg-slate-900/80 border border-cyan-500/20 backdrop-blur-xl shadow-xl">
            <div className="flex items-center gap-2 text-cyan-400 font-bold text-xs uppercase tracking-wider mb-1">
              <Sparkles className="w-4 h-4" /> 1-Click Demo Credentials
            </div>
            <p className="text-[11px] text-slate-400 mb-3">
              Click any role to populate credentials and test their scoped dashboard view:
            </p>

            <div className="space-y-2">
              {DEMO_PERSONAS.map((p) => (
                <button
                  key={p.email}
                  type="button"
                  onClick={() => handleFillDemo(p.email)}
                  className="w-full p-2.5 rounded-xl bg-slate-950/80 hover:bg-cyan-950/50 border border-slate-800 hover:border-cyan-500/40 text-left transition-all group"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-white group-hover:text-cyan-300">
                      {p.name}
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">
                      {p.role}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{p.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
