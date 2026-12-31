// Turns one text into its vector, with the model (bge-small-en-v1.5).

import { readFileSync } from 'node:fs'
import { setFlagsFromString } from 'node:v8'
import { loadEngine } from './engine.js'
import type { Engine, Session, Tensor } from './engine.js'
import { FILES_FOLDER } from './filesFolder.js'
import type { TextKind } from './request.js'
import { toPieceNumbers } from './tokenizer.js'
import type { Vocabulary } from './tokenizer.js'

// The model was trained with these words before a question, and with nothing before a document.
const QUESTION_PREFIX = 'Represent this sentence for searching relevant passages: '

// Node compiles WebAssembly quickly first, and again in the background to make it faster. For one question the
// second time only delays the end of the program: 1.6 seconds instead of 0.9.
const QUICK_COMPILATION_FLAG = '--liftoff-only'

type TokenizerFile = {
  readonly model: { readonly vocab: Readonly<Record<string, number>> }
}

/** Gives the vector of a text, of length 1. */
export type Embed = (text: string) => Promise<Float32Array>

function readVocabulary(): Vocabulary {
  const text = readFileSync(new URL('tokenizer.json', FILES_FOLDER), 'utf8')
  const { model } = JSON.parse(text) as TokenizerFile

  return new Map(Object.entries(model.vocab))
}

/** With length 1, two vectors can be compared by multiplying them. */
function toUnitVector(vector: Float32Array): Float32Array {
  const length = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0))

  return vector.map((value) => value / length)
}

/** What the model asks for: the numbers of the text, which of them to read (all), and which text each is from. */
function toInputs(engine: Engine, numbers: readonly number[]): Readonly<Record<string, Tensor>> {
  const dims = [1, numbers.length]
  const toTensor = (values: BigInt64Array) => new engine.Tensor('int64', values, dims)

  return {
    input_ids: toTensor(BigInt64Array.from(numbers, BigInt)),
    attention_mask: toTensor(new BigInt64Array(numbers.length).fill(1n)),
    token_type_ids: toTensor(new BigInt64Array(numbers.length)),
  }
}

/** The model gives a vector for each number. The first one, of the start mark, stands for the whole text. */
async function readFirstVector(
  session: Session,
  inputs: Readonly<Record<string, Tensor>>,
): Promise<Float32Array> {
  const { last_hidden_state: vectors } = await session.run(inputs)

  if (vectors === undefined) {
    throw new Error('The model gave no result.')
  }

  const vectorLength = vectors.dims.at(-1)

  return vectors.data.slice(0, vectorLength)
}

/** Loads the model, which takes most of a second. After that, each text is quick. */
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

  const prefix = kind === 'question' ? QUESTION_PREFIX : ''

  return async (text) => {
    const numbers = toPieceNumbers(vocabulary, prefix + text)
    const vector = await readFirstVector(session, toInputs(engine, numbers))

    return toUnitVector(vector)
  }
}
