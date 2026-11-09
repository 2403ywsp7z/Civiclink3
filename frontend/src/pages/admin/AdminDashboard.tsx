import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { api } from '../../services/api';
import { User, Ward, Department, Role } from '../../types';
import { StatusBadge } from '../../components/common/StatusBadge';
import { PermissionMatrixEditor } from '../../components/admin/PermissionMatrixEditor';
import { AuditLogViewer } from '../../components/admin/AuditLogViewer';
import { WardAnalyticsDashboard } from '../../components/analytics/WardAnalyticsDashboard';
import { LiveCivicMap } from '../../components/maps/LiveCivicMap';
import {
  ShieldAlert, Users, KeyRound, Activity, Database,
  Settings, RefreshCw, UserCheck, PlusCircle, CheckCircle,
  Building2, PhoneCall, Layers, ShieldCheck, X
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useNotifications();

  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'USERS' | 'ROLES' | 'AUDIT' | 'MAP' | 'SETTINGS'>('OVERVIEW');
  const [usersList, setUsersList] = useState<User[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  
  // User Edit / Assignment Modal
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [newRole, setNewRole] = useState<Role>('CITIZEN');
  const [newWardId, setNewWardId] = useState<string>('');
  const [newDeptId, setNewDeptId] = useState<string>('');
  const [newOrg, setNewOrg] = useState<string>('');
  const [newDesig, setNewDesig] = useState<string>('');

  const [isLoading, setIsLoading] = useState(true);

  const fetchAdminData = async () => {
    setIsLoading(true);
    try {
      const [u, w, d] = await Promise.all([
        api.getUsers(),
        api.getWards(),
        api.getDepartments(),
      ]);
      setUsersList(u);
      setWards(w);
      setDepartments(d);
    } catch (e) {
      // ignore
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  const handleOpenEditUser = (u: User) => {
    setEditingUser(u);
    setNewRole(u.role);
    setNewWardId(u.ward_id || '');
    setNewDeptId(u.department_id || '');
    setNewOrg(u.organization_name || '');
    setNewDesig(u.designation || '');
  };

  const handleSaveUserAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    try {
      await api.updateUserRole(editingUser.id, {
        role: newRole,
        ward_id: newWardId || undefined,
        department_id: newDeptId || undefined,
        organization_name: newOrg || undefined,
        designation: newDesig || undefined,
      });
      showToast('success', 'User Updated', `Role & Scope updated for ${editingUser.full_name}.`);
      setEditingUser(null);
      fetchAdminData();
    } catch (err: any) {
      showToast('error', 'Update Failed', err.message);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-rose-950/30 to-slate-900 border border-rose-500/30 shadow-2xl flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-rose-400 uppercase tracking-wider mb-1">
            <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
            Executive Municipal Control Center • Chief Administrator
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            Administrator: {user?.full_name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Global municipal oversight, dynamic RBAC permission matrix, user role elevations, and forensic audit trails.
          </p>
        </div>

        <button
          onClick={fetchAdminData}
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} /> Refresh System
        </button>
      </div>

      {/* Tabs Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-800">
        {[
          { id: 'OVERVIEW', label: 'Citywide Analytics', icon: Activity },
          { id: 'USERS', label: `Users & Roles (${usersList.length})`, icon: Users },
          { id: 'ROLES', label: 'RBAC Permission Matrix', icon: KeyRound },
          { id: 'AUDIT', label: 'Forensic Audit Logs', icon: ShieldAlert },
          { id: 'MAP', label: 'City GIS Telemetry', icon: Layers },
          { id: 'SETTINGS', label: 'System Adapters', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 ${
                isActive
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm'
                  : 'bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* View: Overview */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-8">
          <WardAnalyticsDashboard />
        </div>
      )}

      {/* View: Users & Role Management */}
      {activeTab === 'USERS' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-white">
              Municipal Personnel & Citizen Directory ({usersList.length})
            </h3>
            <span className="text-xs text-slate-400">
              Admin can assign Nagar Sevak to Ward, Officer to Department, Contractor to Org.
            </span>
          </div>

          <div className="rounded-3xl bg-slate-900/90 border border-slate-800 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="p-4">Name & Email</th>
                    <th className="p-4">Current Role</th>
                    <th className="p-4">Assigned Ward</th>
                    <th className="p-4">Assigned Dept / Org</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {usersList.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="p-4">
                        <div className="font-bold text-white">{u.full_name}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{u.email}</div>
                      </td>
                      <td className="p-4">
                        <StatusBadge status={u.role} type="role" size="sm" />
                      </td>
                      <td className="p-4">
                        {u.ward_number ? (
                          <span className="font-bold text-cyan-400">Ward #{u.ward_number}</span>
                        ) : (
                          <span className="text-slate-500">Global / None</span>
                        )}
                      </td>
                      <td className="p-4 text-slate-300">
                        {u.department_name || u.organization_name || u.designation || '—'}
                      </td>
                      <td className="p-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                          Active
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => handleOpenEditUser(u)}
                          className="px-3 py-1.5 rounded-lg font-bold text-xs bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-slate-300 border border-slate-700 transition-all"
                        >
                          Modify Scope
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* View: RBAC Matrix */}
      {activeTab === 'ROLES' && (
        <PermissionMatrixEditor />
      )}

      {/* View: Audit Logs */}
      {activeTab === 'AUDIT' && (
        <AuditLogViewer />
      )}

      {/* View: Map */}
      {activeTab === 'MAP' && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-white">Citywide GIS Telemetry</h3>
          <LiveCivicMap />
        </div>
      )}

      {/* View: Settings & Service Adapters */}
      {activeTab === 'SETTINGS' && (
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-6">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Settings className="w-5 h-5 text-cyan-400" />
            External Service Adapter Configurations
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200">Storage Provider</span>
                <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800 font-mono">
                  LOCAL / S3 READY
                </span>
              </div>
              <p className="text-slate-400">
                Plug S3, Supabase Storage, or AWS bucket via `STORAGE_ACCESS_KEY` environment variables.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200">Maps & Geolocation</span>
                <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
                  OPENSTREETMAP (OSM)
                </span>
              </div>
              <p className="text-slate-400">
                Configurable via `MAPS_PROVIDER` (OSM / Mapbox / Google Maps).
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200">AI Evidence Verification</span>
                <span className="px-2 py-0.5 rounded bg-purple-950 text-purple-400 border border-purple-800 font-mono">
                  HEURISTIC + CHECKSUM
                </span>
              </div>
              <p className="text-slate-400">
                Inspects EXIF, timestamp correlation, and duplicate SHA256 hashes. Ready for external AI vision APIs.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200">Email & SMS Dispatches</span>
                <span className="px-2 py-0.5 rounded bg-amber-950 text-amber-400 border border-amber-800 font-mono">
                  CONSOLE / TWILIO READY
                </span>
              </div>
              <p className="text-slate-400">
                Connect Twilio or SendGrid via environment variables for live SMS/Email triggers.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-md bg-slate-900 rounded-3xl border border-cyan-500/40 shadow-2xl p-6 relative space-y-4">
            <button
              onClick={() => setEditingUser(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-white">Modify User Scope & Role</h3>
            <p className="text-xs text-slate-400">{editingUser.full_name} ({editingUser.email})</p>

            <form onSubmit={handleSaveUserAssignment} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Assign Role:</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as Role)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
                >
                  <option value="CITIZEN">CITIZEN</option>
                  <option value="NAGAR_SEVAK">NAGAR SEVAK (Elected Representative)</option>
                  <option value="OFFICER">OFFICER (Department Head)</option>
                  <option value="ENGINEER">ENGINEER (Technical Overseer)</option>
                  <option value="CONTRACTOR">CONTRACTOR (Execution Agency)</option>
                  <option value="ADMIN">ADMIN (Full Control)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Assigned Ward:</label>
                <select
                  value={newWardId}
                  onChange={(e) => setNewWardId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
                >
                  <option value="">None / Citywide Scope</option>
                  {wards.map((w) => (
                    <option key={w.id} value={w.id}>
                      Ward #{w.ward_number}: {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Assigned Department:</label>
                <select
                  value={newDeptId}
                  onChange={(e) => setNewDeptId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
                >
                  <option value="">None</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Designation / Title:</label>
                <input
                  type="text"
                  placeholder="e.g. Zonal Sanitation Officer"
                  value={newDesig}
                  onChange={(e) => setNewDesig(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-bold bg-cyan-500 text-slate-950 hover:bg-cyan-400 shadow-glow-cyan"
                >
                  Save Role & Scope
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
