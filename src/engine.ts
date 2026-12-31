// ONNX Runtime, the engine that runs the model. As WebAssembly: the same files on every system, and nothing to
// compile.

import { FILES_FOLDER } from './filesFolder.js'

// Only the part that this package uses. ONNX Runtime has its own types, but isn't installed: fetchFiles.js
// downloads the three files that are needed.

export type Tensor = {
  readonly data: Float32Array
  readonly dims: readonly number[]
}

/** A model that is loaded. */
export type Session = {
  readonly run: (
    inputs: Readonly<Record<string, Tensor>>,
  ) => Promise<Readonly<Partial<Record<string, Tensor>>>>
}

export type Engine = {
  readonly env: { logLevel: string; readonly wasm: { numThreads: number; wasmPaths: string } }
  readonly InferenceSession: {
    readonly create: (
      model: Uint8Array,
      options: Readonly<Record<string, unknown>>,
    ) => Promise<Session>
  }
  readonly Tensor: new (type: 'int64', data: BigInt64Array, dims: readonly number[]) => Tensor
}

export async function loadEngine(): Promise<Engine> {
  const engine = (await import(new URL('ort.wasm.min.mjs', FILES_FOLDER).href)) as Engine

  engine.env.logLevel = 'error'
  // The threads are ours (embedTexts.ts), each with its own engine.
  engine.env.wasm.numThreads = 1
  engine.env.wasm.wasmPaths = FILES_FOLDER.href

  return engine
}
