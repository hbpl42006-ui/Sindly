"use client";

import React, { useEffect, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AdminShell } from "@/components/AdminShell";
import {
  fetchLeaderboard,
  fetchPlatformTrend,
  fetchRetention,
  fetchRiderPerformance,
} from "@/lib/api";
import { LeaderboardRow, PlatformTrend, Retention, RiderPerfRow } from "@/lib/types";

export default function AnalyticsPage() {
  const [period, setPeriod] = useState("30d");
  const [sort, setSort] = useState<"revenue" | "orders">("revenue");
  const [trend, setTrend] = useState<PlatformTrend | null>(null);
  const [board, setBoard] = useState<LeaderboardRow[]>([]);
  const [riders, setRiders] = useState<RiderPerfRow[]>([]);
  const [retention, setRetention] = useState<Retention | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fail = (e: unknown) => setError(e instanceof Error ? e.message : "Failed to load");
  const shortPeriod = period === "90d" ? "30d" : period; // leaderboard/riders: 7d|30d only

  useEffect(() => {
    fetchPlatformTrend(period).then(setTrend).catch(fail);
  }, [period]);
  useEffect(() => {
    fetchLeaderboard(shortPeriod, sort).then((r) => setBoard(r.merchants)).catch(fail);
  }, [shortPeriod, sort]);
  useEffect(() => {
    fetchRiderPerformance(shortPeriod).then((r) => setRiders(r.riders)).catch(fail);
  }, [shortPeriod]);
  useEffect(() => {
    fetchRetention().then(setRetention).catch(fail);
  }, []);

  const data = (trend?.series ?? []).map((p) => ({
    date: p.date.slice(5),
    gmv: Number(p.gmv),
    orders: p.order_count,
    users: p.active_users,
  }));

  return (
    <AdminShell>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Analytics</h1>
          <p className="text-sm text-slate-500">Platform growth, merchants and delivery performance.</p>
        </div>
        <select value={period} onChange={(e) => setPeriod(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white">
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
          <option value="90d">Last 90 days</option>
        </select>
      </div>

      {error && <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}

      {retention && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <Card label={`Signups (${retention.cohort_days}d)`} value={String(retention.signups)} />
          <Card label="Placed 1st order" value={`${retention.first_order_rate}%`} sub={`${retention.placed_first_order} users`} />
          <Card label="Placed 2nd order" value={`${retention.second_order_rate}%`} sub={`${retention.placed_second_order} users`} accent />
          {trend && <Card label="GMV" value={`₹${trend.total_gmv}`} sub={`${trend.total_orders} orders · ${trend.unique_active_users} users`} />}
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-xl p-5 mb-6">
        <h2 className="font-semibold text-slate-900 mb-4">Platform trend</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" fontSize={12} />
              <YAxis yAxisId="l" fontSize={12} />
              <YAxis yAxisId="r" orientation="right" allowDecimals={false} fontSize={12} />
              <Tooltip />
              <Legend />
              <Line yAxisId="l" type="monotone" dataKey="gmv" name="GMV (₹)" stroke="#ea580c" strokeWidth={2} dot={false} />
              <Line yAxisId="r" type="monotone" dataKey="orders" name="Orders" stroke="#2563eb" strokeWidth={2} dot={false} />
              <Line yAxisId="r" type="monotone" dataKey="users" name="Active users" stroke="#16a34a" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Merchant leaderboard</h2>
            <select value={sort} onChange={(e) => setSort(e.target.value as "revenue" | "orders")} className="border border-slate-300 rounded-lg px-2 py-1 text-xs bg-white">
              <option value="revenue">By revenue</option>
              <option value="orders">By orders</option>
            </select>
          </div>
          <Table head={["#", "Merchant", "Revenue", "Orders"]} empty={board.length === 0}>
            {board.map((m) => (
              <tr key={m.merchant_id}>
                <td className="px-5 py-3 text-slate-500">{m.rank}</td>
                <td className="px-5 py-3 font-medium text-slate-900">{m.merchant_name}</td>
                <td className="px-5 py-3">₹{m.revenue}</td>
                <td className="px-5 py-3">{m.order_count}</td>
              </tr>
            ))}
          </Table>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-semibold text-slate-900">Rider performance</h2>
          </div>
          <Table head={["Rider", "Deliveries", "Avg time"]} empty={riders.length === 0}>
            {riders.map((r) => (
              <tr key={r.rider_id}>
                <td className="px-5 py-3 font-medium text-slate-900">{r.rider_name}</td>
                <td className="px-5 py-3">{r.delivery_count}</td>
                <td className="px-5 py-3">{r.avg_delivery_minutes === null ? "—" : `${r.avg_delivery_minutes} min`}</td>
              </tr>
            ))}
          </Table>
        </section>
      </div>
    </AdminShell>
  );
}

function Table({ head, empty, children }: { head: string[]; empty: boolean; children: React.ReactNode }) {
  if (empty) return <div className="p-6 text-sm text-slate-500">No data for this period.</div>;
  return (
    <table className="w-full text-sm">
      <thead className="bg-slate-50 text-slate-600 text-left">
        <tr>{head.map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-slate-100">{children}</tbody>
    </table>
  );
}

function Card({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</div>
      <div className={`text-xl font-bold mt-1 ${accent ? "text-orange-600" : "text-slate-900"}`}>{value}</div>
      {sub && <div className="text-xs text-slate-500 mt-0.5">{sub}</div>}
    </div>
  );
}
