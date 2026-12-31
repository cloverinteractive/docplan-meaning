// Shares the texts among threads, or does them here when one is enough.

import { once } from 'node:events'
import { Worker } from 'node:worker_threads'
import { openModel } from './model.js'
import type { EmbedRequest } from './request.js'

const WORKER_FILE = new URL('worker.js', import.meta.url)

async function embedHere({ kind, texts }: EmbedRequest): Promise<readonly Float32Array[]> {
  const embed = await openModel(kind)
  const vectors: Float32Array[] = []

  for (const text of texts) {
    vectors.push(await embed(text))
  }

  return vectors
}

/** Sends a text to a thread and waits for its vector. */
async function embedInThread(worker: Worker, text: string): Promise<Float32Array> {
  worker.postMessage(text)

  const [vector] = (await once(worker, 'message')) as [Float32Array]

  return vector
}

/** Only ends when the thread does, and then it fails. Nobody would answer for that thread any more. */
function failWhenItStops(worker: Worker): Promise<never> {
  return new Promise((_, reject) => {
    worker.once('error', reject)

    worker.once('exit', (exitCode) => {
      reject(new Error(`A thread stopped before its work was done, with code ${exitCode}.`))
    })
  })
}

async function embedInThreads(
  { kind, texts }: EmbedRequest,
  workerCount: number,
): Promise<readonly Float32Array[]> {
  const vectors: Float32Array[] = []

  // All the threads take from this same list: each one gets the next text when it is done with its last, so a
  // long text doesn't keep the others waiting.
  const waitingTexts = texts.entries()

  const embedWaitingTexts = async (worker: Worker) => {
    for (const [position, text] of waitingTexts) {
      vectors[position] = await embedInThread(worker, text)
    }
  }

  const workers = Array.from({ length: workerCount }, () => {
    return new Worker(WORKER_FILE, { workerData: kind })
  })

  try {
    await Promise.race([
      Promise.all(workers.map((worker) => embedWaitingTexts(worker))),
      ...workers.map((worker) => failWhenItStops(worker)),
    ])

    return vectors
  } finally {
    await Promise.all(workers.map((worker) => worker.terminate()))
  }
}

/** The vector of each text, in the same order. */
export async function embedTexts(request: EmbedRequest): Promise<readonly Float32Array[]> {
  // Loading the model would take a second.
  if (request.texts.length === 0) {
    return []
  }

  const workerCount = Math.min(request.workers, request.texts.length)

  return workerCount > 1 ? embedInThreads(request, workerCount) : embedHere(request)
}
