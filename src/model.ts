// Runs the model with ONNX Runtime as WebAssembly: the same files on every system, and nothing to compile.

import { readFileSync } from 'node:fs'
import { setFlagsFromString } from 'node:v8'
import { toPieceNumbers } from './tokenizer.js'
import type { Vocabulary } from './tokenizer.js'

const FILES_FOLDER = new URL('../files/', import.meta.url)

// The model was trained with these words before a question, and with nothing before a document.
const QUESTION_PREFIX = 'Represent this sentence for searching relevant passages: '

// Node compiles WebAssembly quickly first, and again in the background to make it faster. For one question the
// second time only delays the end of the program: 1.6 seconds instead of 0.9.
const QUICK_COMPILATION_FLAG = '--liftoff-only'

/** The part of ONNX Runtime that this uses. Its package has the types, but isn't installed. */
type Tensor = {
  readonly data: Float32Array
  readonly dims: readonly number[]
}

type Session = {
  readonly run: (
    inputs: Readonly<Record<string, Tensor>>,
  ) => Promise<Readonly<Partial<Record<string, Tensor>>>>
}

type Engine = {
  readonly env: { logLevel: string; readonly wasm: { numThreads: number; wasmPaths: string } }
  readonly InferenceSession: {
    readonly create: (
      model: Uint8Array,
      options: Readonly<Record<string, unknown>>,
    ) => Promise<Session>
  }
  readonly Tensor: new (type: 'int64', data: BigInt64Array, dims: readonly number[]) => Tensor
}

type TokenizerFile = {
  readonly model: { readonly vocab: Readonly<Record<string, number>> }
}

/** What a text is for: the model reads questions and documents in different ways. */
export type TextKind = 'question' | 'document'

/** Gives the vector of a text, of length 1. */
export type Embed = (text: string) => Promise<Float32Array>

function readVocabulary(): Vocabulary {
  const text = readFileSync(new URL('tokenizer.json', FILES_FOLDER), 'utf8')
  const { model } = JSON.parse(text) as TokenizerFile

  return new Map(Object.entries(model.vocab))
}

async function loadEngine(): Promise<Engine> {
  const engine = (await import(new URL('ort.wasm.min.mjs', FILES_FOLDER).href)) as Engine

  engine.env.logLevel = 'error'
  engine.env.wasm.numThreads = 1
  engine.env.wasm.wasmPaths = FILES_FOLDER.href

  return engine
}

function toUnitVector(vector: Float32Array): Float32Array {
  const length = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0))

  return vector.map((value) => value / length)
}

export async function openModel(kind: TextKind): Promise<Embed> {
  if (kind === 'question') {
    setFlagsFromString(QUICK_COMPILATION_FLAG)
  }

  const vocabulary = readVocabulary()
  const engine = await loadEngine()

  const session = await engine.InferenceSession.create(
    new Uint8Array(readFileSync(new URL('model.onnx', FILES_FOLDER))),
    {
      executionProviders: ['wasm'],
      // Preparing the model takes longer than it saves for one question.
      graphOptimizationLevel: kind === 'question' ? 'disabled' : 'all',
    },
  )

  return async (text) => {
    const numbers = toPieceNumbers(vocabulary, kind === 'question' ? QUESTION_PREFIX + text : text)
    const dims = [1, numbers.length]
    const toTensor = (values: BigInt64Array) => new engine.Tensor('int64', values, dims)

    const { last_hidden_state: state } = await session.run({
      input_ids: toTensor(BigInt64Array.from(numbers, BigInt)),
      attention_mask: toTensor(new BigInt64Array(numbers.length).fill(1n)),
      token_type_ids: toTensor(new BigInt64Array(numbers.length)),
    })

    if (state === undefined) {
      throw new Error('The model gave no result.')
    }

    // The vector of the start mark stands for the whole text.
    return toUnitVector(state.data.slice(0, state.dims.at(-1)))
  }
}
