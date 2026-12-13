/**
 * Lightweight token & two-agent cost-savings estimator.
 * Uses a deterministic BPE-like tokenizer heuristic (zero dependencies)
 * to benchmark verbose vs compact validation payloads and compare
 * single-agent vs two-agent (Engineer + Operator) economics.
 */

export function estimateTokens(text) {
  if (!text) return 0;
  const str = String(text).trim();
  if (!str) return 0;
  // Approximate o200k_base behavior on structured telemetry & English text:
  // numbers, delimiters, and words split into subword chunks.
  const chunks = str.match(/[A-Za-z]+|\d{1,3}|[^\sA-Za-z0-9]/g) || [];
  // Short single words like "PASS" are 1 token.
  if (chunks.length === 1 && str.length <= 12) return 1;
  return chunks.length;
}

export function computeReductionStats(verboseText, compactText) {
  const verboseTokens = estimateTokens(verboseText);
  const compactTokens = estimateTokens(compactText);
  const reductionPct =
    verboseTokens > 0 ? Number((((verboseTokens - compactTokens) / verboseTokens) * 100).toFixed(2)) : 0;
  return {
    verboseChars: verboseText.length,
    compactChars: compactText.length,
    verboseTokens,
    compactTokens,
    reductionPct
  };
}

/**
 * Computes illustrative relative credit savings of splitting browser/UI execution
 * from a high-reasoning Engineer model onto a cheaper visual Operator model.
 */
export function estimateTwoAgentSavings({
  engineerTokens = 45000,
  browserTokens = 55000,
  browserTokenMultiplier = 1.0,
  engineerRelativeCost = 1.0,
  operatorRelativeCost = 0.125,
  handoffOverheadTokens = 1500
} = {}) {
  const singleAgentUnits = (engineerTokens + browserTokens) * engineerRelativeCost;
  const effectiveBrowserTokens = browserTokens * browserTokenMultiplier;
  const twoAgentUnits =
    (engineerTokens + handoffOverheadTokens * 0.5) * engineerRelativeCost +
    (effectiveBrowserTokens + handoffOverheadTokens * 0.5) * operatorRelativeCost;

  const relativeCostPct = Number(((twoAgentUnits / singleAgentUnits) * 100).toFixed(2));
  const savingsPct = Number((100 - relativeCostPct).toFixed(2));

  return {
    singleAgentUnits: Number(singleAgentUnits.toFixed(2)),
    twoAgentUnits: Number(twoAgentUnits.toFixed(2)),
    relativeCostPct,
    savingsPct
  };
}
