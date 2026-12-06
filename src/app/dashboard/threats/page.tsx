import type { Metadata } from "next";
import { ThreatsList } from "@/components/threats-list";

export const metadata: Metadata = { title: "Threat intelligence" };
export default function ThreatsPage() {
  return <div className="feature-page"><div className="feature-heading"><div className="page-eyebrow">WORKSPACE / INTELLIGENCE</div><h1>Threat indicators.</h1><p>Review URLs you have scanned and the attributed reputation results returned for them.</p></div><ThreatsList /></div>;
}

