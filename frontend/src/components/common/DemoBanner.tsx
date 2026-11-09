import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { Sparkles, Users, ArrowRight, Shield, RefreshCw } from 'lucide-react';

const DEMO_ACCOUNTS = [
  { label: 'Citizen', role: 'CITIZEN', email: 'citizen.aarav@gmail.com', name: 'Aarav Mehta', scope: 'Ward 12' },
  { label: 'Nagar Sevak', role: 'NAGAR_SEVAK', email: 'nagarsevak.ward12@civiclink.gov.in', name: 'Priya Deshmukh', scope: 'Ward 12' },
  { label: 'Officer', role: 'OFFICER', email: 'officer.sanitation@civiclink.gov.in', name: 'Vikram Malhotra', scope: 'Sanitation Dept' },
  { label: 'Engineer', role: 'ENGINEER', email: 'engineer.roads@civiclink.gov.in', name: 'Ananya Roy', scope: 'Roads Dept' },
  { label: 'Contractor', role: 'CONTRACTOR', email: 'contractor.apex@civiclink.gov.in', name: 'Ramesh Patel', scope: 'Apex Infra' },
  { label: 'Admin', role: 'ADMIN', email: 'admin@civiclink.gov.in', name: 'Rajesh Sharma', scope: 'Global City' },
];

export const DemoBanner: React.FC = () => {
  const { user, switchDemoRole } = useAuth();
  const { showToast } = useNotifications();
  const [switching, setSwitching] = useState<string | null>(null);

  const handleQuickSwitch = async (email: string, roleName: string) => {
    setSwitching(email);
    try {
      await switchDemoRole(email);
      showToast('success', 'Persona Switched', `Logged in as ${roleName} (${email})`);
    } catch (e: any) {
      showToast('error', 'Switch Failed', e.message);
    } finally {
      setSwitching(null);
    }
  };

  return (
    <div className="bg-gradient-to-r from-slate-900 via-cyan-950/70 to-slate-900 border-b border-cyan-500/20 text-xs px-4 py-2 flex flex-wrap items-center justify-between gap-2 shadow-inner z-40 relative">
      <div className="flex items-center gap-2">
        <span className="flex items-center gap-1 font-bold px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
          <Sparkles className="w-3.5 h-3.5" /> [DEMO MODE]
        </span>
        <span className="text-slate-300 hidden sm:inline">
          Fast-switch active persona to test role-based & scope-based governance:
        </span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        {DEMO_ACCOUNTS.map((acc) => {
          const isActive = user?.email === acc.email;
          return (
            <button
              key={acc.email}
              onClick={() => handleQuickSwitch(acc.email, acc.label)}
              disabled={isActive || switching !== null}
              className={`px-2.5 py-1 rounded-md transition-all font-medium flex items-center gap-1.5 ${
                isActive
                  ? 'bg-cyan-500 text-slate-950 font-bold shadow-glow-cyan'
                  : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700/60'
              }`}
              title={`Login as ${acc.name} (${acc.role} - Scope: ${acc.scope})`}
            >
              {switching === acc.email ? (
                <RefreshCw className="w-3 h-3 animate-spin" />
              ) : (
                acc.label
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
