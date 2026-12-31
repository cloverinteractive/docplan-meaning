// A thread of embedTexts, with its own copy of the model.

import { parentPort, workerData } from 'node:worker_threads'
import { openModel } from './model.js'
import type { TextKind } from './model.js'

export type WorkerRequest = { readonly textIndex: number; readonly text: string }

export type WorkerAnswer = { readonly textIndex: number; readonly vector: Float32Array }

const embed = await openModel(workerData as TextKind)

parentPort?.on('message', ({ textIndex, text }: WorkerRequest) => {
  // An error here isn't caught on purpose: it ends the thread, and embedTexts hears of it.
  void embed(text).then((vector) => {
    parentPort?.postMessage({ textIndex, vector } satisfies WorkerAnswer)
  })
})
