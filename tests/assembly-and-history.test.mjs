import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  initAssembly,
  addAssemblyPart,
  patchAssemblyPart,
  addAssemblyMate,
  createAssemblyHandoff,
  validateAssemblyTelemetry,
  getAssemblyStatus
} from '../src/core/assembly.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(REPO_ROOT, 'src/cli.mjs');

const LIVE_ASM_PASS_5MM = [
  'CADREPORT|v1|mounting-plate|base_plate|PASS|solids=1|box=80x50x5|vol=19607.300918301276|area=9457.079632679488|holes=4|issues=NONE',
  'PLATE|base_plate|1|80|50|5|19607.300918301276|4|8|8|5.000000000000001|5|72.00000000000001|8|5.000000000000004|5|8|42|5.000000000000001|5|72.00000000000001|42|5.000000000000004|5|END',
  'CADREPORT|v1|l-bracket|mount_bracket|PASS|solids=1|box=60x40x50|vol=24488.76110196152|area=10267.911485751283|holes=4|issues=NONE',
  'ASMREPORT|v1|mate|plate_to_bracket|PASS|type=FASTENED|moving=mount_bracket|fixed=base_plate|errMm=2.6020852139652106e-15|clash=TOUCH|issues=NONE',
  'ASMREPORT|v1|summary|plate-bracket-assembly|PASS|parts=2|box=80x50x55.00000000000001|vol=44096.06202026279|interferePairs=0|touchPairs=1|issues=NONE'
].join('\n');

const LIVE_ASM_CLASH_NEG2MM = [
  'CADREPORT|v1|mounting-plate|base_plate|PASS|solids=1|box=80x50x5|vol=19607.300918301276|area=9457.079632679488|holes=4|issues=NONE',
  'CADREPORT|v1|l-bracket|mount_bracket|PASS|solids=1|box=60x40x50|vol=24488.76110196152|area=10267.911485751283|holes=4|issues=NONE',
  'ASMREPORT|v1|mate|plate_to_bracket|FAIL|type=FASTENED|moving=mount_bracket|fixed=base_plate|errMm=1.734723475976807e-15|clash=INTERFERE|issues=SOLID_CLASH',
  'ASMREPORT|v1|summary|plate-bracket-assembly|FAIL|parts=2|box=80x50x53|vol=44096.06202026279|interferePairs=1|touchPairs=0|issues=INTERFERE_PAIRS_1'
].join('\n');

test('modular assembly creates separate parts/Feature Studios, enforces DAG, preserves untouched history, and validates live Onshape telemetry', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shapeforge-asm-'));
  try {
    const dir = path.join(tmp, 'my-asm');
    initAssembly(dir, { name: 'plate-bracket-assembly' });

    const p1 = addAssemblyPart(dir, 'base_plate', { template: 'mounting-plate', grounded: true });
    const p2 = addAssemblyPart(dir, 'mount_bracket', { template: 'l-bracket' });
    const p3 = addAssemblyPart(dir, 'top_enclosure', { template: 'enclosure-box' });

    assert.equal(p1.part.featureStudioName, 'FS_base_plate');
    assert.equal(p2.part.featureStudioName, 'FS_mount_bracket');
    assert.ok(p1.part.mateConnectors.includes('MC_TOP_CENTER'));
    assert.ok(p2.part.mateConnectors.includes('MC_BASE_BOTTOM'));
    assert.ok(p3.part.mateConnectors.includes('MC_BOTTOM_CENTER'));

    // Reject moving a grounded part
    assert.throws(
      () =>
        addAssemblyMate(dir, 'bad_grounded', {
          moving: 'base_plate:MC_TOP_CENTER',
          fixed: 'mount_bracket:MC_BASE_BOTTOM'
        }),
      /grounded/
    );

    // Reject unknown Mate Connector name
    assert.throws(
      () =>
        addAssemblyMate(dir, 'bad_mc', {
          moving: 'mount_bracket:MC_DOES_NOT_EXIST',
          fixed: 'base_plate:MC_TOP_CENTER'
        }),
      /not declared/
    );

    // Valid chained 3-part assembly: base_plate <- mount_bracket <- top_enclosure
    addAssemblyMate(dir, 'plate_to_bracket', {
      moving: 'mount_bracket:MC_BASE_BOTTOM',
      fixed: 'base_plate:MC_TOP_CENTER',
      mateType: 'FASTENED',
      flipZ: true
    });
    addAssemblyMate(dir, 'bracket_to_enclosure', {
      moving: 'top_enclosure:MC_BOTTOM_CENTER',
      fixed: 'mount_bracket:MC_BASE_TOP',
      mateType: 'FASTENED',
      flipZ: true
    });

    // Reject cycle (mount_bracket -> top_enclosure -> mount_bracket)
    assert.throws(
      () =>
        addAssemblyMate(dir, 'cyclic_mate', {
          moving: 'mount_bracket:MC_UPRIGHT_BACK',
          fixed: 'top_enclosure:MC_TOP_RIM_CENTER'
        }),
      /Cyclic/
    );

    // Create 2-part assembly matching live Onshape test and verify telemetry + history-preserving patch
    const dir2 = path.join(tmp, 'live-2part');
    initAssembly(dir2, { name: 'plate-bracket-assembly' });
    addAssemblyPart(dir2, 'base_plate', { template: 'mounting-plate', grounded: true });
    addAssemblyPart(dir2, 'mount_bracket', { template: 'l-bracket' });
    addAssemblyMate(dir2, 'plate_to_bracket', {
      moving: 'mount_bracket:MC_BASE_BOTTOM',
      fixed: 'base_plate:MC_TOP_CENTER'
    });

    // Validate live PASS telemetry -> clears dirty flags
    const passAudit = validateAssemblyTelemetry(dir2, LIVE_ASM_PASS_5MM);
    assert.equal(passAudit.passed, true);
    assert.equal(passAudit.compactToken, 'PASS');
    assert.deepEqual(getAssemblyStatus(dir2).dirtyParts, []);

    // Patch ONLY base_plate thickness 5 -> 10 mm: mount_bracket MUST stay untouched!
    const patched = patchAssemblyPart(dir2, 'base_plate', { thicknessMm: 10 });
    assert.deepEqual(patched.untouchedParts, ['mount_bracket']);
    const handoff = createAssemblyHandoff(dir2, { mode: 'assisted_manual' });
    assert.deepEqual(
      handoff.dirtyFeatureStudios.map((s) => s.featureStudioName),
      ['FS_base_plate']
    );
    assert.ok(
      handoff.unchangedFeatureStudios.some((s) => s.featureStudioName === 'FS_mount_bracket'),
      'Unchanged sibling part must remain untouched to retain history'
    );

    // Reject live clash telemetry
    patchAssemblyPart(dir2, 'base_plate', { thicknessMm: 5 });
    const clashAudit = validateAssemblyTelemetry(dir2, LIVE_ASM_CLASH_NEG2MM);
    assert.equal(clashAudit.passed, false);
    assert.ok(clashAudit.compactToken.includes('SOLID_CLASH'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('assembly FeatureScript templates avoid reserved keyword `.type` and `translation()` pitfalls', () => {
  const mateFs = fs.readFileSync(
    path.join(REPO_ROOT, 'featurescript/assembly_mate_selfcheck.fs'),
    'utf8'
  );
  const verifyFs = fs.readFileSync(
    path.join(REPO_ROOT, 'featurescript/assembly_verify_selfcheck.fs'),
    'utf8'
  );

  assert.ok(mateFs.includes('clashes[i]["type"]'));
  assert.ok(!mateFs.includes('clashes[i].type'));
  assert.ok(mateFs.includes('transform(vector('));
  assert.ok(!mateFs.includes('translation(vector('));
  assert.ok(mateFs.includes('qUnion([movingPart, movingOwnedMCs])'));

  assert.ok(verifyFs.includes('clashes[k]["type"]'));
  assert.ok(!verifyFs.includes('clashes[k].type'));
  assert.ok(verifyFs.includes('ASMREPORT|v1|summary|'));

  // CLI smoke check on checked-in example assembly
  const st = execFileSync(
    process.execPath,
    [CLI, 'assembly', 'status', path.join(REPO_ROOT, 'examples/plate-bracket-assembly')],
    { encoding: 'utf8' }
  ).trim();
  assert.ok(st.includes('plate-bracket-assembly'));
  assert.ok(st.includes('validation=PASS'));
});
