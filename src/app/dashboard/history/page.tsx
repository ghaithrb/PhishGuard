import type { Metadata } from "next";
import { HistoryList } from "@/components/history-list";

export const metadata: Metadata = { title: "Analysis history" };
export default function HistoryPage() {
  return <div className="feature-page"><div className="feature-heading"><div className="page-eyebrow">WORKSPACE / HISTORY</div><h1>Your analysis history.</h1><p>Search, filter, review, or remove results saved to your account.</p></div><HistoryList /></div>;
}

