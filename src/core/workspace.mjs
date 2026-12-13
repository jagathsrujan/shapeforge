/**
 * Shared CAD-Project directory manager.
 * Layout:
 *   CAD-Project/
 *   ├── requirements.md
 *   ├── design.json
 *   ├── model.fs
 *   ├── execution.json
 *   ├── measurements.json
 *   ├── validation.json
 *   ├── errors.log
 *   ├── screenshots/
 *   └── revisions/
 *       ├── v001/
 *       └── v002/
 */

import fs from 'node:fs';
import path from 'node:path';
import { getTemplate, applyParameterPatch } from '../templates/index.mjs';
import { createExecutionPacket, sha256, verifyOperatorResult } from './protocol.mjs';
import { parseTelemetry } from './telemetry.mjs';
import { validateMeasurements } from './validator.mjs';

export function resolveProjectPaths(projectDir) {
  const root = path.resolve(projectDir);
  return {
    root,
    requirements: path.join(root, 'requirements.md'),
    design: path.join(root, 'design.json'),
    model: path.join(root, 'model.fs'),
    execution: path.join(root, 'execution.json'),
    measurements: path.join(root, 'measurements.json'),
    validation: path.join(root, 'validation.json'),
    errorsLog: path.join(root, 'errors.log'),
    lockFile: path.join(root, '.operator.lock'),
    screenshotsDir: path.join(root, 'screenshots'),
    revisionsDir: path.join(root, 'revisions')
  };
}

function writeJson(filePath, obj) {
  fs.writeFileSync(filePath, `${JSON.stringify(obj, null, 2)}\n`, 'utf8');
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function formatRevisionTag(rev) {
  return `v${String(rev).padStart(3, '0')}`;
}

export function initProject(projectDir, options = {}) {
  const paths = resolveProjectPaths(projectDir);
  const templateId = options.template || 'mounting-plate';
  const engine = options.engine || 'onshape';
  const tpl = getTemplate(templateId);

  fs.mkdirSync(paths.root, { recursive: true });
  fs.mkdirSync(paths.screenshotsDir, { recursive: true });
  fs.mkdirSync(paths.revisionsDir, { recursive: true });

  const initialParams = tpl.normalize(options.parameters || {});
  const validation = tpl.validate(initialParams);

  const design = {
    schema: 'shapeforge-design/v1',
    projectName: options.projectName || path.basename(paths.root),
    engine,
    template: templateId,
    revision: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    target: {
      documentUrl: options.documentUrl || null,
      workspaceId: options.workspaceId || null,
      featureStudioName: options.featureStudioName || 'Feature Studio 1',
      partStudioName: options.partStudioName || 'Part Studio 1'
    },
    parameters: validation.params,
    analyticalValidation: {
      valid: validation.valid,
      errors: validation.errors
    },
    expectedGeometry: validation.metrics
  };

  if (!fs.existsSync(paths.requirements) || options.force) {
    const reqText =
      options.requirements ||
      `# CAD Requirements — ${design.projectName}\n\n` +
        `- **Engine:** ${engine}\n` +
        `- **Template:** ${templateId}\n` +
        `- **API Quota Policy:** 0 metered Onshape REST/MCP calls during design & validation\n` +
        `- **Tolerance:** ±${validation.params.toleranceMm ?? 0.05} mm linear, ±${validation.params.volumeTolerancePct ?? 0.5}% volume\n`;
    fs.writeFileSync(paths.requirements, reqText, 'utf8');
  }

  writeJson(paths.design, design);
  const fsCode = tpl.generateFeatureScript(design.parameters);
  fs.writeFileSync(paths.model, fsCode, 'utf8');
  if (!fs.existsSync(paths.errorsLog)) {
    fs.writeFileSync(paths.errorsLog, '', 'utf8');
  }

  snapshotRevision(projectDir, design, fsCode);
  return { paths, design, modelPath: paths.model };
}

export function snapshotRevision(projectDir, design, fsCode) {
  const paths = resolveProjectPaths(projectDir);
  const revDir = path.join(paths.revisionsDir, formatRevisionTag(design.revision));
  fs.mkdirSync(revDir, { recursive: true });
  writeJson(path.join(revDir, 'design.json'), design);
  if (fsCode) {
    fs.writeFileSync(path.join(revDir, 'model.fs'), fsCode, 'utf8');
  }
  return revDir;
}

export function patchProjectDesign(projectDir, patchObj) {
  const paths = resolveProjectPaths(projectDir);
  const current = readJson(paths.design);
  const updated = applyParameterPatch(current, patchObj);
  writeJson(paths.design, updated);

  const tpl = getTemplate(updated.template);
  const fsCode = tpl.generateFeatureScript(updated.parameters);
  fs.writeFileSync(paths.model, fsCode, 'utf8');
  snapshotRevision(projectDir, updated, fsCode);

  return {
    design: updated,
    compactToken: updated.analyticalValidation.valid
      ? `READY rev=${updated.revision} ${updated.parameters.partId}`
      : `FAIL ${updated.analyticalValidation.errors[0]}`
  };
}

export function generateProjectModel(projectDir) {
  const paths = resolveProjectPaths(projectDir);
  const design = readJson(paths.design);
  const tpl = getTemplate(design.template);
  const check = tpl.validate(design.parameters);
  const fsCode = tpl.generateFeatureScript(check.params);
  fs.writeFileSync(paths.model, fsCode, 'utf8');
  snapshotRevision(projectDir, design, fsCode);
  return {
    modelPath: paths.model,
    revision: design.revision,
    valid: check.valid,
    errors: check.errors,
    bytes: Buffer.byteLength(fsCode, 'utf8')
  };
}

export function acquireOperatorLock(projectDir, owner = 'cad-operator') {
  const paths = resolveProjectPaths(projectDir);
  if (fs.existsSync(paths.lockFile)) {
    const existing = readJson(paths.lockFile);
    throw new Error(
      `Concurrent browser edit blocked: lock held by "${existing.owner}" since ${existing.acquiredAt} (rev ${existing.revision})`
    );
  }
  const design = fs.existsSync(paths.design) ? readJson(paths.design) : { revision: 0 };
  const lockData = {
    owner,
    pid: process.pid,
    revision: design.revision,
    acquiredAt: new Date().toISOString()
  };
  writeJson(paths.lockFile, lockData);
  return lockData;
}

export function releaseOperatorLock(projectDir) {
  const paths = resolveProjectPaths(projectDir);
  if (fs.existsSync(paths.lockFile)) {
    fs.unlinkSync(paths.lockFile);
    return true;
  }
  return false;
}

export function createProjectHandoff(projectDir, options = {}) {
  const paths = resolveProjectPaths(projectDir);
  const design = readJson(paths.design);
  const designRaw = fs.readFileSync(paths.design, 'utf8');
  const modelRaw = fs.readFileSync(paths.model, 'utf8');

  const packet = createExecutionPacket({
    revision: design.revision,
    action: options.action || 'update_feature',
    mode: options.mode || 'assisted_manual',
    source: 'model.fs',
    verify: options.verify !== false,
    views: options.views || ['isometric'],
    target: { ...(design.target || {}), ...(options.target || {}) },
    designHash: sha256(designRaw),
    modelHash: sha256(modelRaw),
    operatorReasoning: options.operatorReasoning || 'low'
  });

  writeJson(paths.execution, packet);
  const revDir = path.join(paths.revisionsDir, formatRevisionTag(design.revision));
  if (fs.existsSync(revDir)) {
    writeJson(path.join(revDir, 'execution.json'), packet);
  }
  return packet;
}

export function readPriorErrorSignatures(projectDir) {
  const paths = resolveProjectPaths(projectDir);
  if (!fs.existsSync(paths.errorsLog)) return [];
  const lines = fs.readFileSync(paths.errorsLog, 'utf8').split(/\r?\n/).filter(Boolean);
  const sigs = [];
  for (const line of lines) {
    const match = line.match(/sig=([a-f0-9]{64})/);
    if (match) sigs.push(match[1]);
  }
  return sigs;
}

export function appendErrorsLog(projectDir, revision, messages) {
  if (!messages || messages.length === 0) return;
  const paths = resolveProjectPaths(projectDir);
  const sig = sha256(messages.join('|'));
  const entry = `[${new Date().toISOString()}] rev=${revision} sig=${sig} ${messages.join(' | ')}\n`;
  fs.appendFileSync(paths.errorsLog, entry, 'utf8');
}

export function recordOperatorResult(projectDir, {
  revision,
  telemetryText = null,
  targetVerified = true,
  regenerationComplete = true,
  errorMessages = [],
  warnings = [],
  views = []
}) {
  const paths = resolveProjectPaths(projectDir);
  const design = readJson(paths.design);
  const executionPacket = fs.existsSync(paths.execution) ? readJson(paths.execution) : null;
  const currentDesignHash = sha256(fs.readFileSync(paths.design, 'utf8'));
  const currentModelHash = sha256(fs.readFileSync(paths.model, 'utf8'));
  const priorSigs = readPriorErrorSignatures(projectDir);

  let parsedMeasurement = null;
  let validation = null;
  const allErrors = [...errorMessages];

  if (telemetryText) {
    try {
      parsedMeasurement = parseTelemetry(telemetryText);
      writeJson(paths.measurements, parsedMeasurement);
      validation = validateMeasurements(design, parsedMeasurement);
      writeJson(paths.validation, validation);
      if (!validation.passed) {
        allErrors.push(...validation.failures);
      }
    } catch (err) {
      allErrors.push(`Telemetry parse failed: ${err.message}`);
    }
  }

  const derivedStatus =
    allErrors.length === 0 && validation?.passed ? 'PASS' : 'FAIL';

  const safeguardCheck = executionPacket
    ? verifyOperatorResult({
        executionPacket,
        operatorResult: {
          revision: revision ?? design.revision,
          status: derivedStatus,
          targetVerified,
          regenerationComplete,
          errorMessages: allErrors
        },
        currentDesignHash,
        currentModelHash,
        priorErrorSignatures: priorSigs
      })
    : { accepted: true, escalateToEngineer: derivedStatus !== 'PASS', repeatedFailureDetected: false, violations: [] };

  if (allErrors.length > 0 || safeguardCheck.violations.length > 0) {
    appendErrorsLog(projectDir, revision ?? design.revision, [
      ...safeguardCheck.violations,
      ...allErrors
    ]);
  }

  const finalPassed = safeguardCheck.accepted && derivedStatus === 'PASS';
  const compactResult = {
    revision: revision ?? design.revision,
    status: finalPassed ? 'PASS' : 'FAIL',
    compactToken: finalPassed
      ? 'PASS'
      : `FAIL ${(safeguardCheck.violations[0] || validation?.failures?.[0] || allErrors[0] || 'Unknown error')}`,
    solids: parsedMeasurement?.solids ?? null,
    errors: allErrors.length + safeguardCheck.violations.length,
    warnings: warnings.length,
    escalateToEngineer: safeguardCheck.escalateToEngineer,
    repeatedFailureDetected: safeguardCheck.repeatedFailureDetected,
    measurements: parsedMeasurement ? 'measurements.json' : null,
    validation: validation ? 'validation.json' : null,
    views
  };

  const revDir = path.join(paths.revisionsDir, formatRevisionTag(design.revision));
  if (fs.existsSync(revDir)) {
    if (parsedMeasurement) writeJson(path.join(revDir, 'measurements.json'), parsedMeasurement);
    if (validation) writeJson(path.join(revDir, 'validation.json'), validation);
    writeJson(path.join(revDir, 'operator-result.json'), compactResult);
  }

  return {
    compactResult,
    safeguardCheck,
    measurement: parsedMeasurement,
    validation
  };
}

export function getProjectStatus(projectDir) {
  const paths = resolveProjectPaths(projectDir);
  if (!fs.existsSync(paths.design)) {
    throw new Error(`No CAD-Project found at ${paths.root} (missing design.json)`);
  }
  const design = readJson(paths.design);
  const execution = fs.existsSync(paths.execution) ? readJson(paths.execution) : null;
  const validation = fs.existsSync(paths.validation) ? readJson(paths.validation) : null;
  const locked = fs.existsSync(paths.lockFile);
  const revisions = fs.existsSync(paths.revisionsDir)
    ? fs.readdirSync(paths.revisionsDir).sort()
    : [];

  return {
    root: paths.root,
    projectName: design.projectName,
    engine: design.engine,
    template: design.template,
    partId: design.parameters?.partId,
    revision: design.revision,
    analyticalValid: design.analyticalValidation?.valid ?? null,
    lastValidationStatus: validation?.status ?? 'PENDING',
    lastCompactToken: validation?.compactToken ?? 'PENDING',
    pendingExecutionRev: execution?.revision ?? null,
    executionMode: execution?.mode ?? null,
    operatorLocked: locked,
    revisionsCount: revisions.length,
    revisions
  };
}
