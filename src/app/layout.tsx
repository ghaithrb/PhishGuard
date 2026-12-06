import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "PhishGuard — Intelligent Email Threat Detection",
    template: "%s | PhishGuard",
  },
  description:
    "Analyze suspicious emails, inspect URLs, and understand potential threats with explainable security analysis.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
