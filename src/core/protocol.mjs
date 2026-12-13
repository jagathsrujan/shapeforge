/**
 * Compact JSON handoff protocol & strict operational safeguards
 * between Agent 1 (CAD Engineer) and Agent 2 (CAD Operator).
 *
 * Enforces:
 *  - Explicit target verification (documentUrl, workspaceId, featureStudio)
 *  - Revision ID coupling (rejects stale regeneration outputs)
 *  - Regeneration completion confirmation
 *  - Engineering immutability (SHA-256 fingerprint of design.json & model.fs)
 *  - Consecutive identical error circuit-breaker (escalates to Engineer)
 */

import crypto from 'node:crypto';

export const ALLOWED_ACTIONS = [
  'create_feature_studio',
  'update_feature',
  'apply_parameters',
  'verify_only',
  'capture_views'
];

export const EXECUTION_MODES = [
  'assisted_manual',
  'supervised_browser_operator',
  'local_engine'
];

export function sha256(content) {
  return crypto.createHash('sha256').update(String(content), 'utf8').digest('hex');
}

export function createExecutionPacket({
  revision,
  action = 'update_feature',
  mode = 'assisted_manual',
  source = 'model.fs',
  verify = true,
  views = ['isometric'],
  target = {},
  designHash,
  modelHash,
  operatorReasoning = 'low',
  maxConsecutiveIdenticalFailures = 2
}) {
  if (!Number.isInteger(revision) || revision < 1) {
    throw new Error(`revision must be a positive integer (got ${revision})`);
  }
  if (!ALLOWED_ACTIONS.includes(action)) {
    throw new Error(`Invalid action "${action}". Allowed: ${ALLOWED_ACTIONS.join(', ')}`);
  }
  if (!EXECUTION_MODES.includes(mode)) {
    throw new Error(`Invalid mode "${mode}". Allowed: ${EXECUTION_MODES.join(', ')}`);
  }

  return {
    protocol: 'shapeforge-handoff/v1',
    revision,
    action,
    mode,
    source,
    verify: Boolean(verify),
    views: Array.isArray(views) ? views : ['isometric'],
    operatorReasoning,
    createdAt: new Date().toISOString(),
    target: {
      documentUrl: target.documentUrl || null,
      workspaceId: target.workspaceId || null,
      featureStudioName: target.featureStudioName || 'Feature Studio 1',
      partStudioName: target.partStudioName || 'Part Studio 1'
    },
    safeguards: {
      verifyTargetBeforeEdit: true,
      requireRegenerationComplete: true,
      forbidOperatorDimensionEdits: true,
      preserveFullErrorsAndWarnings: true,
      maxConsecutiveIdenticalFailures,
      designSha256: designHash,
      modelSha256: modelHash
    }
  };
}

export function verifyOperatorResult({
  executionPacket,
  operatorResult,
  currentDesignHash,
  currentModelHash,
  priorErrorSignatures = []
}) {
  const violations = [];

  if (!executionPacket) {
    violations.push('Missing execution.json handoff packet');
    return { accepted: false, escalateToEngineer: true, violations };
  }

  // Safeguard 1: Revision ID match (prevents stale regeneration reporting)
  if (Number(operatorResult.revision) !== Number(executionPacket.revision)) {
    violations.push(
      `Stale or mismatched revision: operator reported rev ${operatorResult.revision}, expected rev ${executionPacket.revision}`
    );
  }

  // Safeguard 2: Target verification
  if (executionPacket.safeguards?.verifyTargetBeforeEdit && operatorResult.targetVerified === false) {
    violations.push('Operator failed to verify target document/workspace/Feature Studio before edit');
  }

  // Safeguard 3: Regeneration completion check
  if (
    executionPacket.safeguards?.requireRegenerationComplete &&
    operatorResult.regenerationComplete === false
  ) {
    violations.push('Onshape regeneration did not finish before collecting results');
  }

  // Safeguard 4: Operator MUST NOT independently alter engineering files
  if (executionPacket.safeguards?.forbidOperatorDimensionEdits) {
    if (
      executionPacket.safeguards.designSha256 &&
      currentDesignHash &&
      executionPacket.safeguards.designSha256 !== currentDesignHash
    ) {
      violations.push('Safeguard violation: design.json was modified during operator execution');
    }
    if (
      executionPacket.safeguards.modelSha256 &&
      currentModelHash &&
      executionPacket.safeguards.modelSha256 !== currentModelHash
    ) {
      violations.push('Safeguard violation: model.fs was modified during operator execution');
    }
  }

  // Safeguard 5: Repeated identical failure circuit-breaker
  let escalateToEngineer = violations.length > 0;
  let repeatedFailureDetected = false;
  const currentErrors = Array.isArray(operatorResult.errorMessages)
    ? operatorResult.errorMessages.filter(Boolean)
    : [];

  if (currentErrors.length > 0) {
    const signature = sha256(currentErrors.join('|'));
    const limit = executionPacket.safeguards?.maxConsecutiveIdenticalFailures || 2;
    let streak = 1;
    for (let i = priorErrorSignatures.length - 1; i >= 0; i -= 1) {
      if (priorErrorSignatures[i] === signature) streak += 1;
      else break;
    }
    if (streak >= limit) {
      repeatedFailureDetected = true;
      escalateToEngineer = true;
    }
  }

  // Escalate if operator flagged ambiguous UI / status or non-PASS
  if (operatorResult.status && operatorResult.status !== 'PASS') {
    escalateToEngineer = true;
  }

  return {
    accepted: violations.length === 0,
    escalateToEngineer,
    repeatedFailureDetected,
    violations
  };
}
