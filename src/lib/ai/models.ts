// Direct port of the ## Model Routing table in ~/.claude/CLAUDE.md — see 09-RESEARCH.md / D-03
export const MODEL_ROUTES: Record<TaskType, ModelRoute> = {
  categorize_transactions_or_nl_lookup: { model: 'claude-haiku-5-5', effort: 'low' },
  monthly_summaries_or_budget_analysis: { model: 'claude-sonnet-5-5', effort: 'medium' },
  complex_budget_reasoning_or_financial_analysis: { model: 'claude-opus-5-5', effort: 'high' },
  financial_audit_or_deep_reasoning: { model: 'claude-opus-5-5', effort: 'xhigh' },
  ui_generation_or_frontend_design: { model: 'claude-opus-5-5', effort: 'high' },
}

export type TaskType =
  | 'categorize_transactions_or_nl_lookup'
  | 'monthly_summaries_or_budget_analysis'
  | 'complex_budget_reasoning_or_financial_analysis'
  | 'financial_audit_or_deep_reasoning'
  | 'ui_generation_or_frontend_design'

export interface ModelRoute {
  model: string
  effort: 'low' | 'medium' | 'high' | 'xhigh'
}

export function lookupModel(taskType: TaskType): ModelRoute | undefined {
  return Object.prototype.hasOwnProperty.call(MODEL_ROUTES, taskType)
    ? MODEL_ROUTES[taskType]
    : undefined
}
