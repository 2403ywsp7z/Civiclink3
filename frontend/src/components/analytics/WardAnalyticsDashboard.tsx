import React, { useState, useEffect } from 'react';
import { AnalyticsSummary, Ward } from '../../types';
import { api } from '../../services/api';
import {
  BarChart3, TrendingUp, CheckCircle, Clock,
  AlertTriangle, Users, Award, RefreshCw
} from 'lucide-react';
import { useAutoRefresh } from '../../hooks/useAutoRefresh';

interface WardAnalyticsDashboardProps {
  wardId?: string;
}

const isAvailable = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const clampPct = (value: number) => Math.min(100, Math.max(0, value));

const DataUnavailable: React.FC = () => (
  <div className="text-lg font-bold text-fg-muted">Data unavailable</div>
);

export const WardAnalyticsDashboard: React.FC<WardAnalyticsDashboardProps> = ({ wardId }) => {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const summary = await api.getAnalytics(wardId);
      setData(summary);
    } catch (e: any) {
      setData(null);
      setError(e?.message || 'Analytics could not be loaded.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [wardId]);

  useAutoRefresh(fetchAnalytics);

  if (isLoading) {
    return (
      <div className="p-12 text-center text-xs text-primary flex items-center justify-center gap-2">
        <RefreshCw className="w-4 h-4 animate-spin" />
        Loading ward analytics...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 rounded-2xl bg-danger/15 border border-danger/30 text-center space-y-3">
        <div className="flex items-center justify-center gap-2 text-sm font-bold text-danger">
          <AlertTriangle className="w-4 h-4" />
          Analytics unavailable
        </div>
        <p className="text-xs text-fg-muted">{error || 'No analytics data was returned.'}</p>
        <button
          type="button"
          onClick={fetchAnalytics}
          className="px-4 py-2 rounded-xl bg-card-muted hover:bg-line text-xs font-bold text-fg inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </button>
      </div>
    );
  }

  const categoryEntries = Object.entries(data.category_distribution || {});
  const trend = data.monthly_trend || [];
  const trendMax = Math.max(1, ...trend.map((m) => Math.max(m.filed, m.resolved)));
  const trendHasData = trend.some((m) => m.filed > 0 || m.resolved > 0);

  return (
    <div className="space-y-6">
      {/* Top Stat Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Resolution Rate */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-card via-card to-success/15 border border-success/30 shadow-lg">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-success mb-2">
            <span>Resolution Rate</span>
            <CheckCircle className="w-4 h-4" />
          </div>
          {isAvailable(data.resolution_rate_pct) ? (
            <>
              <div className="text-3xl font-black text-fg">
                {data.resolution_rate_pct}%
              </div>
              <div className="text-[11px] text-fg-muted mt-2">
                {data.resolved_complaints} resolved or closed of {data.total_complaints} filed
              </div>
              <div className="w-full bg-card-muted h-1.5 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-success h-full rounded-full"
                  style={{ width: `${clampPct(data.resolution_rate_pct)}%` }}
                />
              </div>
            </>
          ) : (
            <>
              <DataUnavailable />
              <div className="text-[11px] text-fg-muted mt-2">No complaints have been filed yet.</div>
            </>
          )}
        </div>

        {/* Average Resolution Time */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-card via-card to-info/15 border border-info/30 shadow-lg">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-info mb-2">
            <span>Avg Resolution Time</span>
            <Clock className="w-4 h-4" />
          </div>
          {isAvailable(data.avg_resolution_hours) ? (
            <>
              <div className="text-3xl font-black text-fg">
                {data.avg_resolution_hours}
                <span className="text-sm font-normal text-fg-muted"> hrs</span>
              </div>
              <div className="text-[11px] text-fg-muted mt-2">
                Mean time from filing to resolution, across {data.resolution_time_sample_count} complaint
                {data.resolution_time_sample_count === 1 ? '' : 's'}
              </div>
            </>
          ) : (
            <>
              <DataUnavailable />
              <div className="text-[11px] text-fg-muted mt-2">
                No complaints with a valid resolution time yet.
              </div>
            </>
          )}
        </div>

        {/* Citizen Satisfaction Score */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-card via-card to-warning/15 border border-warning/30 shadow-lg">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-warning mb-2">
            <span>Citizen Satisfaction</span>
            <Award className="w-4 h-4" />
          </div>
          {isAvailable(data.citizen_satisfaction_score) ? (
            <>
              <div className="text-3xl font-black text-fg">
                {data.citizen_satisfaction_score}%
              </div>
              <div className="text-[11px] text-warning mt-2">
                Average citizen rating (out of 5) across {data.citizen_rating_count} rating
                {data.citizen_rating_count === 1 ? '' : 's'}
              </div>
              <div className="w-full bg-card-muted h-1.5 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-warning h-full rounded-full"
                  style={{ width: `${clampPct(data.citizen_satisfaction_score)}%` }}
                />
              </div>
            </>
          ) : (
            <>
              <DataUnavailable />
              <div className="text-[11px] text-fg-muted mt-2">No citizen ratings submitted yet.</div>
            </>
          )}
        </div>
      </div>

      {/* Category Breakdown & Monthly Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Breakdown */}
        <div className="p-6 rounded-3xl bg-card/90 border border-line">
          <h4 className="text-sm font-bold text-fg uppercase tracking-wider mb-4 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" />
            Civic Issue Distribution by Department
          </h4>
          {categoryEntries.length === 0 && (
            <p className="text-xs text-fg-muted">No complaints recorded yet.</p>
          )}
          <div className="space-y-3 text-xs">
            {categoryEntries.map(([cat, count]) => {
              const pct = data.total_complaints > 0 ? Math.round((count / data.total_complaints) * 100) : 0;
              return (
                <div key={cat}>
                  <div className="flex items-center justify-between text-fg-secondary mb-1">
                    <span className="font-semibold">{cat.replace('_', ' ')}</span>
                    <span className="font-mono text-primary">{count} ({pct}%)</span>
                  </div>
                  <div className="w-full bg-card-muted h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-primary to-info h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(5, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Monthly Trend Bars */}
        <div className="p-6 rounded-3xl bg-card/90 border border-line">
          <h4 className="text-sm font-bold text-fg uppercase tracking-wider mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-success" />
            Monthly Resolution Trajectory
          </h4>
          {!trendHasData && (
            <p className="text-xs text-fg-muted mb-2">No complaints filed in the last 5 months.</p>
          )}
          <div className="grid grid-cols-5 gap-2 h-44 items-end pt-6 pb-2 border-b border-line">
            {trend.map((m) => (
              <div key={m.month} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <div className="w-full flex gap-1 items-end justify-center h-32">
                  <div
                    className="w-3.5 bg-primary/15 hover:bg-primary-hover rounded-t transition-all"
                    style={{ height: `${(m.filed / trendMax) * 100}%` }}
                    title={`Filed: ${m.filed}`}
                  />
                  <div
                    className="w-3.5 bg-success rounded-t transition-all"
                    style={{ height: `${(m.resolved / trendMax) * 100}%` }}
                    title={`Resolved: ${m.resolved}`}
                  />
                </div>
                <span className="text-[10px] font-bold text-fg-muted">{m.month}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-center gap-6 mt-3 text-xs text-fg-muted">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-primary/15" /> Filed
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-success" /> Resolved
            </div>
          </div>
        </div>
      </div>

      {/* Ward Comparison Table */}
      {data.ward_performance && data.ward_performance.length > 0 && (
        <div className="p-6 rounded-3xl bg-card/90 border border-line">
          <h4 className="text-sm font-bold text-fg uppercase tracking-wider mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-info" />
            Ward Complaint Resolution Comparison
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-fg-muted uppercase text-[10px]">
                  <th className="pb-3">Ward</th>
                  <th className="pb-3">Complaints</th>
                  <th className="pb-3">Resolved</th>
                  <th className="pb-3">Resolution Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {data.ward_performance.map((w) => (
                  <tr key={w.ward_id} className="hover:bg-card-muted/40 transition-colors">
                    <td className="py-3 font-bold text-fg">
                      Ward #{w.ward_number}: {w.ward_name}
                    </td>
                    <td className="py-3 font-mono text-fg-secondary">{w.total_complaints}</td>
                    <td className="py-3 font-mono text-success">{w.resolved_complaints}</td>
                    <td className="py-3">
                      {isAvailable(w.resolution_rate_pct) ? (
                        <div className="flex items-center gap-2">
                          <div className="w-20 bg-card-muted h-1.5 rounded-full overflow-hidden">
                            <div
                              className="bg-success h-full rounded-full"
                              style={{ width: `${clampPct(w.resolution_rate_pct)}%` }}
                            />
                          </div>
                          <span className="font-bold text-fg-secondary">{w.resolution_rate_pct}%</span>
                        </div>
                      ) : (
                        <span className="text-fg-muted">No complaints</span>
                      )}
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
