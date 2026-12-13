import test from 'node:test';
import assert from 'node:assert/strict';
import { getTemplate, applyParameterPatch, listTemplates } from '../src/templates/index.mjs';

test('mounting-plate matches verified live Onshape geometry (80x50x5, Ø5, 8mm inset)', () => {
  const tpl = getTemplate('mounting-plate');
  const res = tpl.validate({});
  assert.equal(res.valid, true);
  assert.equal(res.params.partId, 'P1-80-50-5-5-8');
  assert.equal(res.metrics.expectedSolids, 1);
  assert.deepEqual(res.metrics.boundingBoxMm, { x: 80, y: 50, z: 5 });
  // Matches exact 16-digit Onshape measurement: 19607.300918301276
  assert.ok(Math.abs(res.metrics.expectedVolumeMm3 - 19607.300918301276) < 1e-9);
  assert.equal(res.metrics.holes.length, 4);
  assert.deepEqual(
    res.metrics.holes.map((h) => [h.xMm, h.yMm]),
    [
      [8, 8],
      [72, 8],
      [8, 42],
      [72, 42]
    ]
  );
});

test('mounting-plate rejects invalid clearances and overlapping holes', () => {
  const tpl = getTemplate('mounting-plate');
  const badEdge = tpl.validate({ holeInsetMm: 2, holeDiameterMm: 5 });
  assert.equal(badEdge.valid, false);
  assert.ok(badEdge.errors.some((e) => e.includes('Edge clearance')));

  const badWeb = tpl.validate({ widthMm: 20, heightMm: 50, holeInsetMm: 8, holeDiameterMm: 5 });
  assert.equal(badWeb.valid, false);
  assert.ok(badWeb.errors.some((e) => e.includes('X hole-to-hole web')));
});

test('parameter-only patch supports short aliases and increments revision', () => {
  const base = {
    template: 'mounting-plate',
    revision: 1,
    parameters: getTemplate('mounting-plate').normalize({})
  };
  const patched = applyParameterPatch(base, { width: 120, thickness: 8, inset: 10 });
  assert.equal(patched.revision, 2);
  assert.equal(patched.parameters.widthMm, 120);
  assert.equal(patched.parameters.thicknessMm, 8);
  assert.equal(patched.parameters.holeInsetMm, 10);
  assert.equal(patched.parameters.partId, 'P1-120-50-8-5-10');
  assert.equal(patched.analyticalValidation.valid, true);
});

test('all templates generate FeatureScript with setFeatureComputedParameter and CADREPORT|v1', () => {
  const all = listTemplates();
  assert.ok(all.length >= 4);
  for (const item of all) {
    const tpl = getTemplate(item.id);
    const fsCode = tpl.generateFeatureScript({});
    assert.ok(fsCode.includes('FeatureScript '), `${item.id} missing header`);
    assert.ok(fsCode.includes('setFeatureComputedParameter('), `${item.id} missing computed param`);
    assert.ok(fsCode.includes('Feature Name Template'), `${item.id} missing Feature Name Template`);
    assert.ok(fsCode.includes('CADREPORT|v1|'), `${item.id} missing CADREPORT|v1`);
    assert.ok(fsCode.includes('evVolume('), `${item.id} missing evVolume`);
    assert.ok(fsCode.includes('evBox3d('), `${item.id} missing evBox3d`);
  }
});

test('l-bracket and enclosure-box analytical validation & geometry math', () => {
  const lb = getTemplate('l-bracket').validate({});
  assert.equal(lb.valid, true);
  assert.ok(lb.metrics.expectedVolumeMm3 > 0);
  const lbBad = getTemplate('l-bracket').validate({ baseLengthMm: 16, thicknessMm: 8, holeEdgeInsetMm: 6 });
  assert.equal(lbBad.valid, false);

  const enc = getTemplate('enclosure-box').validate({});
  assert.equal(enc.valid, true);
  // 100*70*35 - 94*64*32 = 245000 - 192512 = 52488
  assert.equal(enc.metrics.expectedVolumeMm3, 52488);
  const encBad = getTemplate('enclosure-box').validate({ outerWidthMm: 14, wallThicknessMm: 5 });
  assert.equal(encBad.valid, false);
});
