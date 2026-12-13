import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTelemetry } from '../src/core/telemetry.mjs';
import { validateMeasurements } from '../src/core/validator.mjs';
import { getTemplate } from '../src/templates/index.mjs';

const LIVE_ONSHAPE_REPORT_8MM =
  'PLATE|P1-80-50-5-5-8|1|80|50|5|19607.300918301276|4|8|8|5.000000000000001|5|72.00000000000001|8|5.000000000000004|5|8|42|5.000000000000001|5|72.00000000000001|42|5.000000000000004|5|END';

test('parses noisy console logs containing exact verified Onshape PLATE report -> PASS', () => {
  const noisyLog = `
    Feature Studio rebuild started...
    Notice: ${LIVE_ONSHAPE_REPORT_8MM}
    Regeneration finished in 42 ms
  `;
  const parsed = parseTelemetry(noisyLog);
  assert.equal(parsed.format, 'legacy-plate');
  assert.equal(parsed.partId, 'P1-80-50-5-5-8');
  assert.equal(parsed.solids, 1);
  assert.equal(parsed.holeCount, 4);
  assert.equal(parsed.holes.length, 4);

  const design = {
    template: 'mounting-plate',
    revision: 1,
    parameters: getTemplate('mounting-plate').normalize({})
  };
  const result = validateMeasurements(design, noisyLog);
  assert.equal(result.passed, true);
  assert.equal(result.compactToken, 'PASS');
  assert.equal(result.failures.length, 0);
});

test('parses combined CADREPORT|v1 and PLATE|...|END seamlessly', () => {
  const combined = [
    'CADREPORT|v1|mounting-plate|P1-80-50-5-5-8|PASS|solids=1|box=80x50x5|vol=19607.300918301276|area=9557.08|holes=4|issues=NONE',
    LIVE_ONSHAPE_REPORT_8MM
  ].join('\n');

  const parsed = parseTelemetry(combined);
  assert.equal(parsed.format, 'combined');
  assert.equal(parsed.surfaceAreaMm2, 9557.08);
  assert.equal(parsed.holes.length, 4);

  const design = {
    template: 'mounting-plate',
    revision: 1,
    parameters: getTemplate('mounting-plate').normalize({})
  };
  const val = validateMeasurements(design, parsed);
  assert.equal(val.passed, true);
  assert.equal(val.compactToken, 'PASS');
});

test('parses UI line-wrapped PLATE|...|END copied from Onshape Notices pane', () => {
  const wrapped = `CADREPORT|v1|mounting-plate|P1-80-50-5-5-10|PASS|solids=1|box=80x50x5|vol=19607.300918301276|area=9457.079632679488|holes=4|issues=NONE
PLATE|P1-80-50-5-5-
10|1|80|50|5|19607.300918301276|4|10|10|5.000000000000001|5|70|10|5.000000000000004|5|10|40|5.000000000000001|5|70|40|5.000000000000004|5|END`;
  const parsed = parseTelemetry(wrapped);
  assert.equal(parsed.format, 'combined');
  assert.equal(parsed.partId, 'P1-80-50-5-5-10');
  assert.equal(parsed.holes.length, 4);
  const design = {
    template: 'mounting-plate',
    revision: 2,
    parameters: getTemplate('mounting-plate').normalize({ holeInsetMm: 10 })
  };
  const val = validateMeasurements(design, parsed);
  assert.equal(val.passed, true);
  assert.equal(val.compactToken, 'PASS');
});

test('detects hole diameter, volume, and solid-count failures with concise FAIL token', () => {
  const badHoleReport =
    'PLATE|P1-80-50-5-5-8|1|80|50|5|19607.30|4|8|8|5.0|5|72|8|4.8|5|8|42|5.0|5|72|42|5.0|5|END';
  const design = {
    template: 'mounting-plate',
    revision: 1,
    parameters: getTemplate('mounting-plate').normalize({})
  };
  const val = validateMeasurements(design, badHoleReport);
  assert.equal(val.passed, false);
  assert.equal(val.compactToken, 'FAIL Hole 2 diameter measured 4.8, expected 5');

  const badSolidsReport =
    'CADREPORT|v1|enclosure-box|ENC-100-70-35-W3|FAIL|solids=2|box=100x70x35|vol=50000|area=20000|holes=0|issues=SOLIDS_2,VOLUME_MISMATCH';
  const encDesign = {
    template: 'enclosure-box',
    revision: 1,
    parameters: getTemplate('enclosure-box').normalize({})
  };
  const encVal = validateMeasurements(encDesign, badSolidsReport);
  assert.equal(encVal.passed, false);
  assert.ok(encVal.failures.some((f) => f.includes('Solid body count 2')));
  assert.ok(encVal.failures.some((f) => f.includes('Volume measured')));
});
