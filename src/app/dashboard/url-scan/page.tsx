import type { Metadata } from "next";
import { UrlScanner } from "@/components/url-scanner";

export const metadata: Metadata = { title: "URL scanner" };
export default function UrlScanPage() {
  return <div className="feature-page"><div className="feature-heading"><div className="page-eyebrow">WORKSPACE / URL INSPECTION</div><h1>Inspect a <span className="title-keyword">link safely.</span></h1><p>Review URL patterns and optional reputation data without visiting the destination.</p></div><UrlScanner /></div>;
}

