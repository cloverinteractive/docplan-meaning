import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { toPieceNumbers } from '../tokenizer.js'

const PIECES = ['[UNK]', '[CLS]', '[SEP]', 'send', '##ing', 'cafe', '$', '5', '.', '東', '京']
const VOCABULARY = new Map(PIECES.map((piece, pieceIndex) => [piece, pieceIndex]))

function toText(text: string): string {
  return toPieceNumbers(VOCABULARY, text)
    .map((pieceNumber) => PIECES[pieceNumber])
    .join(' ')
}

describe('toPieceNumbers', () => {
  it('splits a word into the longest pieces that the vocabulary has', () => {
    assert.equal(toText('Sending'), '[CLS] send ##ing [SEP]')
  })

  it('reads a word without its accents and its capitals', () => {
    assert.equal(toText('CAFÉ'), '[CLS] cafe [SEP]')
  })

  it('takes each symbol and each ideograph as a word', () => {
    assert.equal(toText('$5. 東京'), '[CLS] $ 5 . 東 京 [SEP]')
  })

  it('marks a word that the vocabulary does not have', () => {
    assert.equal(toText('send zebra'), '[CLS] send [UNK] [SEP]')
    assert.equal(toText('sendx'), '[CLS] [UNK] [SEP]')
  })

  it('keeps the end mark of a text that is too long for the model', () => {
    const numbers = toPieceNumbers(VOCABULARY, 'send '.repeat(600))

    assert.equal(numbers.length, 512)
    assert.equal(numbers.at(-1), PIECES.indexOf('[SEP]'))
  })
})
