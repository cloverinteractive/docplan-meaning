// Downloads the engine and the model into files/, before the package is packed. Too big for git, so files.json
// says where each one comes from and its checksum: another content is never packed.

import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import process from 'node:process'
import { URL } from 'node:url'

const FOLDER = new URL('files/', import.meta.url)

function toChecksum(content) {
  return createHash('sha256').update(content).digest('hex')
}

async function fetchFile({ name, url, sha256 }) {
  const path = new URL(name, FOLDER)

  if (existsSync(path) && toChecksum(readFileSync(path)) === sha256) {
    return `${name}: already here`
  }

  const response = await globalThis.fetch(url)

  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}.`)
  }

  const content = Buffer.from(await response.arrayBuffer())

  if (toChecksum(content) !== sha256) {
    throw new Error(`${url} isn't the file that files.json describes: its checksum is another one.`)
  }

  writeFileSync(path, content)

  return `${name}: downloaded`
}

const files = JSON.parse(readFileSync(new URL('files.json', import.meta.url), 'utf8'))

mkdirSync(FOLDER, { recursive: true })

const results = await Promise.all(files.map((file) => fetchFile(file)))

process.stdout.write(`${results.join('\n')}\n`)
