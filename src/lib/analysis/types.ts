export type Verdict = "SAFE" | "SUSPICIOUS" | "PHISHING";
export type Severity = "info" | "low" | "medium" | "high" | "critical";
export type AnalysisCategory = "url" | "authentication" | "sender" | "ml" | "content" | "reputation";

export interface Finding {
  id: string;
  category: AnalysisCategory;
  severity: Severity;
  title: string;
  description: string;
  evidence: string;
  recommendation: string;
  risk: number;
}

export interface CategorySignal {
  category: AnalysisCategory;
  available: boolean;
  risk: number;
  note: string;
}

export interface AnalysisInput {
  sender?: string;
  recipient?: string;
  replyTo?: string;
  subject?: string;
  body: string;
  headers?: Record<string, string>;
}

export interface UrlInspection {
  original: string;
  normalized: string | null;
  hostname: string | null;
  findings: Finding[];
  isPublicHttpUrl: boolean;
}

export interface AnalysisResult {
  verdict: Verdict;
  riskScore: number;
  coveragePercent: number;
  scoreIsProbability: false;
  summary: string;
  findings: Finding[];
  categories: CategorySignal[];
  urls: UrlInspection[];
  ml: { available: boolean; label: "phishing" | "legitimate" | null; confidence: number | null; modelVersion: string | null };
  providerResults?: Array<{ provider: string; verdict: "malicious" | "clean" | "unknown" | "error"; attribution: string; detail: string }>;
  recommendations: string[];
  createdAt: string;
}

