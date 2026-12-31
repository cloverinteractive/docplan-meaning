// A thread of embedTexts, with its own copy of the model. It gets one text at a time and answers with its vector.

import { parentPort, workerData } from 'node:worker_threads'
import { openModel } from './model.js'
import type { TextKind } from './request.js'

const embed = await openModel(workerData as TextKind)

parentPort?.on('message', (text: string) => {
  // An error here isn't caught on purpose: it ends the thread, and embedTexts hears of it.
  void embed(text).then((vector) => {
    parentPort?.postMessage(vector)
  })
})
