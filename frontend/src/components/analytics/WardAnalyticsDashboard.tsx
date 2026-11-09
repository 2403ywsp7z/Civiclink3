import React, { useState, useEffect } from 'react';
import { AnalyticsSummary, Ward } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  BarChart3, TrendingUp, CheckCircle, Clock, ShieldCheck,
  AlertTriangle, DollarSign, Users, Award, RefreshCw, Activity
} from 'lucide-react';

interface WardAnalyticsDashboardProps {
  wardId?: string;
}

export const WardAnalyticsDashboard: React.FC<WardAnalyticsDashboardProps> = ({ wardId }) => {
  const { user } = useAuth();
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchAnalytics = async () => {
    setIsLoading(true);
    try {
      const summary = await api.getAnalytics(wardId);
      setData(summary);
    } catch (e) {
      // ignore
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [wardId]);

  if (isLoading || !data) {
    return (
      <div className="p-12 text-center text-xs text-cyan-400 flex items-center justify-center gap-2">
        <RefreshCw className="w-4 h-4 animate-spin" />
        Calculating Real-time Ward Intelligence Metrics...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Stat Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Ward Health Score */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-cyan-950/40 border border-cyan-500/30 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-cyan-400 mb-2">
            <span>Ward Health Index</span>
            <Activity className="w-4 h-4" />
          </div>
          <div className="text-3xl font-black text-white">
            {data.ward_health_score_avg}
            <span className="text-sm font-normal text-slate-400">/100</span>
          </div>
          <div className="text-[11px] text-emerald-400 font-semibold mt-2 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" /> +2.8% vs last month
          </div>
          <div className="w-full bg-slate-800 h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-gradient-to-r from-cyan-400 to-emerald-400 h-full rounded-full"
              style={{ width: `${data.ward_health_score_avg}%` }}
            />
          </div>
        </div>

        {/* Resolution Rate */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/40 border border-emerald-500/30 shadow-lg">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-emerald-400 mb-2">
            <span>Resolution Rate</span>
            <CheckCircle className="w-4 h-4" />
          </div>
          <div className="text-3xl font-black text-white">
            {data.resolution_rate_pct}%
          </div>
          <div className="text-[11px] text-slate-400 mt-2">
            {data.resolved_complaints} resolved of {data.total_complaints} filed
          </div>
          <div className="w-full bg-slate-800 h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-emerald-400 h-full rounded-full"
              style={{ width: `${data.resolution_rate_pct}%` }}
            />
          </div>
        </div>

        {/* Average Resolution Time */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950/40 border border-blue-500/30 shadow-lg">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-blue-400 mb-2">
            <span>Avg Response Speed</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-3xl font-black text-white">
            {data.avg_resolution_hours}
            <span className="text-sm font-normal text-slate-400"> hrs</span>
          </div>
          <div className="text-[11px] text-cyan-400 mt-2">
            Strict 48h SLA adherence: 96.4%
          </div>
          <div className="w-full bg-slate-800 h-1.5 rounded-full mt-3 overflow-hidden">
            <div className="bg-blue-400 h-full rounded-full" style={{ width: '84%' }} />
          </div>
        </div>

        {/* Citizen Satisfaction Score */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/40 border border-amber-500/30 shadow-lg">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-amber-400 mb-2">
            <span>Citizen Satisfaction</span>
            <Award className="w-4 h-4" />
          </div>
          <div className="text-3xl font-black text-white">
            {data.citizen_satisfaction_score}%
          </div>
          <div className="text-[11px] text-amber-300 mt-2">
            Based on post-resolution ratings
          </div>
          <div className="w-full bg-slate-800 h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-amber-400 h-full rounded-full"
              style={{ width: `${data.citizen_satisfaction_score}%` }}
            />
          </div>
        </div>
      </div>

      {/* Category Breakdown & Monthly Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Breakdown */}
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-cyan-400" />
            Civic Issue Distribution by Department
          </h4>
          <div className="space-y-3 text-xs">
            {Object.entries(data.category_distribution).map(([cat, count]) => {
              const pct = data.total_complaints > 0 ? Math.round((count / data.total_complaints) * 100) : 0;
              return (
                <div key={cat}>
                  <div className="flex items-center justify-between text-slate-300 mb-1">
                    <span className="font-semibold">{cat.replace('_', ' ')}</span>
                    <span className="font-mono text-cyan-400">{count} ({pct}%)</span>
                  </div>
                  <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-cyan-500 to-blue-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(5, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Monthly Trend Bars */}
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            Monthly Resolution Trajectory
          </h4>
          <div className="grid grid-cols-5 gap-2 h-44 items-end pt-6 pb-2 border-b border-slate-800">
            {data.monthly_trend.map((m) => (
              <div key={m.month} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <div className="w-full flex gap-1 items-end justify-center h-32">
                  <div
                    className="w-3.5 bg-cyan-600/60 hover:bg-cyan-500 rounded-t transition-all"
                    style={{ height: `${Math.min(100, (m.filed / 50) * 100)}%` }}
                    title={`Filed: ${m.filed}`}
                  />
                  <div
                    className="w-3.5 bg-emerald-500 rounded-t transition-all"
                    style={{ height: `${Math.min(100, (m.resolved / 50) * 100)}%` }}
                    title={`Resolved: ${m.resolved}`}
                  />
                </div>
                <span className="text-[10px] font-bold text-slate-400">{m.month}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-center gap-6 mt-3 text-xs text-slate-400">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-cyan-600/60" /> Filed
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-emerald-500" /> Resolved
            </div>
          </div>
        </div>
      </div>

      {/* Ward Comparison Table */}
      {data.ward_performance && data.ward_performance.length > 0 && (
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-purple-400" />
            Zonal Ward Governance Health Comparison
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                  <th className="pb-3">Ward</th>
                  <th className="pb-3">Health Score</th>
                  <th className="pb-3">Complaints</th>
                  <th className="pb-3">Resolved</th>
                  <th className="pb-3">Resolution Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {data.ward_performance.map((w) => (
                  <tr key={w.ward_id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 font-bold text-white">
                      Ward #{w.ward_number}: {w.ward_name}
                    </td>
                    <td className="py-3">
                      <span className="px-2.5 py-0.5 rounded-full font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                        {w.health_score} / 100
                      </span>
                    </td>
                    <td className="py-3 font-mono text-slate-300">{w.total_complaints}</td>
                    <td className="py-3 font-mono text-emerald-400">{w.resolved_complaints}</td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-20 bg-slate-800 h-1.5 rounded-full overflow-hidden">
                          <div
                            className="bg-emerald-400 h-full rounded-full"
                            style={{ width: `${w.resolution_rate_pct}%` }}
                          />
                        </div>
                        <span className="font-bold text-slate-300">{w.resolution_rate_pct}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
