import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function recordAudit(userId: string, action: string, resourceType?: string, resourceId?: string) {
  const admin = createSupabaseAdminClient();
  if (!admin) return;
  await admin.from("audit_logs").insert({ user_id: userId, action, resource_type: resourceType || null, resource_id: resourceId || null });
}
