/**
 * Deterministic geometry validator.
 * Compares Onshape native telemetry against exact analytical design targets,
 * preserves full structured audit reports, and emits compact 1-line tokens
 * (`PASS` or `FAIL <concise reason>`) to minimize LLM context usage.
 */

import { getTemplate } from '../templates/index.mjs';
import { parseTelemetry } from './telemetry.mjs';

export function validateMeasurements(design, telemetryInput) {
  const measurement =
    typeof telemetryInput === 'string' ? parseTelemetry(telemetryInput) : telemetryInput;

  const templateId = design.template || measurement.template || 'mounting-plate';
  const tpl = getTemplate(templateId);
  const paramCheck = tpl.validate(design.parameters || {});
  const expected = paramCheck.metrics || tpl.compute(design.parameters || {});
  const params = paramCheck.params;

  const tolMm = Number.isFinite(params.toleranceMm) ? params.toleranceMm : 0.05;
  const volTolPct = Number.isFinite(params.volumeTolerancePct) ? params.volumeTolerancePct : 0.5;
  const volTolMm3 = Math.max(expected.expectedVolumeMm3 * (volTolPct / 100), 0.1);

  const failures = [];
  const checks = [];

  if (!paramCheck.valid) {
    for (const err of paramCheck.errors) {
      failures.push(`Design parameter invalid: ${err}`);
    }
  }

  if (measurement.selfCheckStatus === 'FAIL' && measurement.issues && measurement.issues.length > 0) {
    failures.push(`Onshape self-check reported: ${measurement.issues.join(', ')}`);
  }

  // 1. Solid count
  if (measurement.solids !== null) {
    const ok = measurement.solids === expected.expectedSolids;
    checks.push({
      name: 'solid_count',
      expected: expected.expectedSolids,
      actual: measurement.solids,
      pass: ok
    });
    if (!ok) {
      failures.push(`Solid body count ${measurement.solids}, expected ${expected.expectedSolids}`);
    }
  }

  // 2. Bounding box dimensions
  if (measurement.boundingBoxMm && expected.boundingBoxMm) {
    for (const [axis, label] of [
      ['x', 'Width (X)'],
      ['y', 'Height/Width (Y)'],
      ['z', 'Thickness/Height (Z)']
    ]) {
      const exp = expected.boundingBoxMm[axis];
      const act = measurement.boundingBoxMm[axis];
      const delta = Math.abs(act - exp);
      const ok = delta <= tolMm + 1e-9;
      checks.push({
        name: `bbox_${axis}`,
        expected: exp,
        actual: act,
        deltaMm: Number(delta.toFixed(6)),
        toleranceMm: tolMm,
        pass: ok
      });
      if (!ok) {
        failures.push(`${label} measured ${round4(act)} mm, expected ${round4(exp)} ± ${tolMm} mm`);
      }
    }
  }

  // 3. Volume
  if (Number.isFinite(measurement.volumeMm3) && Number.isFinite(expected.expectedVolumeMm3)) {
    const delta = Math.abs(measurement.volumeMm3 - expected.expectedVolumeMm3);
    const ok = delta <= volTolMm3 + 1e-9;
    checks.push({
      name: 'volume_mm3',
      expected: Number(expected.expectedVolumeMm3.toFixed(6)),
      actual: Number(measurement.volumeMm3.toFixed(6)),
      deltaMm3: Number(delta.toFixed(6)),
      toleranceMm3: Number(volTolMm3.toFixed(6)),
      pass: ok
    });
    if (!ok) {
      failures.push(
        `Volume measured ${round4(measurement.volumeMm3)} mm³, expected ${round4(expected.expectedVolumeMm3)} ± ${round4(volTolMm3)} mm³`
      );
    }
  }

  // 4. Holes count & individual hole inspection (exact match regardless of Onshape face ordering)
  const expectedHoleCount = Array.isArray(expected.holes)
    ? expected.holes.length
    : expected.expectedHoleCount;

  if (Number.isFinite(expectedHoleCount) && Number.isFinite(measurement.holeCount)) {
    const ok = measurement.holeCount === expectedHoleCount;
    checks.push({
      name: 'hole_count',
      expected: expectedHoleCount,
      actual: measurement.holeCount,
      pass: ok
    });
    if (!ok) {
      failures.push(`Hole count ${measurement.holeCount}, expected ${expectedHoleCount}`);
    }
  }

  if (Array.isArray(expected.holes) && Array.isArray(measurement.holes)) {
    const usedExpected = new Set();

    for (const actualHole of measurement.holes) {
      // Find nearest unmatched expected hole
      let bestIdx = -1;
      let bestDist = Infinity;
      for (let j = 0; j < expected.holes.length; j += 1) {
        if (usedExpected.has(j)) continue;
        const eh = expected.holes[j];
        const dist = Math.hypot(actualHole.xMm - eh.xMm, actualHole.yMm - eh.yMm);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = j;
        }
      }

      const expHole = bestIdx >= 0 ? expected.holes[bestIdx] : expected.holes[0];
      if (bestIdx >= 0) usedExpected.add(bestIdx);

      const dDelta = Math.abs(actualHole.diameterMm - expHole.diameterMm);
      const depthDelta = Math.abs(actualHole.depthMm - expHole.depthMm);
      const posOk = bestDist <= tolMm * Math.SQRT2 + 1e-9;
      const dOk = dDelta <= tolMm + 1e-9;
      const depthOk = depthDelta <= tolMm + 1e-9;

      checks.push({
        name: `hole_${actualHole.index}`,
        actual: actualHole,
        matchedExpected: expHole,
        posErrorMm: Number(bestDist.toFixed(6)),
        diameterErrorMm: Number(dDelta.toFixed(6)),
        depthErrorMm: Number(depthDelta.toFixed(6)),
        pass: posOk && dOk && depthOk
      });

      if (!dOk) {
        failures.push(
          `Hole ${actualHole.index} diameter measured ${round4(actualHole.diameterMm)}, expected ${round4(expHole.diameterMm)}`
        );
      }
      if (!depthOk) {
        failures.push(
          `Hole ${actualHole.index} depth measured ${round4(actualHole.depthMm)}, expected ${round4(expHole.depthMm)}`
        );
      }
      if (!posOk) {
        failures.push(
          `Hole ${actualHole.index} center (${round4(actualHole.xMm)}, ${round4(actualHole.yMm)}) offset ${round4(bestDist)} mm from expected (${round4(expHole.xMm)}, ${round4(expHole.yMm)})`
        );
      }
    }
  }

  const passed = failures.length === 0;
  const compactToken = passed ? 'PASS' : `FAIL ${failures[0]}`;

  return {
    passed,
    status: passed ? 'PASS' : 'FAIL',
    compactToken,
    compactSummary: passed ? 'PASS' : `FAIL ${failures.join('; ')}`,
    revision: design.revision ?? null,
    template: templateId,
    partId: measurement.partId || params.partId,
    validatedAt: new Date().toISOString(),
    tolerances: {
      linearMm: tolMm,
      volumePct: volTolPct,
      volumeMm3: Number(volTolMm3.toFixed(4))
    },
    failures,
    checks,
    expected,
    measured: measurement
  };
}

function round4(n) {
  return Number(Number(n).toFixed(4));
}
