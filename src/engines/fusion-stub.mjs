/**
 * Pluggable Autodesk Fusion Python API adapter stub.
 */

import { CadEngineAdapter } from './interface.mjs';

export class FusionAdapterStub extends CadEngineAdapter {
  constructor() {
    super('fusion', 'Autodesk Fusion (Pluggable Python API Adapter Stub)');
  }

  getCapabilities() {
    return {
      id: this.id,
      displayName: this.displayName,
      implemented: false,
      stub: true,
      consumesMeteredApiQuota: false,
      supportsSelfCheckingGeometry: true,
      supportsLocalExecution: true,
      notes:
        'Adapter interface stub. Implement generateSource() using adsk.core / adsk.fusion to build geometry and print CADREPORT|v1|... from BRepBody.volume and boundingBox.'
    };
  }

  generateSource(design) {
    const p = design.parameters || {};
    return [
      '# Autodesk Fusion adapter stub — implement with adsk.core & adsk.fusion',
      `# Template: ${design.template}, Part ID: ${p.partId || 'UNKNOWN'}`,
      'import adsk.core, adsk.fusion',
      'raise NotImplementedError("FusionAdapterStub: connect your Fusion add-in/script runner here.")'
    ].join('\n');
  }

  describeExecutionSteps(executionPacket) {
    return {
      engine: this.id,
      mode: 'local_engine',
      revision: executionPacket.revision,
      steps: [
        'Execute Fusion Python script via Fusion add-in bridge.',
        'Capture CADREPORT|v1|... output and pass to `shapeforge record-result`.'
      ]
    };
  }
}
