import type { FormState } from "@/components/admin/types";

export type ImportReportView = { source: "supabase" | "file"; fetched: number; created: number; updated: number; skipped: number; covers: number; errors: string[] };
export type ImportState = FormState & { report?: ImportReportView };
