/**
 * Template registry and parameter-only patching helper.
 */

import {
  DEFAULT_MOUNTING_PLATE_PARAMS,
  normalizeMountingPlateParams,
  validateMountingPlateParams,
  computeMountingPlateGeometry,
  generateMountingPlateFeatureScript
} from './mounting-plate.mjs';
import {
  DEFAULT_L_BRACKET_PARAMS,
  normalizeLBracketParams,
  validateLBracketParams,
  computeLBracketGeometry,
  generateLBracketFeatureScript
} from './l-bracket.mjs';
import {
  DEFAULT_ENCLOSURE_PARAMS,
  normalizeEnclosureParams,
  validateEnclosureParams,
  computeEnclosureGeometry,
  generateEnclosureFeatureScript
} from './enclosure-box.mjs';
import {
  DEFAULT_CUSTOM_PARAMS,
  normalizeCustomParams,
  validateCustomParams,
  computeCustomGeometry,
  generateCustomFeatureScript
} from './custom-harness.mjs';

export const TEMPLATES = {
  'mounting-plate': {
    id: 'mounting-plate',
    name: '4-Hole Parametric Mounting Plate',
    defaults: DEFAULT_MOUNTING_PLATE_PARAMS,
    normalize: normalizeMountingPlateParams,
    validate: validateMountingPlateParams,
    compute: computeMountingPlateGeometry,
    generateFeatureScript: generateMountingPlateFeatureScript
  },
  'l-bracket': {
    id: 'l-bracket',
    name: 'Parametric L-Bracket',
    defaults: DEFAULT_L_BRACKET_PARAMS,
    normalize: normalizeLBracketParams,
    validate: validateLBracketParams,
    compute: computeLBracketGeometry,
    generateFeatureScript: generateLBracketFeatureScript
  },
  'enclosure-box': {
    id: 'enclosure-box',
    name: 'Parametric Enclosure Box',
    defaults: DEFAULT_ENCLOSURE_PARAMS,
    normalize: normalizeEnclosureParams,
    validate: validateEnclosureParams,
    compute: computeEnclosureGeometry,
    generateFeatureScript: generateEnclosureFeatureScript
  },
  custom: {
    id: 'custom',
    name: 'Universal Custom Self-Check Harness',
    defaults: DEFAULT_CUSTOM_PARAMS,
    normalize: normalizeCustomParams,
    validate: validateCustomParams,
    compute: computeCustomGeometry,
    generateFeatureScript: generateCustomFeatureScript
  }
};

export function getTemplate(templateId) {
  const tpl = TEMPLATES[templateId];
  if (!tpl) {
    throw new Error(`Unknown template "${templateId}". Available: ${Object.keys(TEMPLATES).join(', ')}`);
  }
  return tpl;
}

export function listTemplates() {
  return Object.values(TEMPLATES).map(({ id, name, defaults }) => ({ id, name, defaults }));
}

/**
 * Parameter-only patch helper: merges partial parameter diffs without
 * requiring an LLM to rewrite the full design specification.
 * Also supports short alias keys from the design discussions (width -> widthMm, etc.).
 */
const PARAM_ALIASES = {
  width: 'widthMm',
  height: 'heightMm',
  thickness: 'thicknessMm',
  holeDiameter: 'holeDiameterMm',
  holeInset: 'holeInsetMm',
  inset: 'holeInsetMm',
  baseLength: 'baseLengthMm',
  uprightHeight: 'uprightHeightMm',
  outerLength: 'outerLengthMm',
  outerWidth: 'outerWidthMm',
  outerHeight: 'outerHeightMm',
  wallThickness: 'wallThicknessMm',
  floorThickness: 'floorThicknessMm'
};

export function applyParameterPatch(currentDesign, patch = {}) {
  const templateId = patch.template || currentDesign.template || 'mounting-plate';
  const tpl = getTemplate(templateId);
  const mergedParams = { ...(currentDesign.parameters || {}) };

  const rawPatchParams = patch.parameters ? patch.parameters : patch;
  let resetPartId = false;

  for (const [k, v] of Object.entries(rawPatchParams)) {
    if (k === 'template' || k === 'revision' || k === 'engine') continue;
    const mappedKey = PARAM_ALIASES[k] && !(k in tpl.defaults) ? PARAM_ALIASES[k] : k;
    mergedParams[mappedKey] = v;
    if (mappedKey !== 'partId' && !('partId' in rawPatchParams)) {
      resetPartId = true;
    }
  }

  if (resetPartId && templateId !== 'custom') {
    mergedParams.partId = null;
  }

  const normalized = tpl.normalize(mergedParams);
  const validation = tpl.validate(normalized);

  return {
    ...currentDesign,
    template: templateId,
    revision: (Number(currentDesign.revision) || 0) + 1,
    updatedAt: new Date().toISOString(),
    parameters: validation.params,
    analyticalValidation: {
      valid: validation.valid,
      errors: validation.errors
    },
    expectedGeometry: validation.metrics
  };
}
