/**
 * Pluggable CAD Engine adapter contract.
 * Enables switching between Onshape (FeatureScript), FreeCAD (Python/MCP),
 * and Autodesk Fusion (Python API) without changing the Engineer/Operator
 * reasoning loop or deterministic validation layer.
 */

export class CadEngineAdapter {
  constructor(id, displayName) {
    this.id = id;
    this.displayName = displayName;
  }

  getCapabilities() {
    return {
      id: this.id,
      displayName: this.displayName,
      implemented: false,
      consumesMeteredApiQuota: false,
      supportsSelfCheckingGeometry: false,
      supportsLocalExecution: false,
      notes: ''
    };
  }

  generateSource(_design) {
    throw new Error(`Engine "${this.id}" has not implemented generateSource()`);
  }

  parseTelemetry(_rawOutput) {
    throw new Error(`Engine "${this.id}" has not implemented parseTelemetry()`);
  }

  describeExecutionSteps(_executionPacket) {
    throw new Error(`Engine "${this.id}" has not implemented describeExecutionSteps()`);
  }
}
