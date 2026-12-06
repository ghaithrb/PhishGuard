"use client";

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const colors = ["#3bc681", "#f2ad4d", "#ec626d"];

export function DashboardCharts({ activity = [], distribution = [], mode }: {
  activity?: Array<{ date: string; safe: number; suspicious: number; phishing: number }>;
  distribution?: number[];
  mode: "activity" | "distribution";
}) {
  const data = [
    { name: "Safe", value: distribution[0] || 0 },
    { name: "Suspicious", value: distribution[1] || 0 },
    { name: "Phishing", value: distribution[2] || 0 },
  ].filter((item) => item.value > 0);
  if (mode === "distribution") return data.length ? <div className="chart-wrap"><div className="chart-visual" role="img" aria-label={data.map((item) => `${item.name}: ${item.value}`).join(", ")}><ResponsiveContainer width="100%" height={190}><PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius={58} outerRadius={79} paddingAngle={3}>{data.map((item) => <Cell key={item.name} fill={colors[["Safe", "Suspicious", "Phishing"].indexOf(item.name)]} />)}</Pie><Tooltip contentStyle={{ background: "#111827", border: "1px solid #2a3445", borderRadius: 8 }} /></PieChart></ResponsiveContainer></div><div className="distribution-legend">{["Safe", "Suspicious", "Phishing"].map((name, index) => <span key={name}><i className="legend-dot" style={{ background: colors[index] }} />{name}<b>{distribution[index] || 0}</b></span>)}</div></div> : <div className="distribution-empty"><div className="empty-donut"><span>—</span></div><b>No saved scans</b><p>Verdict distribution appears after analysis results are saved.</p></div>;
  if (!activity.length || activity.every((item) => !item.safe && !item.suspicious && !item.phishing)) return <div className="chart-empty-content"><span className="chart-empty-icon">—</span><b>No activity to show</b><p>Activity trends appear after your first saved scan.</p></div>;
  const sparse = activity.filter((_, index) => index % 5 === 0 || index === activity.length - 1);
  return <div className="chart-visual chart-bars" role="img" aria-label={`Activity over ${activity.length} days`}><ResponsiveContainer width="100%" height={210}><BarChart data={activity} margin={{ top: 8, right: 8, left: -22, bottom: 2 }}><CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} /><XAxis dataKey="date" ticks={sparse.map((item) => item.date)} tickFormatter={(value: string) => value.slice(5)} tick={{ fill: "#728097", fontSize: 10 }} axisLine={false} tickLine={false} /><YAxis allowDecimals={false} tick={{ fill: "#728097", fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ background: "#111827", border: "1px solid #2a3445", borderRadius: 8 }} /><Bar dataKey="safe" stackId="a" fill={colors[0]} name="Safe" /><Bar dataKey="suspicious" stackId="a" fill={colors[1]} name="Suspicious" /><Bar dataKey="phishing" stackId="a" fill={colors[2]} name="Phishing" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div>;
}

