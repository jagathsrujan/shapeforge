/**
 * Onshape FeatureScript CAD Engine Adapter.
 * Uses native FeatureScript geometry evaluation and setFeatureComputedParameter()
 * so iterative modeling & validation consume 0 metered Onshape REST/MCP API calls.
 */

import { CadEngineAdapter } from './interface.mjs';
import { getTemplate } from '../templates/index.mjs';
import { parseTelemetry } from '../core/telemetry.mjs';

export class OnshapeAdapter extends CadEngineAdapter {
  constructor() {
    super('onshape', 'Onshape (Native FeatureScript)');
  }

  getCapabilities() {
    return {
      id: this.id,
      displayName: this.displayName,
      implemented: true,
      consumesMeteredApiQuota: false,
      supportsSelfCheckingGeometry: true,
      supportsLocalExecution: false,
      supportedModes: ['assisted_manual', 'supervised_browser_operator'],
      notes:
        'Generates self-checking FeatureScript with evVolume/evBox3d/evArea/evSurfaceDefinition and setFeatureComputedParameter(). ' +
        'Default mode is assisted_manual (user commits in Feature Studio). Review Onshape Terms of Use Section 4 before enabling automated browser actions.'
    };
  }

  generateSource(design) {
    const tpl = getTemplate(design.template || 'mounting-plate');
    return tpl.generateFeatureScript(design.parameters || {});
  }

  parseTelemetry(rawOutput) {
    return parseTelemetry(rawOutput);
  }

  describeExecutionSteps(executionPacket) {
    const targetStudio = executionPacket.target?.featureStudioName || 'Feature Studio 1';
    const partStudio = executionPacket.target?.partStudioName || 'Part Studio 1';
    const mode = executionPacket.mode || 'assisted_manual';

    return {
      engine: this.id,
      mode,
      revision: executionPacket.revision,
      complianceNotice:
        'Onshape Terms of Use (Section 4) prohibit unauthorized automated access to the service, and Onshape Free plans are non-commercial with public documents. ' +
        'Use assisted_manual mode by default or operate supervised/authorized sessions only.',
      steps: [
        `Verify open document matches target (${executionPacket.target?.documentUrl || 'confirm document URL in browser'}) and tab "${targetStudio}".`,
        `Replace Feature Studio contents with ${executionPacket.source} (revision ${executionPacket.revision}, SHA-256 prefix ${(executionPacket.safeguards?.modelSha256 || '').slice(0, 12)}).`,
        'Click Commit in Feature Studio and wait for syntax/compilation check to finish with 0 errors.',
        `Ensure "${partStudio}" is monitored (or switch to "${partStudio}" and insert/regenerate the custom feature).`,
        'Confirm the Feature Tree badge shows PASS/FAIL from setFeatureComputedParameter() and regeneration spinner has stopped.',
        'Copy the FeatureScript Notices output containing CADREPORT|v1|... (and PLATE|...|END if enabled) and pass it to `shapeforge record-result`.'
      ]
    };
  }
}
