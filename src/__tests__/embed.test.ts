// The program, started as docplan does. docplan depends on what it writes and on how it fails.

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

const PROGRAM_PATH = fileURLToPath(new URL('../embed.js', import.meta.url))

const VECTOR_BYTES = 384 * 4

function run(input: string, isDebugging = false) {
  return spawnSync(process.execPath, [PROGRAM_PATH], {
    input,
    encoding: 'utf8',
    env: { ...process.env, DOCPLAN_DEBUG: isDebugging ? '1' : '' },
  })
}

describe('the program', () => {
  it('writes one line for each text, with its vector in base64', () => {
    const request = { kind: 'document', texts: ['Offers', 'Photos\nUp to four.'], workers: 1 }
    const { status, stdout, stderr } = run(JSON.stringify(request))
    const lines = stdout.split('\n')

    assert.equal(stderr, '')
    assert.equal(status, 0)
    assert.equal(lines.length, 3)
    assert.equal(lines[2], '')

    for (const line of lines.slice(0, 2)) {
      assert.equal(Buffer.from(line, 'base64').length, VECTOR_BYTES)
    }
  })

  it('says in one line what is wrong with a request', () => {
    const wrongRequests = [
      '{ "kind": "query", "texts": ["a"], "workers": 1 }',
      '{ "kind": "question", "texts": [5], "workers": 1 }',
      '{ "kind": "question", "texts": ["a"] }',
      'null',
    ]

    for (const input of wrongRequests) {
      const { status, stdout, stderr } = run(input)

      assert.equal(status, 1)
      assert.equal(stdout, '')
      assert.match(stderr, /^The request has to be .*\n$/)
    }
  })

  it('says where it failed only when asked', () => {
    assert.doesNotMatch(run('null').stderr, /request\.js/)
    assert.match(run('null', true).stderr, /request\.js/)
  })
})
