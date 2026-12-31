// The program that docplan starts. It reads { kind, texts, workers } as JSON, and writes the vector of each text in
// its own line, as base64. A program of its own, so docplan never loads the model or fails with it.
//
// embed.ts        reads the request, and writes the vectors or the error
// request.ts      checks the request
// embedTexts.ts   shares the texts among threads (worker.ts)
// model.ts        turns one text into its vector
// tokenizer.ts    turns a text into the numbers that the model reads
// engine.ts       loads ONNX Runtime, which runs the model

import { readFileSync } from 'node:fs'
import { embedTexts } from './embedTexts.js'
import { readRequest } from './request.js'

const STANDARD_INPUT = 0

function toLine({ buffer, byteOffset, byteLength }: Float32Array): string {
  return `${Buffer.from(buffer, byteOffset, byteLength).toString('base64')}\n`
}

/** One line, since docplan shows it to an agent. With DOCPLAN_DEBUG, also where it happened. */
function toErrorText(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error)
  }

  return process.env.DOCPLAN_DEBUG ? (error.stack ?? error.message) : error.message
}

try {
  const vectors = await embedTexts(readRequest(readFileSync(STANDARD_INPUT, 'utf8')))

  process.stdout.write(vectors.map((vector) => toLine(vector)).join(''))
} catch (error) {
  process.stderr.write(`${toErrorText(error)}\n`)
  process.exitCode = 1
}
