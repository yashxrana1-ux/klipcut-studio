import React, { useEffect, useState } from 'react';
import { Users, Download, Activity, Scissors, CalendarClock, RefreshCw, ShieldCheck } from 'lucide-react';
import { SpotlightCard } from './ReactBitsUI';

export function AdminPanel({ authToken }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchStats = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/stats', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load admin stats');
      setData(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [authToken]);

  if (error) {
    return (
      <div className="mx-auto max-w-4xl rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-300">
        {error}
      </div>
    );
  }

  const s = data?.summary || {
    totalUsers: 0,
    active24h: 0,
    installedCount: 0,
    notInstalledCount: 0,
    totalClips: 0,
    totalExports: 0,
    scheduledUploads: 0,
  };

  const statCards = [
    { label: 'Total Users', value: s.totalUsers, icon: Users },
    { label: 'Installed App', value: s.installedCount, icon: Download },
    { label: 'Web Only (Not Installed)', value: s.notInstalledCount, icon: Activity },
    { label: 'Active (24h)', value: s.active24h, icon: ShieldCheck },
    { label: 'Clips Created', value: s.totalClips, icon: Scissors },
    { label: 'Scheduled Uploads', value: s.scheduledUploads, icon: CalendarClock },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#0b0b0d] p-6">
        <div>
          <h2 className="text-lg font-semibold text-[#ececea]">Admin Telemetry & User Panel</h2>
          <p className="mt-1 text-xs text-[#9a9a96]">
            Live overview of registered users, app installations, clip activity, and scheduled uploads.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchStats}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#111114] px-3.5 py-2 text-xs font-medium text-[#ececea] hover:bg-white/[0.08]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <SpotlightCard key={card.label} className="p-4">
              <div className="flex items-center justify-between text-[#9a9a96]">
                <span className="text-[11px]">{card.label}</span>
                <Icon className="h-3.5 w-3.5 text-[#4d7cff]" />
              </div>
              <p className="mt-2 font-mono-tech text-2xl font-semibold text-[#ececea]">
                {card.value}
              </p>
            </SpotlightCard>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0b0b0d]">
        <div className="border-b border-white/[0.08] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#ececea]">User Directory</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] bg-[#050505] text-[#9a9a96]">
              <tr>
                <th className="px-5 py-3 font-medium">Email</th>
                <th className="px-5 py-3 font-medium">Role</th>
                <th className="px-5 py-3 font-medium">App Installed</th>
                <th className="px-5 py-3 font-medium">Clips</th>
                <th className="px-5 py-3 font-medium">Exports</th>
                <th className="px-5 py-3 font-medium">Last Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {(data?.users || []).map((u) => (
                <tr key={u.id} className="hover:bg-white/[0.02]">
                  <td className="px-5 py-3 font-medium text-[#ececea]">{u.email}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                        u.role === 'admin'
                          ? 'bg-[#173FAD]/30 text-[#93c5fd]'
                          : 'bg-white/[0.07] text-[#b4b4b0]'
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                        u.installed
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-white/[0.06] text-[#9a9a96]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          u.installed ? 'bg-emerald-400' : 'bg-[#7e7e7a]'
                        }`}
                      />
                      {u.installed ? 'Installed' : 'Not Installed'}
                    </span>
                  </td>
                  <td className="px-5 py-3 font-mono-tech text-[#b4b4b0]">{u.clipsCount || 0}</td>
                  <td className="px-5 py-3 font-mono-tech text-[#b4b4b0]">{u.exportsCount || 0}</td>
                  <td className="px-5 py-3 font-mono-tech text-[#7e7e7a]">
                    {new Date(u.lastActive).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
