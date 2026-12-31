import { Worker } from 'node:worker_threads'
import { openModel } from './model.js'
import type { TextKind } from './model.js'
import type { WorkerAnswer, WorkerRequest } from './worker.js'

const WORKER_FILE = new URL('worker.js', import.meta.url)

export type EmbedRequest = {
  readonly kind: TextKind
  readonly texts: readonly string[]
  /** How many threads share the work. Each one loads the model, which takes about 200 MB. */
  readonly workers: number
}

async function embedHere({ kind, texts }: EmbedRequest): Promise<readonly Float32Array[]> {
  const embed = await openModel(kind)
  const vectors: Float32Array[] = []

  for (const text of texts) {
    vectors.push(await embed(text))
  }

  return vectors
}

/** Each thread takes the next text when it is done with one, so a long text doesn't keep the others waiting. */
function embedInThreads(
  { kind, texts }: EmbedRequest,
  workerCount: number,
): Promise<readonly Float32Array[]> {
  const vectors: Float32Array[] = []
  let nextIndex = 0
  let doneCount = 0

  const workers = Array.from({ length: workerCount }, () => {
    return new Worker(WORKER_FILE, { workerData: kind })
  })

  const work = new Promise<readonly Float32Array[]>((resolve, reject) => {
    const sendNext = (worker: Worker) => {
      const text = texts[nextIndex]

      if (text !== undefined) {
        worker.postMessage({ textIndex: nextIndex, text } satisfies WorkerRequest)
        nextIndex += 1
      }
    }

    for (const worker of workers) {
      worker.on('error', reject)

      worker.on('message', ({ textIndex, vector }: WorkerAnswer) => {
        vectors[textIndex] = vector
        doneCount += 1

        if (doneCount === texts.length) {
          resolve(vectors)
        } else {
          sendNext(worker)
        }
      })

      sendNext(worker)
    }
  })

  return work.finally(() => Promise.all(workers.map((worker) => worker.terminate())))
}

/** The vector of each text, in the same order. */
export async function embedTexts(request: EmbedRequest): Promise<readonly Float32Array[]> {
  const workerCount = Math.min(request.workers, request.texts.length)

  return workerCount > 1 ? embedInThreads(request, workerCount) : embedHere(request)
}
