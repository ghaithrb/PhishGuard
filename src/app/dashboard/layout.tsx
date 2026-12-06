import { WorkspaceShell } from "@/components/workspace-shell";
import { getCurrentUser } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default async function DashboardLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  return <WorkspaceShell userEmail={user?.email} configured={isSupabaseConfigured()}>{children}</WorkspaceShell>;
}
