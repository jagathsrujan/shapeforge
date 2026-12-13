import { OnshapeAdapter } from './onshape.mjs';
import { FreeCADAdapterStub } from './freecad-stub.mjs';
import { FusionAdapterStub } from './fusion-stub.mjs';

const REGISTRY = {
  onshape: new OnshapeAdapter(),
  freecad: new FreeCADAdapterStub(),
  fusion: new FusionAdapterStub()
};

export function getEngine(engineId = 'onshape') {
  const adapter = REGISTRY[engineId];
  if (!adapter) {
    throw new Error(`Unknown engine "${engineId}". Available: ${Object.keys(REGISTRY).join(', ')}`);
  }
  return adapter;
}

export function listEngines() {
  return Object.values(REGISTRY).map((e) => e.getCapabilities());
}
