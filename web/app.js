(() => {
  const TEMPLATES = {
    'mounting-plate': {
      defaults: { widthMm: 80, heightMm: 50, thicknessMm: 5, holeDiameterMm: 5, holeInsetMm: 8 },
      fields: [
        { key: 'widthMm', label: 'Width (mm)', min: 20, max: 200, step: 1 },
        { key: 'heightMm', label: 'Height (mm)', min: 20, max: 160, step: 1 },
        { key: 'thicknessMm', label: 'Thickness (mm)', min: 1, max: 30, step: 0.5 },
        { key: 'holeDiameterMm', label: 'Hole Diameter (mm)', min: 2, max: 20, step: 0.5 },
        { key: 'holeInsetMm', label: 'Hole Inset (mm)', min: 2, max: 40, step: 0.5 }
      ],
      partId(p) {
        return `P1-${p.widthMm}-${p.heightMm}-${p.thicknessMm}-${p.holeDiameterMm}-${p.holeInsetMm}`;
      },
      analyze(p) {
        const r = p.holeDiameterMm / 2;
        const edgeClear = p.holeInsetMm - r;
        const xWeb = p.widthMm - 2 * p.holeInsetMm - p.holeDiameterMm;
        const yWeb = p.heightMm - 2 * p.holeInsetMm - p.holeDiameterMm;
        const errors = [];
        if (edgeClear < 1.5) errors.push(`Edge clearance ${edgeClear.toFixed(2)} mm < 1.50 mm`);
        if (xWeb < 2.0) errors.push(`X hole web ${xWeb.toFixed(2)} mm < 2.00 mm`);
        if (yWeb < 2.0) errors.push(`Y hole web ${yWeb.toFixed(2)} mm < 2.00 mm`);
        const volumeMm3 = p.widthMm * p.heightMm * p.thicknessMm - 4 * Math.PI * r * r * p.thicknessMm;
        const areaMm2 =
          2 * (p.widthMm * p.heightMm - 4 * Math.PI * r * r) +
          2 * (p.widthMm + p.heightMm) * p.thicknessMm +
          4 * Math.PI * p.holeDiameterMm * p.thicknessMm;
        return {
          valid: errors.length === 0,
          errors,
          box: [p.widthMm, p.heightMm, p.thicknessMm],
          volumeMm3,
          areaMm2,
          minClearanceMm: Math.min(edgeClear, xWeb, yWeb),
          holes: [
            [p.holeInsetMm, p.holeInsetMm],
            [p.widthMm - p.holeInsetMm, p.holeInsetMm],
            [p.holeInsetMm, p.heightMm - p.holeInsetMm],
            [p.widthMm - p.holeInsetMm, p.heightMm - p.holeInsetMm]
          ]
        };
      }
    },
    'l-bracket': {
      defaults: { baseLengthMm: 60, uprightHeightMm: 50, widthMm: 40, thicknessMm: 6, holeDiameterMm: 5, holeEdgeInsetMm: 10 },
      fields: [
        { key: 'baseLengthMm', label: 'Base Length (mm)', min: 25, max: 180, step: 1 },
        { key: 'uprightHeightMm', label: 'Upright Height (mm)', min: 25, max: 180, step: 1 },
        { key: 'widthMm', label: 'Width (mm)', min: 20, max: 140, step: 1 },
        { key: 'thicknessMm', label: 'Wall Thickness (mm)', min: 2, max: 20, step: 0.5 },
        { key: 'holeDiameterMm', label: 'Hole Diameter (mm)', min: 2, max: 16, step: 0.5 },
        { key: 'holeEdgeInsetMm', label: 'Hole Edge Inset (mm)', min: 4, max: 30, step: 0.5 }
      ],
      partId(p) {
        return `LB-${p.baseLengthMm}-${p.uprightHeightMm}-${p.widthMm}-${p.thicknessMm}`;
      },
      analyze(p) {
        const r = p.holeDiameterMm / 2;
        const edge = p.holeEdgeInsetMm - r;
        const widthWeb = p.widthMm - 2 * p.holeEdgeInsetMm - p.holeDiameterMm;
        const baseInner = (p.baseLengthMm - p.holeEdgeInsetMm - r) - p.thicknessMm;
        const upInner = (p.uprightHeightMm - p.holeEdgeInsetMm - r) - p.thicknessMm;
        const errors = [];
        if (edge < 2) errors.push(`Edge clearance ${edge.toFixed(2)} mm < 2.00 mm`);
        if (widthWeb < 2) errors.push(`Width web ${widthWeb.toFixed(2)} mm < 2.00 mm`);
        if (baseInner < 2) errors.push(`Base hole clears wall by ${baseInner.toFixed(2)} mm < 2.00 mm`);
        if (upInner < 2) errors.push(`Upright hole clears base by ${upInner.toFixed(2)} mm < 2.00 mm`);
        const volumeMm3 =
          p.baseLengthMm * p.widthMm * p.thicknessMm +
          (p.uprightHeightMm - p.thicknessMm) * p.widthMm * p.thicknessMm -
          4 * Math.PI * r * r * p.thicknessMm;
        return {
          valid: errors.length === 0,
          errors,
          box: [p.baseLengthMm, p.widthMm, p.uprightHeightMm],
          volumeMm3,
          areaMm2: 0,
          minClearanceMm: Math.min(edge, widthWeb, baseInner, upInner),
          holes: []
        };
      }
    },
    'enclosure-box': {
      defaults: { outerLengthMm: 100, outerWidthMm: 70, outerHeightMm: 35, wallThicknessMm: 3, floorThicknessMm: 3 },
      fields: [
        { key: 'outerLengthMm', label: 'Outer Length (mm)', min: 30, max: 240, step: 1 },
        { key: 'outerWidthMm', label: 'Outer Width (mm)', min: 30, max: 200, step: 1 },
        { key: 'outerHeightMm', label: 'Outer Height (mm)', min: 15, max: 120, step: 1 },
        { key: 'wallThicknessMm', label: 'Wall Thickness (mm)', min: 1, max: 15, step: 0.5 },
        { key: 'floorThicknessMm', label: 'Floor Thickness (mm)', min: 1, max: 15, step: 0.5 }
      ],
      partId(p) {
        return `ENC-${p.outerLengthMm}-${p.outerWidthMm}-${p.outerHeightMm}-W${p.wallThicknessMm}`;
      },
      analyze(p) {
        const innerL = p.outerLengthMm - 2 * p.wallThicknessMm;
        const innerW = p.outerWidthMm - 2 * p.wallThicknessMm;
        const innerH = p.outerHeightMm - p.floorThicknessMm;
        const errors = [];
        if (innerL < 10) errors.push(`Inner cavity L ${innerL.toFixed(2)} mm < 10 mm`);
        if (innerW < 10) errors.push(`Inner cavity W ${innerW.toFixed(2)} mm < 10 mm`);
        if (innerH < 10) errors.push(`Inner cavity H ${innerH.toFixed(2)} mm < 10 mm`);
        const volumeMm3 = p.outerLengthMm * p.outerWidthMm * p.outerHeightMm - innerL * innerW * innerH;
        return {
          valid: errors.length === 0,
          errors,
          box: [p.outerLengthMm, p.outerWidthMm, p.outerHeightMm],
          volumeMm3,
          areaMm2: 0,
          minClearanceMm: Math.min(p.wallThicknessMm, p.floorThicknessMm),
          holes: []
        };
      }
    }
  };

  let currentTemplate = 'mounting-plate';
  let currentParams = { ...TEMPLATES[currentTemplate].defaults };

  const templateSelect = document.getElementById('templateSelect');
  const materialSelect = document.getElementById('materialSelect');
  const paramControls = document.getElementById('paramControls');
  const paramErrors = document.getElementById('paramErrors');
  const paramStatusBadge = document.getElementById('paramStatusBadge');
  const metricsGrid = document.getElementById('metricsGrid');
  const partIdLabel = document.getElementById('partIdLabel');
  const cadSvg = document.getElementById('cadSvg');
  const fsOutput = document.getElementById('fsOutput');
  const telemetryInput = document.getElementById('telemetryInput');
  const compactTokenOut = document.getElementById('compactTokenOut');
  const tokenSavingsOut = document.getElementById('tokenSavingsOut');
  const validationDetails = document.getElementById('validationDetails');
  const sweepSummary = document.getElementById('sweepSummary');
  const sweepTableBody = document.querySelector('#sweepTable tbody');

  function buildControls() {
    const tpl = TEMPLATES[currentTemplate];
    paramControls.innerHTML = '';
    for (const f of tpl.fields) {
      const wrap = document.createElement('div');
      wrap.className = 'param-item';
      wrap.innerHTML = `
        <div class="param-row">
          <label for="num_${f.key}">${f.label}</label>
          <input id="num_${f.key}" type="number" min="${f.min}" max="${f.max}" step="${f.step}" value="${currentParams[f.key]}" />
        </div>
        <input id="rng_${f.key}" type="range" min="${f.min}" max="${f.max}" step="${f.step}" value="${currentParams[f.key]}" />
      `;
      const numEl = wrap.querySelector(`#num_${f.key}`);
      const rngEl = wrap.querySelector(`#rng_${f.key}`);
      const sync = (val) => {
        const n = Number(val);
        if (!Number.isFinite(n)) return;
        currentParams[f.key] = n;
        numEl.value = n;
        rngEl.value = n;
        render();
      };
      numEl.addEventListener('input', (e) => sync(e.target.value));
      rngEl.addEventListener('input', (e) => sync(e.target.value));
      paramControls.appendChild(wrap);
    }
  }

  function generateFsSnippet(tplId, p, partId) {
    if (tplId === 'mounting-plate') {
      return `FeatureScript 3149;
import(path : "onshape/std/geometry.fs", version : "3149.0");

const WIDTH_BOUNDS = { (millimeter) : [5, ${p.widthMm}, 2000] } as LengthBoundSpec;
const HEIGHT_BOUNDS = { (millimeter) : [5, ${p.heightMm}, 2000] } as LengthBoundSpec;
const THICKNESS_BOUNDS = { (millimeter) : [0.5, ${p.thicknessMm}, 500] } as LengthBoundSpec;
const HOLE_DIAM_BOUNDS = { (millimeter) : [0.5, ${p.holeDiameterMm}, 500] } as LengthBoundSpec;
const HOLE_INSET_BOUNDS = { (millimeter) : [1, ${p.holeInsetMm}, 1000] } as LengthBoundSpec;

annotation {
    "Feature Type Name" : "Parametric Mounting Plate (Self-Check)",
    "Feature Name Template" : "Mounting Plate #validationStatus"
}
export const parametricMountingPlate = defineFeature(function(context is Context, id is Id, definition is map)
    precondition
    {
        annotation { "Name" : "Part ID", "Default" : "${partId}" }
        definition.partId is string;
        annotation { "Name" : "Width" }
        isLength(definition.width, WIDTH_BOUNDS);
        annotation { "Name" : "Height" }
        isLength(definition.height, HEIGHT_BOUNDS);
        annotation { "Name" : "Thickness" }
        isLength(definition.thickness, THICKNESS_BOUNDS);
        annotation { "Name" : "Hole Diameter" }
        isLength(definition.holeDiameter, HOLE_DIAM_BOUNDS);
        annotation { "Name" : "Hole Inset" }
        isLength(definition.holeInset, HOLE_INSET_BOUNDS);
    }
    {
        const w = definition.width; const h = definition.height; const t = definition.thickness;
        const d = definition.holeDiameter; const inset = definition.holeInset; const r = d / 2;
        const mm = millimeter; const mm3 = mm * mm * mm;

        fCuboid(context, id + "plate", { "corner1" : vector(0, 0, 0) * mm, "corner2" : vector(w, h, t) });
        const centers = [vector(inset, inset, 0 * mm), vector(w - inset, inset, 0 * mm), vector(inset, h - inset, 0 * mm), vector(w - inset, h - inset, 0 * mm)];
        var holes = [];
        for (var i = 0; i < 4; i += 1) {
            fCylinder(context, id + ("h" ~ i), { "bottomCenter" : vector(centers[i][0], centers[i][1], -1 * mm), "topCenter" : vector(centers[i][0], centers[i][1], t + 1 * mm), "radius" : r });
            holes = append(holes, qCreatedBy(id + ("h" ~ i), EntityType.BODY));
        }
        opBoolean(context, id + "cut", { "tools" : qUnion(holes), "targets" : qCreatedBy(id + "plate", EntityType.BODY), "operationType" : BooleanOperationType.SUBTRACTION });

        const solids = qBodyType(qCreatedBy(id, EntityType.BODY), BodyType.SOLID);
        const bbox = evBox3d(context, { "topology" : solids, "tight" : true });
        const measW = (bbox.maxCorner[0] - bbox.minCorner[0]) / mm;
        const measH = (bbox.maxCorner[1] - bbox.minCorner[1]) / mm;
        const measT = (bbox.maxCorner[2] - bbox.minCorner[2]) / mm;
        const measVol = evVolume(context, { "entities" : solids }) / mm3;
        const expVol = (w/mm)*(h/mm)*(t/mm) - 4 * PI * (d/(2*mm)) * (d/(2*mm)) * (t/mm);
        const ok = size(evaluateQuery(context, solids)) == 1 && abs(measVol - expVol) <= max(expVol * 0.005, 0.1);
        const statusLabel = ok ? "PASS" : "FAIL";

        setFeatureComputedParameter(context, id, { "name" : "validationStatus", "value" : statusLabel });
        println("CADREPORT|v1|mounting-plate|" ~ definition.partId ~ "|" ~ statusLabel ~ "|solids=" ~ size(evaluateQuery(context, solids)) ~ "|box=" ~ measW ~ "x" ~ measH ~ "x" ~ measT ~ "|vol=" ~ measVol ~ "|holes=4|issues=" ~ (ok ? "NONE" : "CHECK_FAILED"));
    });`;
    }
    return `// Run CLI for full canonical FeatureScript:\n//   node src/cli.mjs init ./CAD-Project --template ${tplId} --params '${JSON.stringify(p)}'\n// Part ID: ${partId}`;
  }

  function renderSvg(tplId, p, analysis) {
    const stroke = analysis.valid ? '#38bdf8' : '#ef4444';
    const fill = analysis.valid ? 'rgba(56,189,248,0.14)' : 'rgba(239,68,68,0.14)';

    if (tplId === 'mounting-plate') {
      const scale = Math.min(260 / p.widthMm, 190 / p.heightMm);
      const rw = p.widthMm * scale;
      const rh = p.heightMm * scale;
      const ox = 180 - rw / 2;
      const oy = 160 - rh / 2;
      const holesSvg = analysis.holes
        .map(([hx, hy]) => {
          const cx = ox + hx * scale;
          const cy = oy + rh - hy * scale;
          const cr = Math.max(2, (p.holeDiameterMm / 2) * scale);
          return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${cr.toFixed(1)}" fill="#0c1322" stroke="${stroke}" stroke-width="2" />
                  <line x1="${(cx - cr - 4).toFixed(1)}" y1="${cy.toFixed(1)}" x2="${(cx + cr + 4).toFixed(1)}" y2="${cy.toFixed(1)}" stroke="#64748b" stroke-width="1" />
                  <line x1="${cx.toFixed(1)}" y1="${(cy - cr - 4).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(cy + cr + 4).toFixed(1)}" stroke="#64748b" stroke-width="1" />`;
        })
        .join('');

      // Pseudo-isometric projection on right half
      const isoScale = Math.min(180 / (p.widthMm + p.heightMm), 2.0);
      const ix = 540;
      const iy = 185;
      const proj = (x, y, z) => [
        ix + (x - y) * 0.866 * isoScale,
        iy + (x + y) * 0.42 * isoScale - z * 1.15 * isoScale
      ];
      const topPts = [
        proj(0, 0, p.thicknessMm),
        proj(p.widthMm, 0, p.thicknessMm),
        proj(p.widthMm, p.heightMm, p.thicknessMm),
        proj(0, p.heightMm, p.thicknessMm)
      ].map((pt) => pt.map((v) => v.toFixed(1)).join(',')).join(' ');
      const side1 = [
        proj(p.widthMm, 0, p.thicknessMm),
        proj(p.widthMm, p.heightMm, p.thicknessMm),
        proj(p.widthMm, p.heightMm, 0),
        proj(p.widthMm, 0, 0)
      ].map((pt) => pt.map((v) => v.toFixed(1)).join(',')).join(' ');
      const side2 = [
        proj(0, p.heightMm, p.thicknessMm),
        proj(p.widthMm, p.heightMm, p.thicknessMm),
        proj(p.widthMm, p.heightMm, 0),
        proj(0, p.heightMm, 0)
      ].map((pt) => pt.map((v) => v.toFixed(1)).join(',')).join(' ');

      cadSvg.innerHTML = `
        <text x="24" y="26" fill="#93a4c0" font-size="12" font-family="monospace">TOP VIEW (X × Y)</text>
        <text x="410" y="26" fill="#93a4c0" font-size="12" font-family="monospace">ISOMETRIC PROJECTION</text>
        <line x1="380" y1="16" x2="380" y2="304" stroke="#22304c" stroke-dasharray="4 4" />
        <rect x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="2" rx="2" />
        ${holesSvg}
        <text x="${(ox + rw / 2).toFixed(1)}" y="${(oy + rh + 24).toFixed(1)}" fill="#e2e8f0" font-size="12" text-anchor="middle" font-family="monospace">${p.widthMm} mm</text>
        <text x="${(ox - 16).toFixed(1)}" y="${(oy + rh / 2).toFixed(1)}" fill="#e2e8f0" font-size="12" text-anchor="middle" font-family="monospace" transform="rotate(-90 ${(ox - 16).toFixed(1)} ${(oy + rh / 2).toFixed(1)})">${p.heightMm} mm</text>
        <polygon points="${side1}" fill="rgba(56,189,248,0.22)" stroke="${stroke}" stroke-width="1.5" />
        <polygon points="${side2}" fill="rgba(56,189,248,0.10)" stroke="${stroke}" stroke-width="1.5" />
        <polygon points="${topPts}" fill="${fill}" stroke="${stroke}" stroke-width="2" />
        <text x="560" y="295" fill="#93a4c0" font-size="11" text-anchor="middle" font-family="monospace">Thickness: ${p.thicknessMm} mm | 4× Ø${p.holeDiameterMm} mm @ ${p.holeInsetMm} mm inset</text>
      `;
      return;
    }

    if (tplId === 'l-bracket') {
      const s = Math.min(220 / p.baseLengthMm, 210 / p.uprightHeightMm);
      const L = p.baseLengthMm * s;
      const H = p.uprightHeightMm * s;
      const t = Math.max(4, p.thicknessMm * s);
      const ox = 180 - L / 2;
      const oy = 250;
      const pts = `${ox},${oy} ${ox + L},${oy} ${ox + L},${oy - t} ${ox + t},${oy - t} ${ox + t},${oy - H} ${ox},${oy - H}`;
      cadSvg.innerHTML = `
        <text x="24" y="26" fill="#93a4c0" font-size="12" font-family="monospace">SIDE PROFILE (L × H)</text>
        <polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="2" />
        <text x="${(ox + L / 2).toFixed(1)}" y="${(oy + 24).toFixed(1)}" fill="#e2e8f0" font-size="12" text-anchor="middle" font-family="monospace">Base ${p.baseLengthMm} mm</text>
        <text x="530" y="150" fill="#cbd5e1" font-size="13" text-anchor="middle" font-family="monospace">Width: ${p.widthMm} mm | Wall: ${p.thicknessMm} mm</text>
        <text x="530" y="176" fill="#93a4c0" font-size="12" text-anchor="middle" font-family="monospace">4× Ø${p.holeDiameterMm} mm holes (2 base + 2 upright)</text>
      `;
      return;
    }

    // enclosure-box
    const s = Math.min(250 / p.outerLengthMm, 190 / p.outerWidthMm);
    const L = p.outerLengthMm * s;
    const W = p.outerWidthMm * s;
    const wt = Math.max(2, p.wallThicknessMm * s);
    const ox = 180 - L / 2;
    const oy = 160 - W / 2;
    cadSvg.innerHTML = `
      <text x="24" y="26" fill="#93a4c0" font-size="12" font-family="monospace">TOP VIEW (ENCLOSURE CAVITY)</text>
      <rect x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" width="${L.toFixed(1)}" height="${W.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="2" />
      <rect x="${(ox + wt).toFixed(1)}" y="${(oy + wt).toFixed(1)}" width="${Math.max(4, L - 2 * wt).toFixed(1)}" height="${Math.max(4, W - 2 * wt).toFixed(1)}" fill="#0c1322" stroke="${stroke}" stroke-dasharray="4 3" stroke-width="1.5" />
      <text x="540" y="145" fill="#cbd5e1" font-size="13" text-anchor="middle" font-family="monospace">Outer: ${p.outerLengthMm} × ${p.outerWidthMm} × ${p.outerHeightMm} mm</text>
      <text x="540" y="172" fill="#93a4c0" font-size="12" text-anchor="middle" font-family="monospace">Inner cavity: ${(p.outerLengthMm - 2 * p.wallThicknessMm).toFixed(1)} × ${(p.outerWidthMm - 2 * p.wallThicknessMm).toFixed(1)} × ${(p.outerHeightMm - p.floorThicknessMm).toFixed(1)} mm</text>
    `;
  }

  function render() {
    const tpl = TEMPLATES[currentTemplate];
    const partId = tpl.partId(currentParams);
    const analysis = tpl.analyze(currentParams);
    const density = Number(materialSelect.value);
    const massG = (analysis.volumeMm3 / 1000) * density;

    partIdLabel.textContent = partId;
    paramStatusBadge.textContent = analysis.valid ? 'PARAMS VALID' : 'PARAMS INVALID';
    paramStatusBadge.className = `badge ${analysis.valid ? 'badge-ok' : 'badge-err'}`;

    if (analysis.valid) {
      paramErrors.classList.add('hidden');
      paramErrors.innerHTML = '';
    } else {
      paramErrors.classList.remove('hidden');
      paramErrors.innerHTML = analysis.errors.map((e) => `• ${e}`).join('<br/>');
    }

    metricsGrid.innerHTML = `
      <div class="metric"><div class="metric-label">Bounding Box (mm)</div><div class="metric-value">${analysis.box.join(' × ')}</div></div>
      <div class="metric"><div class="metric-label">Expected Volume</div><div class="metric-value">${analysis.volumeMm3.toFixed(2)} mm³</div></div>
      <div class="metric"><div class="metric-label">Estimated Mass</div><div class="metric-value">${massG.toFixed(2)} g</div></div>
      <div class="metric"><div class="metric-label">Min Clearance</div><div class="metric-value">${analysis.minClearanceMm.toFixed(2)} mm</div></div>
    `;

    renderSvg(currentTemplate, currentParams, analysis);
    fsOutput.textContent = generateFsSnippet(currentTemplate, currentParams, partId);
  }

  function validateRawTelemetry() {
    const raw = telemetryInput.value.trim();
    if (!raw) return;
    const tpl = TEMPLATES[currentTemplate];
    const analysis = tpl.analyze(currentParams);
    const lines = raw.split(/\r?\n/);

    let parsed = null;
    for (const line of lines) {
      const t = line.trim();
      if (t.includes('PLATE|') && t.includes('|END')) {
        const sub = t.slice(t.indexOf('PLATE|'), t.indexOf('|END') + 4).split('|');
        parsed = {
          format: 'legacy-plate',
          partId: sub[1],
          solids: Number(sub[2]),
          box: [Number(sub[3]), Number(sub[4]), Number(sub[5])],
          volumeMm3: Number(sub[6]),
          holeCount: Number(sub[7])
        };
      } else if (t.includes('CADREPORT|v1|')) {
        const sub = t.slice(t.indexOf('CADREPORT|v1|')).split('|');
        const kv = {};
        for (let i = 5; i < sub.length; i += 1) {
          const eq = sub[i].indexOf('=');
          if (eq !== -1) kv[sub[i].slice(0, eq)] = sub[i].slice(eq + 1);
        }
        parsed = {
          format: 'cadreport-v1',
          partId: sub[3],
          solids: Number(kv.solids),
          box: (kv.box || '0x0x0').split('x').map(Number),
          volumeMm3: Number(kv.vol),
          holeCount: Number(kv.holes || 0)
        };
      }
    }

    if (!parsed) {
      compactTokenOut.textContent = 'FAIL Unrecognized telemetry format';
      compactTokenOut.className = 'mono-pill fail';
      validationDetails.textContent = 'Expected CADREPORT|v1|... or PLATE|...|END';
      return;
    }

    const failures = [];
    if (parsed.solids !== 1) failures.push(`Solids=${parsed.solids}, expected 1`);
    ['X', 'Y', 'Z'].forEach((ax, i) => {
      if (Math.abs(parsed.box[i] - analysis.box[i]) > 0.05) {
        failures.push(`Box ${ax} measured ${parsed.box[i]}, expected ${analysis.box[i]}`);
      }
    });
    const volTol = Math.max(analysis.volumeMm3 * 0.005, 0.1);
    if (Math.abs(parsed.volumeMm3 - analysis.volumeMm3) > volTol) {
      failures.push(`Volume ${parsed.volumeMm3.toFixed(2)} vs expected ${analysis.volumeMm3.toFixed(2)}`);
    }

    const compact = failures.length === 0 ? 'PASS' : `FAIL ${failures[0]}`;
    const rawTokens = (raw.match(/[A-Za-z]+|\d{1,3}|[^\sA-Za-z0-9]/g) || []).length;
    const compactTokens = compact === 'PASS' ? 1 : (compact.match(/[A-Za-z]+|\d{1,3}|[^\sA-Za-z0-9]/g) || []).length;
    const red = rawTokens > 0 ? (((rawTokens - compactTokens) / rawTokens) * 100).toFixed(1) : '0';

    compactTokenOut.textContent = compact;
    compactTokenOut.className = `mono-pill ${failures.length === 0 ? 'pass' : 'fail'}`;
    tokenSavingsOut.textContent = `~${red}% fewer tokens (${rawTokens} → ${compactTokens})`;
    validationDetails.textContent = JSON.stringify({ status: failures.length === 0 ? 'PASS' : 'FAIL', failures, parsed, expected: { box: analysis.box, volumeMm3: Number(analysis.volumeMm3.toFixed(4)) } }, null, 2);
  }

  function runLocalSweep() {
    if (currentTemplate !== 'mounting-plate') {
      currentTemplate = 'mounting-plate';
      templateSelect.value = 'mounting-plate';
      currentParams = { ...TEMPLATES['mounting-plate'].defaults };
      buildControls();
    }
    const tpl = TEMPLATES['mounting-plate'];
    const density = Number(materialSelect.value);
    const t0 = performance.now();
    const valid = [];
    let tested = 0;

    for (let w = 60; w <= 105; w += 5) {
      for (let h = 40; h <= 60; h += 5) {
        for (const t of [3, 4, 5, 6]) {
          for (const d of [4, 5, 6]) {
            for (const ins of [6, 8]) {
              tested += 1;
              const p = { widthMm: w, heightMm: h, thicknessMm: t, holeDiameterMm: d, holeInsetMm: ins };
              const a = tpl.analyze(p);
              if (a.valid && a.minClearanceMm >= 3.0) {
                valid.push({
                  partId: tpl.partId(p),
                  params: p,
                  volumeMm3: a.volumeMm3,
                  massG: (a.volumeMm3 / 1000) * density,
                  minClearanceMm: a.minClearanceMm
                });
              }
            }
          }
        }
      }
    }

    valid.sort((a, b) => a.volumeMm3 - b.volumeMm3);
    const ms = Math.max(1, Math.round(performance.now() - t0));
    sweepSummary.textContent = `${tested} tested in ${ms} ms | ${valid.length} valid | 0 API calls`;

    sweepTableBody.innerHTML = '';
    for (const item of valid.slice(0, 8)) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="mono">${item.partId}</td>
        <td>${item.volumeMm3.toFixed(2)}</td>
        <td>${item.massG.toFixed(2)}</td>
        <td>${item.minClearanceMm.toFixed(2)}</td>
        <td><button class="btn btn-small btn-secondary">Load</button></td>
      `;
      tr.querySelector('button').addEventListener('click', () => {
        currentParams = { ...item.params };
        buildControls();
        render();
      });
      sweepTableBody.appendChild(tr);
    }
  }

  templateSelect.addEventListener('change', (e) => {
    currentTemplate = e.target.value;
    currentParams = { ...TEMPLATES[currentTemplate].defaults };
    buildControls();
    render();
  });

  materialSelect.addEventListener('change', render);

  document.getElementById('resetBtn').addEventListener('click', () => {
    currentParams = { ...TEMPLATES[currentTemplate].defaults };
    buildControls();
    render();
  });

  document.getElementById('copyPatchBtn').addEventListener('click', () => {
    navigator.clipboard?.writeText(JSON.stringify(currentParams, null, 2));
  });

  document.getElementById('copyFsBtn').addEventListener('click', () => {
    navigator.clipboard?.writeText(fsOutput.textContent);
  });

  document.getElementById('downloadFsBtn').addEventListener('click', () => {
    const blob = new Blob([fsOutput.textContent], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${partIdLabel.textContent}.fs`;
    a.click();
  });

  document.getElementById('loadSampleReportBtn').addEventListener('click', () => {
    currentTemplate = 'mounting-plate';
    templateSelect.value = 'mounting-plate';
    currentParams = { ...TEMPLATES['mounting-plate'].defaults };
    buildControls();
    render();
    telemetryInput.value =
      'PLATE|P1-80-50-5-5-8|1|80|50|5|19607.300918301276|4|8|8|5.000000000000001|5|72.00000000000001|8|5.000000000000004|5|8|42|5.000000000000001|5|72.00000000000001|42|5.000000000000004|5|END';
    validateRawTelemetry();
  });

  document.getElementById('validateTelemetryBtn').addEventListener('click', validateRawTelemetry);
  document.getElementById('runSweepBtn').addEventListener('click', runLocalSweep);

  buildControls();
  render();
})();
