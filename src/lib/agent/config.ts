import "server-only";

/* Assistant configuration from the environment (kept apart from run.ts so pages don't load the SDK). */

export const agentConfigured = () => !!process.env.ANTHROPIC_API_KEY?.trim();
export const agentModel = () => process.env.AGENT_MODEL?.trim() || "claude-opus-5-5";
export const agentMaxBudgetUsd = () => {
  const n = Number(process.env.AGENT_MAX_BUDGET_USD ?? 1);
  return Number.isFinite(n) && n > 0 ? n : 1;
};
