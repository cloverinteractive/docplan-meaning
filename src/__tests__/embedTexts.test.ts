// With the real model: what matters is that it runs on this system and still tells meanings apart.

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { embedTexts } from '../embedTexts.js'

const DOCUMENTS = [
  'Offers\nA pro can withdraw a bid until the customer accepts it.',
  'Photos\nA job has up to four pictures, each under ten megabytes.',
  'Sign-in\nThe session ends after thirty days without use.',
]

function toSimilarity(vector: Float32Array, otherVector: Float32Array): number {
  return vector.reduce((sum, value, position) => sum + value * (otherVector[position] ?? 0), 0)
}

describe('embedTexts', () => {
  it('puts a question closest to the text that answers it in other words', async () => {
    const questions = [
      'Can I take back my offer?',
      'How many images may I add?',
      'Why was I logged out?',
    ]

    const documentVectors = await embedTexts({ kind: 'document', texts: DOCUMENTS, workers: 1 })
    const questionVectors = await embedTexts({ kind: 'question', texts: questions, workers: 1 })

    const closest = questionVectors.map((question) => {
      const similarities = documentVectors.map((vector) => toSimilarity(question, vector))

      return similarities.indexOf(Math.max(...similarities))
    })

    assert.deepEqual(closest, [0, 1, 2])
  })

  it('gives the same vectors, in the same order, with several threads', async () => {
    const oneThread = await embedTexts({ kind: 'document', texts: DOCUMENTS, workers: 1 })
    const twoThreads = await embedTexts({ kind: 'document', texts: DOCUMENTS, workers: 2 })

    assert.equal(twoThreads.length, DOCUMENTS.length)

    for (const [position, vector] of oneThread.entries()) {
      assert.ok(toSimilarity(vector, twoThreads[position] ?? new Float32Array()) > 0.9999)
    }
  })

  it('gives vectors of length 1', async () => {
    const [vector = new Float32Array()] = await embedTexts({
      kind: 'document',
      texts: DOCUMENTS.slice(0, 1),
      workers: 1,
    })

    assert.equal(vector.length, 384)
    assert.ok(Math.abs(toSimilarity(vector, vector) - 1) < 0.0001)
  })

  it('gives nothing for no texts', async () => {
    assert.deepEqual(await embedTexts({ kind: 'document', texts: [], workers: 3 }), [])
  })
})
