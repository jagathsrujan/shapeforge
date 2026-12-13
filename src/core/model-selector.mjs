/**
 * Cost-per-performance model selector for Agent 2 (Execution Layer / CAD Operator).
 *
 * Design rules:
 *  1. Agent 1 (CAD Engineer) is ALWAYS left to the user (default: "user_choice" /
 *     inherit active session model) so installing cad-agent-bridge never causes
 *     model conflicts or overrides the user's preferred engineering model.
 *  2. Agent 2 (Execution Layer / CAD Operator) is selected dynamically from the
 *     models ACTUALLY available in the user's harness & chosen lab, using
 *     live web-researched pricing (input/cached/output per 1M tokens) and
 *     vision/computer-use/reliability performance metrics.
 */

export const DEFAULT_OPERATOR_TOKEN_MIX = {
  // Typical visual browser-operator session: mostly screenshot/DOM input + cached context, short JSON output
  inputWeight: 0.65,
  cachedInputWeight: 0.25,
  outputWeight: 0.10
};

/**
 * Computes blended USD cost per 1M tokens for an Execution Layer (Operator) workload.
 */
export function computeBlendedCostPer1M(candidate, mix = DEFAULT_OPERATOR_TOKEN_MIX) {
  const input = Number(candidate.inputCostPer1M ?? 0);
  const output = Number(candidate.outputCostPer1M ?? 0);
  const cached =
    candidate.cachedInputCostPer1M !== undefined && candidate.cachedInputCostPer1M !== null
      ? Number(candidate.cachedInputCostPer1M)
      : input * 0.25;

  if ([input, cached, output].some((n) => !Number.isFinite(n) || n < 0)) {
    throw new Error(`Invalid pricing values for model "${candidate.id}"`);
  }

  return Number(
    (input * mix.inputWeight + cached * mix.cachedInputWeight + output * mix.outputWeight).toFixed(4)
  );
}

/**
 * Computes normalized Operator capability score (0..100) emphasizing browser/UI
 * vision accuracy, computer-use tool reliability, and interactive speed.
 */
export function computeOperatorPerformanceScore(candidate, mode = 'supervised_browser_operator') {
  const vision = clampScore(candidate.visionScore ?? candidate.multimodalScore ?? 50);
  const computerUse = clampScore(candidate.computerUseScore ?? candidate.agenticUiScore ?? vision);
  const speed = clampScore(candidate.speedScore ?? 70);
  const reliability = clampScore(candidate.reliabilityScore ?? computerUse);

  if (mode === 'supervised_browser_operator') {
    // Visual browser execution weights computer-use & vision highest
    return Number((computerUse * 0.42 + vision * 0.28 + reliability * 0.18 + speed * 0.12).toFixed(2));
  }
  // Assisted manual / CLI-only execution weights speed & reliability
  return Number((reliability * 0.45 + speed * 0.35 + computerUse * 0.20).toFixed(2));
}

function clampScore(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 50;
  return Math.max(0, Math.min(100, n));
}

/**
 * Ranks available candidate models for the Execution Layer (Agent 2 — CAD Operator)
 * by cost-per-performance while filtering out unavailable or incompatible models.
 *
 * Each candidate object:
 * {
 *   id: "model-id",
 *   displayName: "Human Name",
 *   lab: "openai" | "google" | "anthropic" | "xai" | "local" | ...,
 *   availableInHarness: true,
 *   supportsVision: true,
 *   supportsComputerUse: true,
 *   inputCostPer1M: 0.30,
 *   cachedInputCostPer1M: 0.03,
 *   outputCostPer1M: 1.50,
 *   visionScore: 86,         // 0-100 from live web benchmark research
 *   computerUseScore: 88,    // 0-100 from live web benchmark research
 *   speedScore: 90,          // 0-100
 *   reliabilityScore: 85,    // 0-100
 *   reasoningEffortDefault: "low",
 *   reasoningEffortEscalate: "medium",
 *   sourceUrl: "https://..."
 * }
 */
export function selectOperatorModel(candidates, options = {}) {
  if (!Array.isArray(candidates) || candidates.length === 0) {
    throw new Error('At least one candidate model is required for selectOperatorModel()');
  }

  const mode = options.mode || 'supervised_browser_operator';
  const preferredLabs = options.lab
    ? String(options.lab)
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s && s !== 'any' && s !== 'all')
    : [];
  const maxBlendedCostPer1M =
    options.maxBlendedCostPer1M !== undefined && options.maxBlendedCostPer1M !== null
      ? Number(options.maxBlendedCostPer1M)
      : null;
  const minPerformanceScore =
    options.minPerformanceScore !== undefined && options.minPerformanceScore !== null
      ? Number(options.minPerformanceScore)
      : mode === 'supervised_browser_operator'
        ? 60
        : 40;

  const excluded = [];
  const eligible = [];

  for (const raw of candidates) {
    if (!raw || !raw.id) {
      excluded.push({ id: '(unnamed)', reason: 'Missing model id' });
      continue;
    }

    const lab = String(raw.lab || 'unknown').toLowerCase();

    // 1. Must be available in the user's harness (prevents model conflicts!)
    if (raw.availableInHarness === false) {
      excluded.push({ id: raw.id, lab, reason: 'Not available in active harness' });
      continue;
    }

    // 2. Lab filter if user specified a preferred lab
    if (preferredLabs.length > 0 && !preferredLabs.includes(lab)) {
      excluded.push({
        id: raw.id,
        lab,
        reason: `Lab "${lab}" does not match user-selected lab(s): ${preferredLabs.join(', ')}`
      });
      continue;
    }

    // 3. Visual/browser capability check for browser operator mode
    if (mode === 'supervised_browser_operator' && raw.supportsVision === false) {
      excluded.push({
        id: raw.id,
        lab,
        reason: 'Model lacks vision/multimodal support required for visual browser execution'
      });
      continue;
    }

    const blendedCostPer1M = computeBlendedCostPer1M(raw);
    const performanceScore = computeOperatorPerformanceScore(raw, mode);

    if (maxBlendedCostPer1M !== null && blendedCostPer1M > maxBlendedCostPer1M) {
      excluded.push({
        id: raw.id,
        lab,
        reason: `Blended cost $${blendedCostPer1M}/1M exceeds budget cap $${maxBlendedCostPer1M}/1M`
      });
      continue;
    }

    if (performanceScore < minPerformanceScore) {
      excluded.push({
        id: raw.id,
        lab,
        reason: `Operator performance score ${performanceScore} below threshold ${minPerformanceScore}`
      });
      continue;
    }

    // Cost-per-performance value score:
    // Reward high performance squared (so tiny ultra-weak models don't win just by being $0.01)
    // divided by smoothed blended cost (floor $0.15/1M so $0 local or ultra-cheap models still compare cleanly on quality).
    const effectiveCostFloor = Math.max(blendedCostPer1M, 0.15);
    const costPerPerf = Number((blendedCostPer1M / Math.max(performanceScore, 1)).toFixed(6));
    const valueScore = Number((((performanceScore * performanceScore) / 100) / Math.pow(effectiveCostFloor, 0.55)).toFixed(2));

    eligible.push({
      id: raw.id,
      displayName: raw.displayName || raw.id,
      lab,
      supportsVision: raw.supportsVision !== false,
      supportsComputerUse: Boolean(raw.supportsComputerUse),
      inputCostPer1M: Number(raw.inputCostPer1M ?? 0),
      cachedInputCostPer1M:
        raw.cachedInputCostPer1M !== undefined
          ? Number(raw.cachedInputCostPer1M)
          : Number(((raw.inputCostPer1M ?? 0) * 0.25).toFixed(4)),
      outputCostPer1M: Number(raw.outputCostPer1M ?? 0),
      blendedCostPer1M,
      performanceScore,
      costPerPerformancePoint: costPerPerf,
      valueScore,
      reasoningEffortDefault: raw.reasoningEffortDefault || 'low',
      reasoningEffortEscalate: raw.reasoningEffortEscalate || 'medium',
      sourceUrl: raw.sourceUrl || null,
      notes: raw.notes || null
    });
  }

  eligible.sort(
    (a, b) =>
      b.valueScore - a.valueScore ||
      b.performanceScore - a.performanceScore ||
      a.blendedCostPer1M - b.blendedCostPer1M
  );

  const selected = eligible[0] || null;
  const fallback = eligible[1] || null;

  return {
    schema: 'cad-agent-operator-selection/v1',
    selectedAt: new Date().toISOString(),
    mode,
    preferredLabs: preferredLabs.length > 0 ? preferredLabs : ['any'],
    engineerPolicy: {
      mode: 'user_configured',
      model: options.engineerModel || 'user_choice',
      note: 'CAD Engineer (Agent 1) is intentionally left to the user so installation never overrides or conflicts with your active session model.'
    },
    selectedOperator: selected,
    fallbackOperator: fallback,
    rankedCandidates: eligible,
    excludedCandidates: excluded,
    rationale: selected
      ? `Selected "${selected.id}" (${selected.lab}) for Execution Layer: performance=${selected.performanceScore}/100, blendedCost=$${selected.blendedCostPer1M}/1M tokens, valueScore=${selected.valueScore} (best cost-per-performance among ${eligible.length} eligible harness-available models).`
      : `No eligible Execution Layer model matched constraints (${excluded.length} excluded). Recommend assisted_manual mode or relaxing lab/budget filters.`
  };
}

/**
 * Builds the canonical conflict-free cad-agent-bridge.config.json object.
 */
export function buildBridgeConfig({
  harness = 'generic',
  browserMode = 'assisted_manual',
  preferredLabs = ['any'],
  engineerModel = 'user_choice',
  engineerReasoning = 'user_choice',
  operatorSelection = null,
  operatorModelOverride = null,
  operatorLabOverride = null,
  operatorReasoningDefault = 'low',
  operatorReasoningEscalate = 'medium',
  pricingResearchedAt = null
} = {}) {
  const chosenOp = operatorSelection?.selectedOperator || null;
  const fallbackOp = operatorSelection?.fallbackOperator || null;

  const operatorModel = operatorModelOverride || chosenOp?.id || (browserMode === 'assisted_manual' ? 'none' : 'harness_default_fast');
  const operatorLab = operatorLabOverride || chosenOp?.lab || (preferredLabs[0] || 'any');

  return {
    schema: 'cad-agent-config/v1',
    updatedAt: new Date().toISOString(),
    harness,
    executionMode: browserMode,
    preferredLabs: Array.isArray(preferredLabs) ? preferredLabs : [preferredLabs],
    engineer: {
      configuredBy: engineerModel === 'user_choice' ? 'user_session' : 'user_explicit',
      model: engineerModel,
      reasoning: engineerReasoning,
      note: 'User-controlled CAD Engineer model. Change anytime without affecting the execution layer.'
    },
    operator: {
      model: operatorModel,
      displayName: chosenOp?.displayName || operatorModel,
      lab: operatorLab,
      fallbackModel: fallbackOp?.id || null,
      reasoningDefault: chosenOp?.reasoningEffortDefault || operatorReasoningDefault,
      reasoningEscalate: chosenOp?.reasoningEffortEscalate || operatorReasoningEscalate,
      selectionMethod: operatorSelection ? 'live_web_cost_performance_scored' : 'manual_or_default',
      pricingResearchedAt: pricingResearchedAt || operatorSelection?.selectedAt || null,
      metrics: chosenOp
        ? {
            blendedCostPer1M: chosenOp.blendedCostPer1M,
            inputCostPer1M: chosenOp.inputCostPer1M,
            cachedInputCostPer1M: chosenOp.cachedInputCostPer1M,
            outputCostPer1M: chosenOp.outputCostPer1M,
            performanceScore: chosenOp.performanceScore,
            valueScore: chosenOp.valueScore,
            sourceUrl: chosenOp.sourceUrl
          }
        : null,
      rationale: operatorSelection?.rationale || null
    }
  };
}
