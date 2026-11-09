import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { useNotifications } from '../../context/NotificationContext';
import { Role, Permission } from '../../types';
import {
  Shield, Check, X, Lock, Save, RefreshCw, Sparkles, KeyRound
} from 'lucide-react';

export const PermissionMatrixEditor: React.FC = () => {
  const { showToast } = useNotifications();
  const [matrixData, setMatrixData] = useState<any>(null);
  const [editedMatrix, setEditedMatrix] = useState<any>(null);
  const [selectedRole, setSelectedRole] = useState<string>('NAGAR_SEVAK');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const fetchMatrix = async () => {
    setIsLoading(true);
    try {
      const res = await api.getRoleMatrix();
      setMatrixData(res);
      setEditedMatrix(JSON.parse(JSON.stringify(res.matrix)));
    } catch (e: any) {
      showToast('error', 'Error', 'Failed to load permission matrix.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMatrix();
  }, []);

  const togglePermission = (role: string, resource: string, action: string) => {
    if (role === 'ADMIN') return; // Admin is always full access
    setEditedMatrix((prev: any) => {
      const next = { ...prev };
      next[role][resource][action] = !next[role][resource][action];
      return next;
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const rules = [];
      for (const [rName, resObj] of Object.entries(editedMatrix)) {
        for (const [resName, actObj] of Object.entries(resObj as any)) {
          for (const [actName, allowed] of Object.entries(actObj as any)) {
            rules.push({
              role: rName,
              resource: resName,
              permission: actName,
              allowed: allowed,
            });
          }
        }
      }

      await api.updateRoleMatrix(rules);
      showToast('success', 'Permissions Updated', 'Dynamic RBAC permissions saved successfully.');
      fetchMatrix();
    } catch (err: any) {
      showToast('error', 'Save Failed', err.message);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading || !matrixData || !editedMatrix) {
    return (
      <div className="p-8 text-center text-xs text-cyan-400 flex items-center justify-center gap-2">
        <RefreshCw className="w-4 h-4 animate-spin" /> Loading RBAC Permission Matrix...
      </div>
    );
  }

  const resources: string[] = matrixData.resources;
  const actions: string[] = matrixData.actions;
  const roles: string[] = matrixData.roles;

  return (
    <div className="p-6 rounded-3xl bg-slate-900/90 border border-cyan-500/30 shadow-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
              <KeyRound className="w-5 h-5" />
            </span>
            <h3 className="text-lg font-bold text-white tracking-tight">
              Enterprise Role-Based Access Control (RBAC) Matrix
            </h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Configure fine-grained permissions and action scopes enforced at database and API boundary.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={isSaving}
          className="px-5 py-2.5 rounded-xl font-extrabold text-xs text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 shadow-glow-cyan flex items-center gap-2 transition-all disabled:opacity-50"
        >
          {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save RBAC Overrides
        </button>
      </div>

      {/* Role Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {roles.map((r) => (
          <button
            key={r}
            onClick={() => setSelectedRole(r)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              selectedRole === r
                ? 'bg-cyan-500 text-slate-950 shadow-glow-cyan'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      {/* Permission Table for Selected Role */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border border-slate-800 rounded-2xl overflow-hidden">
          <thead className="bg-slate-950 text-slate-300 font-bold uppercase text-[10px] tracking-wider">
            <tr>
              <th className="p-3.5 border-b border-slate-800">Resource Entity</th>
              {actions.map((act) => (
                <th key={act} className="p-3.5 text-center border-b border-slate-800">
                  {act}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 bg-slate-900/60">
            {resources.map((res) => (
              <tr key={res} className="hover:bg-slate-800/40 transition-colors">
                <td className="p-3.5 font-bold text-white uppercase text-[11px]">
                  {res.replace('_', ' ')}
                </td>
                {actions.map((act) => {
                  const isAllowed = editedMatrix[selectedRole]?.[res]?.[act] ?? false;
                  const isLockedAdmin = selectedRole === 'ADMIN';

                  return (
                    <td key={act} className="p-3.5 text-center">
                      <button
                        type="button"
                        disabled={isLockedAdmin}
                        onClick={() => togglePermission(selectedRole, res, act)}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center mx-auto transition-all ${
                          isAllowed
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                            : 'bg-slate-800/60 text-slate-600 border border-slate-800 hover:border-slate-700'
                        } ${isLockedAdmin ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer hover:scale-110'}`}
                      >
                        {isAllowed ? <Check className="w-4 h-4 stroke-[3]" /> : <X className="w-3.5 h-3.5" />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
