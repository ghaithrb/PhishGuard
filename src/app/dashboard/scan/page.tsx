import type { Metadata } from "next";
import { EmailScanner } from "@/components/email-scanner";

export const metadata: Metadata = { title: "Email scanner" };
export default function EmailScanPage() {
  return <div className="feature-page"><div className="feature-heading"><div className="page-eyebrow">WORKSPACE / EMAIL ANALYSIS</div><h1>Inspect a <span className="title-keyword">suspicious email.</span></h1><p>Review message evidence and identify patterns before taking action.</p></div><EmailScanner /></div>;
}

