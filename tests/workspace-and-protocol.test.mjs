import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  initProject,
  patchProjectDesign,
  createProjectHandoff,
  acquireOperatorLock,
  releaseOperatorLock,
  recordOperatorResult,
  getProjectStatus,
  resolveProjectPaths
} from '../src/core/workspace.mjs';

function mkTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('shared CAD-Project revisioning, lock guard, and successful verified handoff', () => {
  const tmp = mkTempDir('shapeforge-ws-');
  try {
    const projectDir = path.join(tmp, 'CAD-Project');
    initProject(projectDir, { template: 'mounting-plate' });
    const paths = resolveProjectPaths(projectDir);
    assert.ok(fs.existsSync(paths.design));
    assert.ok(fs.existsSync(paths.model));
    assert.ok(fs.existsSync(paths.requirements));
    assert.ok(fs.existsSync(path.join(paths.revisionsDir, 'v001', 'model.fs')));

    // Patch inset to 10 mm -> rev 2
    const patched = patchProjectDesign(projectDir, { holeInsetMm: 10 });
    assert.equal(patched.design.revision, 2);
    assert.ok(fs.existsSync(path.join(paths.revisionsDir, 'v002', 'model.fs')));

    // Handoff + lock guard
    const packet = createProjectHandoff(projectDir, {
      action: 'update_feature',
      mode: 'supervised_browser_operator'
    });
    assert.equal(packet.revision, 2);

    acquireOperatorLock(projectDir, 'operator-1');
    assert.throws(() => acquireOperatorLock(projectDir, 'operator-2'), /Concurrent browser edit blocked/);
    assert.equal(releaseOperatorLock(projectDir), true);

    // Record valid rev 2 report
    const rep =
      'PLATE|P1-80-50-5-5-10|1|80|50|5|19607.300918301276|4|10|10|5|5|70|10|5|5|10|40|5|5|70|40|5|5|END';
    const recorded = recordOperatorResult(projectDir, { revision: 2, telemetryText: rep });
    assert.equal(recorded.compactResult.status, 'PASS');
    assert.equal(recorded.compactResult.compactToken, 'PASS');
    assert.equal(recorded.safeguardCheck.accepted, true);

    const status = getProjectStatus(projectDir);
    assert.equal(status.lastValidationStatus, 'PASS');
    assert.equal(status.revisionsCount, 2);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('protocol rejects stale revision, unauthorized model.fs mutation, incomplete regen, and trips retry breaker', () => {
  const tmp = mkTempDir('shapeforge-guard-');
  try {
    const projectDir = path.join(tmp, 'CAD-Project');
    initProject(projectDir, { template: 'mounting-plate' });
    patchProjectDesign(projectDir, { holeInsetMm: 10 }); // rev 2
    createProjectHandoff(projectDir, { action: 'update_feature', mode: 'supervised_browser_operator' });

    const goodRev2Report =
      'PLATE|P1-80-50-5-5-10|1|80|50|5|19607.300918301276|4|10|10|5|5|70|10|5|5|10|40|5|5|70|40|5|5|END';

    // 1. Stale revision (reports rev 1 when rev 2 was requested)
    const stale = recordOperatorResult(projectDir, { revision: 1, telemetryText: goodRev2Report });
    assert.equal(stale.safeguardCheck.accepted, false);
    assert.ok(stale.safeguardCheck.violations.some((v) => v.includes('Stale or mismatched revision')));

    // 2. Incomplete regeneration
    const incomplete = recordOperatorResult(projectDir, {
      revision: 2,
      telemetryText: goodRev2Report,
      regenerationComplete: false
    });
    assert.equal(incomplete.safeguardCheck.accepted, false);
    assert.ok(incomplete.safeguardCheck.violations.some((v) => v.includes('regeneration did not finish')));

    // 3. Repeated identical failure circuit breaker
    const fail1 = recordOperatorResult(projectDir, {
      revision: 2,
      errorMessages: ['SyntaxError line 42: unexpected token']
    });
    assert.equal(fail1.compactResult.repeatedFailureDetected, false);

    const fail2 = recordOperatorResult(projectDir, {
      revision: 2,
      errorMessages: ['SyntaxError line 42: unexpected token']
    });
    assert.equal(fail2.compactResult.repeatedFailureDetected, true);
    assert.equal(fail2.compactResult.escalateToEngineer, true);

    // 4. Unauthorized edit of model.fs by Operator
    const paths = resolveProjectPaths(projectDir);
    fs.appendFileSync(paths.model, '\n// unauthorized dimension tweak\n', 'utf8');
    const tampered = recordOperatorResult(projectDir, { revision: 2, telemetryText: goodRev2Report });
    assert.equal(tampered.safeguardCheck.accepted, false);
    assert.ok(tampered.safeguardCheck.violations.some((v) => v.includes('model.fs was modified')));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
