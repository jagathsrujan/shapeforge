/**
 * Pluggable FreeCAD local adapter stub.
 * Provides a clean extension seam for wiring local FreeCAD Python / FreeCAD MCP
 * execution into the exact same design.json -> validation.json loop.
 */

import { CadEngineAdapter } from './interface.mjs';

export class FreeCADAdapterStub extends CadEngineAdapter {
  constructor() {
    super('freecad', 'FreeCAD (Pluggable Local Python/MCP Adapter Stub)');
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
        'Adapter interface stub. Implement generateSource() to emit FreeCAD Python Part/PartDesign code that prints CADREPORT|v1|... via App.ActiveDocument / Shape.Volume / BoundBox, and invoke headless `freecadcmd` or FreeCAD MCP.'
    };
  }

  generateSource(design) {
    const p = design.parameters || {};
    return [
      '# FreeCAD adapter stub — replace with full FreeCAD Part/PartDesign script',
      `# Template: ${design.template}, Part ID: ${p.partId || 'UNKNOWN'}`,
      'import FreeCAD, Part',
      '# Emit CADREPORT|v1|<template>|<partId>|PASS|solids=1|box=WxHxT|vol=...|area=...|holes=...|issues=NONE',
      'raise NotImplementedError("FreeCADAdapterStub: connect your local FreeCAD Python/MCP backend here.")'
    ].join('\n');
  }

  describeExecutionSteps(executionPacket) {
    return {
      engine: this.id,
      mode: 'local_engine',
      revision: executionPacket.revision,
      steps: [
        'Run generated Python macro via headless `freecadcmd` or local FreeCAD MCP server.',
        'Capture stdout CADREPORT|v1|... line and feed to `shapeforge record-result`.'
      ]
    };
  }
}
