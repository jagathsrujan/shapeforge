/**
 * Modular, history-preserving multi-part & assembly workspace manager.
 *
 * Key design principles:
 *  1. Each part lives in its own isolated directory (`parts/<partId>/`) and its
 *     own Onshape Feature Studio (`FS_<partId>`), inserted as an independent
 *     feature in the Master Part Studio Feature Tree.
 *  2. Mates live in separate FeatureScript features (`mates/assembly_mate_selfcheck.fs`)
 *     inserted AFTER the parts they reference — updating Part B never rewrites or
 *     breaks Part A's history or downstream mate definitions.
 *  3. Assembly DAG validation enforces topological ordering, prevents cycles,
 *     forbids moving grounded parts, and verifies Mate Connector interfaces locally
 *     before generating any handoff.
 *  4. Incremental dirty-part tracking tells the user / Operator to update ONLY
 *     the modified Feature Studio(s), preserving untouched feature history.
 */

import fs from 'node:fs';
import path from 'node:path';
import { getTemplate, applyParameterPatch } from '../templates/index.mjs';
import { generateAssemblyMateFeatureScript, normalizeMateParams } from '../templates/assembly-mate.mjs';
import { generateAssemblyVerifyFeatureScript } from '../templates/assembly-verify.mjs';
import { parseAssemblyTelemetry } from './telemetry.mjs';
import { validateMeasurements } from './validator.mjs';
import { sha256 } from './protocol.mjs';
import { formatRevisionTag } from './workspace.mjs';

export function resolveAssemblyPaths(projectDir) {
  const root = path.resolve(projectDir);
  return {
    root,
    manifest: path.join(root, 'assembly.json'),
    requirements: path.join(root, 'requirements.md'),
    partsDir: path.join(root, 'parts'),
    matesDir: path.join(root, 'mates'),
    mateFeatureScript: path.join(root, 'mates', 'assembly_mate_selfcheck.fs'),
    verifyFeatureScript: path.join(root, 'mates', 'assembly_verify_selfcheck.fs'),
    execution: path.join(root, 'execution.json'),
    validation: path.join(root, 'assembly-validation.json'),
    errorsLog: path.join(root, 'errors.log'),
    screenshotsDir: path.join(root, 'screenshots'),
    revisionsDir: path.join(root, 'revisions')
  };
}

function writeJson(filePath, obj) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(obj, null, 2)}\n`, 'utf8');
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function parseConnectorRef(ref) {
  const str = String(ref || '').trim();
  const idx = str.indexOf(':');
  if (idx === -1 || idx === 0 || idx === str.length - 1) {
    throw new Error(`Invalid connector reference "${ref}". Expected format "<partId>:<connectorName>"`);
  }
  return {
    partId: str.slice(0, idx).trim(),
    connector: str.slice(idx + 1).trim()
  };
}

export function initAssembly(projectDir, options = {}) {
  const paths = resolveAssemblyPaths(projectDir);
  const assemblyId = options.assemblyId || options.name || path.basename(paths.root);
  const engine = options.engine || 'onshape';

  fs.mkdirSync(paths.root, { recursive: true });
  fs.mkdirSync(paths.partsDir, { recursive: true });
  fs.mkdirSync(paths.matesDir, { recursive: true });
  fs.mkdirSync(paths.screenshotsDir, { recursive: true });
  fs.mkdirSync(paths.revisionsDir, { recursive: true });

  const manifest = {
    schema: 'shapeforge-assembly/v1',
    assemblyId,
    engine,
    revision: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    historyPolicy: {
      separateFeatureStudioPerPart: true,
      separateMateFeaturePerJoint: true,
      neverOverwriteUnchangedParts: true,
      nativeAssemblyTabNote:
        'FeatureScript executes inside Master Part Studios with owned opMateConnector entities; those connectors transfer directly into Onshape native Assembly tabs for dynamic kinematic simulation or BOMs.'
    },
    target: {
      documentUrl: options.documentUrl || null,
      workspaceId: options.workspaceId || null,
      masterPartStudioName: options.masterPartStudioName || 'Part Studio 1',
      mateFeatureStudioName: 'FS_assembly_mate',
      verifyFeatureStudioName: 'FS_assembly_verify'
    },
    parts: {},
    mates: [],
    mateEngineDirty: true,
    verifyEngineDirty: true
  };

  writeJson(paths.manifest, manifest);
  fs.writeFileSync(paths.mateFeatureScript, generateAssemblyMateFeatureScript({}), 'utf8');
  fs.writeFileSync(
    paths.verifyFeatureScript,
    generateAssemblyVerifyFeatureScript({ assemblyId, expectedParts: 1 }),
    'utf8'
  );

  if (!fs.existsSync(paths.requirements)) {
    fs.writeFileSync(
      paths.requirements,
      `# Assembly Requirements — ${assemblyId}\n\n` +
        `- **Architecture:** Modular multi-part Onshape FeatureScript assembly with history preservation\n` +
        `- **Parts Policy:** Every part authored in its own Feature Studio with named owned Mate Connectors\n` +
        `- **Mating Policy:** Separate \`Assembly Mate (Self-Check)\` features with \`evCollision()\` clash checks\n`,
      'utf8'
    );
  }
  if (!fs.existsSync(paths.errorsLog)) {
    fs.writeFileSync(paths.errorsLog, '', 'utf8');
  }

  return { paths, manifest };
}

export function addAssemblyPart(projectDir, partId, {
  template = 'mounting-plate',
  parameters = {},
  grounded = false,
  featureStudioName = null
} = {}) {
  const paths = resolveAssemblyPaths(projectDir);
  const manifest = readJson(paths.manifest);
  if (manifest.parts[partId]) {
    throw new Error(`Part "${partId}" already exists in assembly "${manifest.assemblyId}". Use patch-part to update it.`);
  }

  const tpl = getTemplate(template);
  const normalized = tpl.normalize({ ...parameters, partId, emitMateConnectors: true });
  const check = tpl.validate(normalized);
  if (!check.valid) {
    throw new Error(`Invalid parameters for part "${partId}": ${check.errors.join('; ')}`);
  }

  const partDir = path.join(paths.partsDir, partId);
  const revDir = path.join(partDir, 'revisions', 'v001');
  fs.mkdirSync(revDir, { recursive: true });

  const design = {
    schema: 'shapeforge-design/v1',
    partId,
    engine: manifest.engine,
    template,
    revision: 1,
    updatedAt: new Date().toISOString(),
    parameters: check.params,
    analyticalValidation: { valid: check.valid, errors: check.errors },
    expectedGeometry: check.metrics
  };

  const fsCode = tpl.generateFeatureScript(check.params);
  const designPath = path.join(partDir, 'design.json');
  const modelPath = path.join(partDir, 'model.fs');
  writeJson(designPath, design);
  fs.writeFileSync(modelPath, fsCode, 'utf8');
  writeJson(path.join(revDir, 'design.json'), design);
  fs.writeFileSync(path.join(revDir, 'model.fs'), fsCode, 'utf8');

  const partCountBefore = Object.keys(manifest.parts).length;
  const isGrounded = Boolean(grounded || partCountBefore === 0);

  manifest.parts[partId] = {
    partId,
    template,
    revision: 1,
    grounded: isGrounded,
    featureStudioName: featureStudioName || `FS_${partId}`,
    relativeDir: `parts/${partId}`,
    dirty: true,
    mateConnectors: (check.metrics.mateConnectors || []).map((c) => c.name),
    expectedVolumeMm3: check.metrics.expectedVolumeMm3,
    designSha256: sha256(fs.readFileSync(designPath, 'utf8')),
    modelSha256: sha256(fsCode)
  };
  manifest.revision += 1;
  manifest.updatedAt = new Date().toISOString();
  manifest.verifyEngineDirty = true;

  const partCount = Object.keys(manifest.parts).length;
  fs.writeFileSync(
    paths.verifyFeatureScript,
    generateAssemblyVerifyFeatureScript({
      assemblyId: manifest.assemblyId,
      expectedParts: partCount
    }),
    'utf8'
  );
  writeJson(paths.manifest, manifest);

  return { part: manifest.parts[partId], design, modelPath };
}

export function patchAssemblyPart(projectDir, partId, patchObj) {
  const paths = resolveAssemblyPaths(projectDir);
  const manifest = readJson(paths.manifest);
  const entry = manifest.parts[partId];
  if (!entry) {
    throw new Error(`Part "${partId}" not found in assembly "${manifest.assemblyId}"`);
  }

  const partDir = path.join(paths.partsDir, partId);
  const designPath = path.join(partDir, 'design.json');
  const modelPath = path.join(partDir, 'model.fs');
  const currentDesign = readJson(designPath);

  // Preserve stable partId so downstream mates never lose their attribute anchor!
  const updated = applyParameterPatch(currentDesign, {
    ...patchObj,
    partId,
    emitMateConnectors: true
  });

  if (!updated.analyticalValidation.valid) {
    throw new Error(
      `Patched parameters for part "${partId}" are invalid: ${updated.analyticalValidation.errors.join('; ')}`
    );
  }

  const tpl = getTemplate(updated.template);
  const fsCode = tpl.generateFeatureScript(updated.parameters);

  writeJson(designPath, updated);
  fs.writeFileSync(modelPath, fsCode, 'utf8');

  const revDir = path.join(partDir, 'revisions', formatRevisionTag(updated.revision));
  fs.mkdirSync(revDir, { recursive: true });
  writeJson(path.join(revDir, 'design.json'), updated);
  fs.writeFileSync(path.join(revDir, 'model.fs'), fsCode, 'utf8');

  // IMPORTANT FOR HISTORY PRESERVATION: ONLY mark this specific part dirty!
  // All sibling parts retain their clean status and untouched Feature Studio history.
  entry.revision = updated.revision;
  entry.dirty = true;
  entry.expectedVolumeMm3 = updated.expectedGeometry.expectedVolumeMm3;
  entry.mateConnectors = (updated.expectedGeometry.mateConnectors || []).map((c) => c.name);
  entry.designSha256 = sha256(fs.readFileSync(designPath, 'utf8'));
  entry.modelSha256 = sha256(fsCode);

  manifest.revision += 1;
  manifest.updatedAt = new Date().toISOString();
  writeJson(paths.manifest, manifest);

  return {
    part: entry,
    design: updated,
    untouchedParts: Object.keys(manifest.parts).filter((id) => id !== partId),
    compactToken: `PATCHED part=${partId} rev=${entry.revision} (unchanged parts untouched)`
  };
}

export function validateAssemblyGraph(manifest) {
  const errors = [];
  const partIds = Object.keys(manifest.parts || {});
  const adj = new Map();
  const inDegree = new Map();

  for (const id of partIds) {
    adj.set(id, []);
    inDegree.set(id, 0);
  }

  for (const mate of manifest.mates || []) {
    if (!manifest.parts[mate.movingPartId]) {
      errors.push(`Mate "${mate.mateId}": moving part "${mate.movingPartId}" does not exist`);
      continue;
    }
    if (!manifest.parts[mate.fixedPartId]) {
      errors.push(`Mate "${mate.mateId}": fixed part "${mate.fixedPartId}" does not exist`);
      continue;
    }
    if (mate.movingPartId === mate.fixedPartId) {
      errors.push(`Mate "${mate.mateId}": cannot mate part "${mate.movingPartId}" to itself`);
      continue;
    }
    if (manifest.parts[mate.movingPartId].grounded) {
      errors.push(
        `Mate "${mate.mateId}": moving part "${mate.movingPartId}" is grounded (fixed). Swap moving/fixed or unground it.`
      );
    }

    const movingMCs = manifest.parts[mate.movingPartId].mateConnectors || [];
    const fixedMCs = manifest.parts[mate.fixedPartId].mateConnectors || [];
    if (movingMCs.length > 0 && !movingMCs.includes(mate.movingConnector)) {
      errors.push(
        `Mate "${mate.mateId}": connector "${mate.movingConnector}" not declared on "${mate.movingPartId}" (available: ${movingMCs.join(', ')})`
      );
    }
    if (fixedMCs.length > 0 && !fixedMCs.includes(mate.fixedConnector)) {
      errors.push(
        `Mate "${mate.mateId}": connector "${mate.fixedConnector}" not declared on "${mate.fixedPartId}" (available: ${fixedMCs.join(', ')})`
      );
    }

    adj.get(mate.fixedPartId).push(mate.movingPartId);
    inDegree.set(mate.movingPartId, (inDegree.get(mate.movingPartId) || 0) + 1);
  }

  // Kahn's topological sort to detect cycles and determine safe Feature Tree insertion order
  const queue = [];
  for (const id of partIds) {
    if (inDegree.get(id) === 0) queue.push(id);
  }
  const partOrder = [];
  while (queue.length > 0) {
    const curr = queue.shift();
    partOrder.push(curr);
    for (const next of adj.get(curr) || []) {
      const deg = inDegree.get(next) - 1;
      inDegree.set(next, deg);
      if (deg === 0) queue.push(next);
    }
  }

  if (partOrder.length !== partIds.length) {
    errors.push('Cyclic mate dependency detected in assembly graph');
  }

  // Sort mates by position of fixedPartId so parent mates execute before child mates (chained transforms!)
  const rank = new Map(partOrder.map((id, idx) => [id, idx]));
  const mateOrder = [...(manifest.mates || [])].sort(
    (a, b) => (rank.get(a.fixedPartId) ?? 999) - (rank.get(b.fixedPartId) ?? 999)
  );

  return {
    valid: errors.length === 0,
    errors,
    partOrder,
    mateOrder
  };
}

export function addAssemblyMate(projectDir, mateId, {
  moving,
  fixed,
  mateType = 'FASTENED',
  flipZ = true,
  rotationDeg = 0,
  offsetXMm = 0,
  offsetYMm = 0,
  offsetZMm = 0,
  allowTouch = true,
  toleranceMm = 0.05
} = {}) {
  const paths = resolveAssemblyPaths(projectDir);
  const manifest = readJson(paths.manifest);
  if (manifest.mates.some((m) => m.mateId === mateId)) {
    throw new Error(`Mate "${mateId}" already exists in assembly "${manifest.assemblyId}"`);
  }

  const mov = parseConnectorRef(moving);
  const fix = parseConnectorRef(fixed);

  const normalized = normalizeMateParams({
    mateId,
    mateType,
    movingPartId: mov.partId,
    movingConnector: mov.connector,
    fixedPartId: fix.partId,
    fixedConnector: fix.connector,
    flipZ,
    rotationDeg,
    offsetXMm,
    offsetYMm,
    offsetZMm,
    allowTouch,
    toleranceMm
  });

  const candidateManifest = {
    ...manifest,
    mates: [...manifest.mates, { ...normalized, dirty: true }]
  };
  const dag = validateAssemblyGraph(candidateManifest);
  if (!dag.valid) {
    throw new Error(`Assembly mate rejected: ${dag.errors.join('; ')}`);
  }

  manifest.mates = candidateManifest.mates;
  manifest.revision += 1;
  manifest.updatedAt = new Date().toISOString();
  writeJson(paths.manifest, manifest);

  // Also emit a mate-specific pre-populated FeatureScript helper file for zero-typing paste if desired
  const mateScriptPath = path.join(paths.matesDir, `mate_${mateId}.fs`);
  fs.writeFileSync(mateScriptPath, generateAssemblyMateFeatureScript(normalized), 'utf8');

  return {
    mate: normalized,
    dag,
    mateScriptPath
  };
}

export function createAssemblyHandoff(projectDir, {
  mode = 'assisted_manual',
  views = ['isometric']
} = {}) {
  const paths = resolveAssemblyPaths(projectDir);
  const manifest = readJson(paths.manifest);
  const dag = validateAssemblyGraph(manifest);
  if (!dag.valid) {
    throw new Error(`Cannot create assembly handoff: ${dag.errors.join('; ')}`);
  }

  const dirtyFeatureStudios = [];
  const unchangedFeatureStudios = [];

  for (const partId of dag.partOrder) {
    const p = manifest.parts[partId];
    const item = {
      kind: 'part',
      partId,
      featureStudioName: p.featureStudioName,
      source: `${p.relativeDir}/model.fs`,
      revision: p.revision,
      modelSha256: p.modelSha256
    };
    if (p.dirty) dirtyFeatureStudios.push(item);
    else unchangedFeatureStudios.push(item);
  }

  if (manifest.mateEngineDirty) {
    dirtyFeatureStudios.push({
      kind: 'mate_engine',
      featureStudioName: manifest.target.mateFeatureStudioName,
      source: 'mates/assembly_mate_selfcheck.fs',
      revision: manifest.revision,
      modelSha256: sha256(fs.readFileSync(paths.mateFeatureScript, 'utf8'))
    });
  } else {
    unchangedFeatureStudios.push({
      kind: 'mate_engine',
      featureStudioName: manifest.target.mateFeatureStudioName,
      source: 'mates/assembly_mate_selfcheck.fs'
    });
  }

  if (manifest.verifyEngineDirty) {
    dirtyFeatureStudios.push({
      kind: 'verify_engine',
      featureStudioName: manifest.target.verifyFeatureStudioName,
      source: 'mates/assembly_verify_selfcheck.fs',
      revision: manifest.revision,
      modelSha256: sha256(fs.readFileSync(paths.verifyFeatureScript, 'utf8'))
    });
  } else {
    unchangedFeatureStudios.push({
      kind: 'verify_engine',
      featureStudioName: manifest.target.verifyFeatureStudioName,
      source: 'mates/assembly_verify_selfcheck.fs'
    });
  }

  const featureTreeOrder = [
    ...dag.partOrder.map((partId, i) => ({
      order: i + 1,
      type: 'part',
      partId,
      featureStudio: manifest.parts[partId].featureStudioName,
      action: manifest.parts[partId].dirty ? 'commit_and_regenerate' : 'retain_untouched'
    })),
    ...dag.mateOrder.map((m, i) => ({
      order: dag.partOrder.length + i + 1,
      type: 'mate',
      mateId: m.mateId,
      featureStudio: manifest.target.mateFeatureStudioName,
      inputs: {
        mateId: m.mateId,
        mateType: m.mateType,
        moving: `${m.movingPartId}:${m.movingConnector}`,
        fixed: `${m.fixedPartId}:${m.fixedConnector}`,
        flipZ: m.flipZ,
        rotationDeg: m.rotationDeg,
        offsetsMm: [m.offsetXMm, m.offsetYMm, m.offsetZMm]
      }
    })),
    {
      order: dag.partOrder.length + dag.mateOrder.length + 1,
      type: 'assembly_verifier',
      assemblyId: manifest.assemblyId,
      featureStudio: manifest.target.verifyFeatureStudioName,
      expectedParts: dag.partOrder.length
    }
  ];

  const packet = {
    protocol: 'shapeforge-assembly-handoff/v1',
    assemblyId: manifest.assemblyId,
    assemblyRevision: manifest.revision,
    mode,
    views,
    createdAt: new Date().toISOString(),
    historyPreservationRule:
      'Update ONLY the Feature Studios listed in dirtyFeatureStudios. NEVER delete, recreate, or overwrite unchangedFeatureStudios — Onshape automatically regenerates downstream mate features cleanly.',
    dirtyFeatureStudios,
    unchangedFeatureStudios,
    featureTreeOrder,
    target: manifest.target
  };

  writeJson(paths.execution, packet);
  return packet;
}

export function validateAssemblyTelemetry(projectDir, rawText, { markCleanOnPass = true } = {}) {
  const paths = resolveAssemblyPaths(projectDir);
  const manifest = readJson(paths.manifest);
  const parsed = parseAssemblyTelemetry(rawText);
  const failures = [];
  const partResults = {};
  const mateResults = {};

  // 1. Validate each part telemetry reported
  for (const partId of Object.keys(manifest.parts)) {
    const reported = parsed.partsById[partId];
    if (!reported) {
      failures.push(`Missing CADREPORT telemetry for part "${partId}"`);
      continue;
    }
    const design = readJson(path.join(paths.partsDir, partId, 'design.json'));
    const val = validateMeasurements(design, reported);
    partResults[partId] = { passed: val.passed, compactToken: val.compactToken, failures: val.failures };
    if (!val.passed) {
      failures.push(`Part ${partId}: ${val.failures[0]}`);
    }
  }

  // 2. Validate every declared mate
  for (const mate of manifest.mates) {
    const rep = parsed.matesById[mate.mateId];
    if (!rep) {
      failures.push(`Missing ASMREPORT telemetry for mate "${mate.mateId}"`);
      continue;
    }
    const mateFails = [];
    if (rep.status !== 'PASS') mateFails.push(`status=${rep.status}`);
    if (rep.clash === 'INTERFERE') mateFails.push('SOLID_CLASH (ClashType.INTERFERE)');
    if (!mate.allowTouch && rep.clash === 'TOUCH') mateFails.push('UNEXPECTED_TOUCH');
    if (Number.isFinite(rep.errMm) && rep.errMm > mate.toleranceMm + 1e-9) {
      mateFails.push(`alignment error ${rep.errMm} mm > ${mate.toleranceMm} mm`);
    }
    mateResults[mate.mateId] = {
      passed: mateFails.length === 0,
      clash: rep.clash,
      errMm: rep.errMm,
      failures: mateFails
    };
    if (mateFails.length > 0) {
      failures.push(`Mate ${mate.mateId}: ${mateFails.join(', ')}`);
    }
  }

  // 3. Validate assembly-wide summary if present
  let summaryResult = null;
  if (parsed.summary) {
    const s = parsed.summary;
    const expectedPartsCount = Object.keys(manifest.parts).length;
    const expectedTotalVol = Object.values(manifest.parts).reduce(
      (sum, p) => sum + Number(p.expectedVolumeMm3 || 0),
      0
    );
    const volTol = Math.max(expectedTotalVol * 0.005, 0.2);
    const sumFails = [];

    if (s.partsCount !== expectedPartsCount) {
      sumFails.push(`Part count ${s.partsCount}, expected ${expectedPartsCount}`);
    }
    if (s.interferePairs > 0) {
      sumFails.push(`${s.interferePairs} interfering part pair(s) detected`);
    }
    if (Number.isFinite(s.volumeMm3) && Math.abs(s.volumeMm3 - expectedTotalVol) > volTol) {
      sumFails.push(
        `Total assembly volume ${s.volumeMm3.toFixed(2)} mm³ vs expected ${expectedTotalVol.toFixed(2)} mm³`
      );
    }
    summaryResult = { passed: sumFails.length === 0, summary: s, failures: sumFails };
    if (sumFails.length > 0) failures.push(`Assembly summary: ${sumFails.join('; ')}`);
  }

  const passed = failures.length === 0;
  if (passed && markCleanOnPass) {
    for (const p of Object.values(manifest.parts)) p.dirty = false;
    for (const m of manifest.mates) m.dirty = false;
    manifest.mateEngineDirty = false;
    manifest.verifyEngineDirty = false;
    manifest.updatedAt = new Date().toISOString();
    writeJson(paths.manifest, manifest);
  }

  const audit = {
    passed,
    status: passed ? 'PASS' : 'FAIL',
    compactToken: passed ? 'PASS' : `FAIL ${failures[0]}`,
    assemblyId: manifest.assemblyId,
    assemblyRevision: manifest.revision,
    validatedAt: new Date().toISOString(),
    failures,
    partResults,
    mateResults,
    summaryResult
  };
  writeJson(paths.validation, audit);
  return audit;
}

export function getAssemblyStatus(projectDir) {
  const paths = resolveAssemblyPaths(projectDir);
  const manifest = readJson(paths.manifest);
  const dag = validateAssemblyGraph(manifest);
  const lastVal = fs.existsSync(paths.validation) ? readJson(paths.validation) : null;
  return {
    assemblyId: manifest.assemblyId,
    revision: manifest.revision,
    partsCount: Object.keys(manifest.parts).length,
    matesCount: manifest.mates.length,
    dirtyParts: Object.values(manifest.parts)
      .filter((p) => p.dirty)
      .map((p) => p.partId),
    dagValid: dag.valid,
    partOrder: dag.partOrder,
    lastValidation: lastVal?.compactToken || 'PENDING'
  };
}
