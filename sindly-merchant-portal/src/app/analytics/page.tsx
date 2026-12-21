"use client";

import React, { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PortalShell } from "@/components/PortalShell";
import {
  fetchCustomerInsights,
  fetchPeakHours,
  fetchSalesTrend,
  fetchTopProducts,
} from "@/lib/api";
import { CustomerInsights, PeakHours, SalesTrend, TopProduct } from "@/lib/types";

type Metric = "revenue" | "order_count";

export default function AnalyticsPage() {
  const [period, setPeriod] = useState("30d");
  const [metric, setMetric] = useState<Metric>("revenue");
  const [productSort, setProductSort] = useState<"quantity" | "revenue">("quantity");
  const [trend, setTrend] = useState<SalesTrend | null>(null);
  const [products, setProducts] = useState<TopProduct[]>([]);
  const [peak, setPeak] = useState<PeakHours | null>(null);
  const [insights, setInsights] = useState<CustomerInsights | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchSalesTrend(period)
      .then(setTrend)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"));
  }, [period]);

  useEffect(() => {
    // Top-products only supports 7d / 30d.
    fetchTopProducts(period === "90d" ? "30d" : period, productSort)
      .then((r) => setProducts(r.products))
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"));
  }, [period, productSort]);

  useEffect(() => {
    Promise.all([fetchPeakHours(), fetchCustomerInsights()])
      .then(([p, c]) => {
        setPeak(p);
        setInsights(c);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"));
  }, []);

  const chartData = (trend?.series ?? []).map((p) => ({
    date: p.date.slice(5),
    revenue: Number(p.revenue),
    order_count: p.order_count,
  }));

  return (
    <PortalShell>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Analytics</h1>
          <p className="text-sm text-slate-500">Sales trends, best-sellers and demand patterns.</p>
        </div>
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
        >
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
          <option value="90d">Last 90 days</option>
        </select>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {insights && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <Stat label="Repeat customers" value={`${insights.repeat_customer_percentage}%`} />
          <Stat label="Avg order value" value={`₹${insights.average_order_value}`} />
          <Stat label="New (30d)" value={String(insights.last_30_days.new_customers)} />
          <Stat label="Returning (30d)" value={String(insights.last_30_days.returning_customers)} />
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-xl p-5 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-slate-900">
            Sales trend
            {trend && (
              <span className="ml-3 text-sm font-normal text-slate-500">
                ₹{trend.total_revenue} · {trend.total_orders} orders
              </span>
            )}
          </h2>
          <div className="flex gap-1 text-xs">
            {(["revenue", "order_count"] as Metric[]).map((m) => (
              <button
                key={m}
                onClick={() => setMetric(m)}
                className={`px-3 py-1 rounded-full border ${
                  metric === m
                    ? "bg-orange-600 text-white border-orange-600"
                    : "border-slate-300 text-slate-600"
                }`}
              >
                {m === "revenue" ? "Revenue" : "Orders"}
              </button>
            ))}
          </div>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            {metric === "revenue" ? (
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip formatter={(v) => `₹${v}`} />
                <Line type="monotone" dataKey="revenue" stroke="#ea580c" strokeWidth={2} dot={false} />
              </LineChart>
            ) : (
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip />
                <Bar dataKey="order_count" fill="#ea580c" radius={[3, 3, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden mb-6">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">
            Top products ({period === "7d" ? "7" : "30"} days)
          </h2>
          <select
            value={productSort}
            onChange={(e) => setProductSort(e.target.value as "quantity" | "revenue")}
            className="border border-slate-300 rounded-lg px-2 py-1 text-xs bg-white"
          >
            <option value="quantity">By quantity</option>
            <option value="revenue">By revenue</option>
          </select>
        </div>
        {products.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No sales in this period.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-left">
              <tr>
                <th className="px-5 py-3 font-medium">#</th>
                <th className="px-5 py-3 font-medium">Product</th>
                <th className="px-5 py-3 font-medium">Units sold</th>
                <th className="px-5 py-3 font-medium">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p, i) => (
                <tr key={p.product_name}>
                  <td className="px-5 py-3 text-slate-500">{i + 1}</td>
                  <td className="px-5 py-3 font-medium text-slate-900">{p.product_name}</td>
                  <td className="px-5 py-3">{p.quantity_sold}</td>
                  <td className="px-5 py-3">₹{p.revenue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {peak && <PeakHeatmap peak={peak} />}
    </PortalShell>
  );
}

function PeakHeatmap({ peak }: { peak: PeakHours }) {
  const max = Math.max(1, ...peak.heatmap.map((c) => c.order_count));
  const days = peak.by_day_of_week.map((d) => d.day);
  const cell = (day: number, hour: number) =>
    peak.heatmap.find((c) => c.day_of_week === day && c.hour === hour)?.order_count ?? 0;
  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5">
      <h2 className="font-semibold text-slate-900 mb-1">Peak hours (last 30 days)</h2>
      <p className="text-xs text-slate-500 mb-4">Orders by day of week and hour. Darker = busier.</p>
      <div className="overflow-x-auto">
        <table className="text-[11px] border-separate border-spacing-0.5">
          <thead>
            <tr>
              <th />
              {Array.from({ length: 24 }, (_, h) => (
                <th key={h} className="font-normal text-slate-500 w-7">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((d, i) => (
              <tr key={d}>
                <td className="pr-2 text-slate-600">{d}</td>
                {Array.from({ length: 24 }, (_, h) => {
                  const n = cell(i + 1, h);
                  return (
                    <td
                      key={h}
                      title={`${d} ${h}:00 — ${n} orders`}
                      className="h-6 w-7 rounded text-center"
                      style={{
                        backgroundColor:
                          n === 0 ? "#f1f5f9" : `rgba(234, 88, 12, ${0.15 + 0.85 * (n / max)})`,
                        color: n / max > 0.5 ? "#fff" : "#475569",
                      }}
                    >
                      {n || ""}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</div>
      <div className="text-xl font-bold mt-1 text-slate-900">{value}</div>
    </div>
  );
}
