// The program that docplan starts. It reads { kind, texts, workers } as JSON, and writes the vector of each text in
// its own line, as base64. A program of its own, so docplan never loads the model or fails with it.

import { readFileSync } from 'node:fs'
import { embedTexts } from './embedTexts.js'
import type { EmbedRequest } from './embedTexts.js'

const STANDARD_INPUT = 0

const vectors = await embedTexts(JSON.parse(readFileSync(STANDARD_INPUT, 'utf8')) as EmbedRequest)

process.stdout.write(
  vectors.map(({ buffer }) => `${Buffer.from(buffer).toString('base64')}\n`).join(''),
)
