/**
 * Telemetry parser for Onshape FeatureScript Notices output.
 * Supports both:
 *  1) Generalized `CADREPORT|v1|<template>|<partId>|<status>|solids=...|box=WxHxT|vol=...|area=...|holes=...|issues=...`
 *  2) Legacy verified format: `PLATE|<partId>|<solids>|<w>|<h>|<t>|<vol>|<holeCount>|<x1>|<y1>|<d1>|<depth1>|...|END`
 */

export function parseLegacyPlateLine(line) {
  const trimmed = line.trim();
  const idx = trimmed.indexOf('PLATE|');
  if (idx === -1) return null;

  const endIdx = trimmed.indexOf('|END', idx);
  if (endIdx === -1) return null;

  const payload = trimmed.slice(idx, endIdx + 4);
  const parts = payload.split('|');
  // Minimum fields: PLATE, partId, solids, w, h, t, vol, holeCount, END (9)
  if (parts.length < 9 || parts[0] !== 'PLATE' || parts[parts.length - 1] !== 'END') {
    return null;
  }

  const partId = parts[1];
  const solids = Number(parts[2]);
  const widthMm = Number(parts[3]);
  const heightMm = Number(parts[4]);
  const thicknessMm = Number(parts[5]);
  const volumeMm3 = Number(parts[6]);
  const holeCount = Number(parts[7]);

  if ([solids, widthMm, heightMm, thicknessMm, volumeMm3, holeCount].some((n) => !Number.isFinite(n))) {
    return null;
  }

  const holeValues = parts.slice(8, parts.length - 1);
  if (holeValues.length !== holeCount * 4) {
    return null;
  }

  const holes = [];
  for (let i = 0; i < holeCount; i += 1) {
    const base = i * 4;
    const xMm = Number(holeValues[base]);
    const yMm = Number(holeValues[base + 1]);
    const diameterMm = Number(holeValues[base + 2]);
    const depthMm = Number(holeValues[base + 3]);
    if ([xMm, yMm, diameterMm, depthMm].some((n) => !Number.isFinite(n))) {
      return null;
    }
    holes.push({ index: i + 1, xMm, yMm, diameterMm, depthMm });
  }

  return {
    format: 'legacy-plate',
    template: 'mounting-plate',
    partId,
    selfCheckStatus: null,
    solids,
    boundingBoxMm: { x: widthMm, y: heightMm, z: thicknessMm },
    volumeMm3,
    surfaceAreaMm2: null,
    holeCount,
    holes,
    issues: [],
    rawLine: payload
  };
}

export function parseCadReportLine(line) {
  const trimmed = line.trim();
  const idx = trimmed.indexOf('CADREPORT|v1|');
  if (idx === -1) return null;

  const payload = trimmed.slice(idx);
  const parts = payload.split('|');
  if (parts.length < 6) return null;

  const template = parts[2];
  const partId = parts[3];
  const selfCheckStatus = parts[4];
  const kv = {};

  for (let i = 5; i < parts.length; i += 1) {
    const eq = parts[i].indexOf('=');
    if (eq === -1) continue;
    const key = parts[i].slice(0, eq).trim();
    const val = parts[i].slice(eq + 1).trim();
    kv[key] = val;
  }

  let boundingBoxMm = null;
  if (kv.box) {
    const dims = kv.box.split('x').map(Number);
    if (dims.length === 3 && dims.every(Number.isFinite)) {
      boundingBoxMm = { x: dims[0], y: dims[1], z: dims[2] };
    }
  }

  const issues =
    !kv.issues || kv.issues === 'NONE'
      ? []
      : kv.issues
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

  return {
    format: 'cadreport-v1',
    template,
    partId,
    selfCheckStatus,
    solids: kv.solids !== undefined ? Number(kv.solids) : null,
    boundingBoxMm,
    volumeMm3: kv.vol !== undefined ? Number(kv.vol) : null,
    surfaceAreaMm2: kv.area !== undefined ? Number(kv.area) : null,
    holeCount: kv.holes !== undefined ? Number(kv.holes) : null,
    holes: null,
    issues,
    rawLine: payload
  };
}

/**
 * Extracts telemetry from raw Onshape FeatureScript Notices text.
 * If both CADREPORT|v1 and legacy PLATE|...|END are present, merges the
 * detailed per-hole measurements from PLATE into the unified measurement object.
 */
export function parseTelemetry(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('Telemetry input is empty');
  }

  const lines = rawText.split(/\r?\n/);
  let cadReport = null;
  let legacyPlate = null;

  for (const line of lines) {
    const cr = parseCadReportLine(line);
    if (cr) cadReport = cr;
    const lp = parseLegacyPlateLine(line);
    if (lp) legacyPlate = lp;
  }

  // Fallback for UI line-wrapped PLATE|...|END notices copied across multiple lines
  if (!legacyPlate && rawText.includes('PLATE|') && rawText.includes('|END')) {
    const start = rawText.indexOf('PLATE|');
    const end = rawText.indexOf('|END', start);
    if (end !== -1) {
      const collapsed = rawText.slice(start, end + 4).replace(/\r?\n\s*/g, '');
      legacyPlate = parseLegacyPlateLine(collapsed);
    }
  }

  if (!cadReport && !legacyPlate) {
    throw new Error('No CADREPORT|v1 or PLATE|...|END telemetry line found in input');
  }

  if (cadReport && legacyPlate) {
    return {
      ...cadReport,
      format: 'combined',
      holes: legacyPlate.holes,
      holeCount: legacyPlate.holeCount,
      boundingBoxMm: cadReport.boundingBoxMm || legacyPlate.boundingBoxMm,
      volumeMm3: Number.isFinite(cadReport.volumeMm3) ? cadReport.volumeMm3 : legacyPlate.volumeMm3,
      solids: Number.isFinite(cadReport.solids) ? cadReport.solids : legacyPlate.solids,
      rawLines: [cadReport.rawLine, legacyPlate.rawLine]
    };
  }

  const chosen = cadReport || legacyPlate;
  return {
    ...chosen,
    rawLines: [chosen.rawLine]
  };
}

export function parseAsmReportLine(line) {
  const trimmed = line.trim();
  const idx = trimmed.indexOf('ASMREPORT|v1|');
  if (idx === -1) return null;

  const payload = trimmed.slice(idx);
  const parts = payload.split('|');
  if (parts.length < 6) return null;

  const kind = parts[2]; // "mate" | "summary"
  const id = parts[3];
  const status = parts[4];
  const kv = {};
  for (let i = 5; i < parts.length; i += 1) {
    const eq = parts[i].indexOf('=');
    if (eq === -1) continue;
    kv[parts[i].slice(0, eq).trim()] = parts[i].slice(eq + 1).trim();
  }

  const issues =
    !kv.issues || kv.issues === 'NONE'
      ? []
      : kv.issues
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

  if (kind === 'mate') {
    return {
      format: 'asmreport-v1',
      kind: 'mate',
      mateId: id,
      status,
      mateType: kv.type || null,
      movingPartId: kv.moving || null,
      fixedPartId: kv.fixed || null,
      errMm: kv.errMm !== undefined ? Number(kv.errMm) : null,
      clash: kv.clash || 'UNKNOWN',
      issues,
      rawLine: payload
    };
  }

  if (kind === 'summary') {
    let boundingBoxMm = null;
    if (kv.box) {
      const dims = kv.box.split('x').map(Number);
      if (dims.length === 3 && dims.every(Number.isFinite)) {
        boundingBoxMm = { x: dims[0], y: dims[1], z: dims[2] };
      }
    }
    return {
      format: 'asmreport-v1',
      kind: 'summary',
      assemblyId: id,
      status,
      partsCount: kv.parts !== undefined ? Number(kv.parts) : null,
      boundingBoxMm,
      volumeMm3: kv.vol !== undefined ? Number(kv.vol) : null,
      interferePairs: kv.interferePairs !== undefined ? Number(kv.interferePairs) : null,
      touchPairs: kv.touchPairs !== undefined ? Number(kv.touchPairs) : null,
      issues,
      rawLine: payload
    };
  }

  return null;
}

/**
 * Parses multi-part assembly FeatureScript Notices containing any mix of:
 *  - CADREPORT|v1|<template>|<partId>|...
 *  - PLATE|<partId>|...|END
 *  - ASMREPORT|v1|mate|<mateId>|...
 *  - ASMREPORT|v1|summary|<assemblyId>|...
 */
export function parseAssemblyTelemetry(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('Assembly telemetry input is empty');
  }
  const lines = rawText.split(/\r?\n/);
  const parts = {};
  const mates = {};
  let summary = null;

  for (const line of lines) {
    const cr = parseCadReportLine(line);
    if (cr) {
      parts[cr.partId] = { ...(parts[cr.partId] || {}), ...cr };
    }
    const lp = parseLegacyPlateLine(line);
    if (lp) {
      parts[lp.partId] = { ...(parts[lp.partId] || {}), ...lp, holes: lp.holes };
    }
    const asm = parseAsmReportLine(line);
    if (asm) {
      if (asm.kind === 'mate') mates[asm.mateId] = asm;
      if (asm.kind === 'summary') summary = asm;
    }
  }

  if (Object.keys(parts).length === 0 && Object.keys(mates).length === 0 && !summary) {
    throw new Error('No CADREPORT|v1 or ASMREPORT|v1 lines found in assembly telemetry input');
  }

  return {
    parts: Object.values(parts),
    partsById: parts,
    mates: Object.values(mates),
    matesById: mates,
    summary
  };
}
