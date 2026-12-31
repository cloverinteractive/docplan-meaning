// Turns a text into the numbers that the model reads, as BERT does: lower case, no accents, split at spaces and
// punctuation, and then each word as the longest pieces that the vocabulary has.

// What the model can read of one text, its two marks included.
const MAX_PIECES = 512
const MAX_WORD_LENGTH = 100

const START_MARK = '[CLS]'
const END_MARK = '[SEP]'
const UNKNOWN_MARK = '[UNK]'

/** What goes before a piece that isn't the start of its word. */
const CONTINUATION = '##'

const ACCENT_PATTERN = /\p{Mn}/gu
const SPACE_PATTERN = /\s/
const INVISIBLE_PATTERN = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}\uFFFD]/u
// BERT also counts symbols such as "$" and "`" as punctuation, but only the ones in ASCII.
const PUNCTUATION_PATTERN = /[\p{P}!-/:-@[-`{-~]/u
// Written without spaces between words: each character is one.
const IDEOGRAPH_PATTERN = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u

export type Vocabulary = ReadonlyMap<string, number>

function readPieceNumber(vocabulary: Vocabulary, piece: string): number {
  const pieceNumber = vocabulary.get(piece)

  if (pieceNumber === undefined) {
    throw new Error(`The vocabulary has no ${piece}.`)
  }

  return pieceNumber
}

function toWords(text: string): readonly string[] {
  const words: string[] = []
  let word = ''

  for (const character of text.normalize('NFD').replace(ACCENT_PATTERN, '').toLowerCase()) {
    const isAlone = PUNCTUATION_PATTERN.test(character) || IDEOGRAPH_PATTERN.test(character)

    if (isAlone || SPACE_PATTERN.test(character)) {
      words.push(word, ...(isAlone ? [character] : []))
      word = ''
    } else if (!INVISIBLE_PATTERN.test(character)) {
      word += character
    }
  }

  return [...words, word].filter((candidate) => candidate.length > 0)
}

/** Tries all the characters from the start on, then one fewer, until the vocabulary has them. */
function findLongestPiece(
  vocabulary: Vocabulary,
  characters: readonly string[],
  start: number,
): { readonly pieceNumber: number; readonly end: number } | undefined {
  const prefix = start === 0 ? '' : CONTINUATION

  for (let end = characters.length; end > start; end -= 1) {
    const pieceNumber = vocabulary.get(prefix + characters.slice(start, end).join(''))

    if (pieceNumber !== undefined) {
      return { pieceNumber, end }
    }
  }

  return undefined
}

/** The word's pieces, such as "send" and "##ing". Undefined when the vocabulary doesn't have all of them. */
function toPieces(vocabulary: Vocabulary, word: string): readonly number[] | undefined {
  const characters = Array.from(word)
  const pieces: number[] = []
  let start = 0

  if (characters.length > MAX_WORD_LENGTH) {
    return undefined
  }

  while (start < characters.length) {
    const piece = findLongestPiece(vocabulary, characters, start)

    if (piece === undefined) {
      return undefined
    }

    pieces.push(piece.pieceNumber)
    start = piece.end
  }

  return pieces
}

/** The numbers of a text, between the start and end marks. What the model can't read is left out. */
export function toPieceNumbers(vocabulary: Vocabulary, text: string): readonly number[] {
  const unknown = [readPieceNumber(vocabulary, UNKNOWN_MARK)]
  const pieces = toWords(text).flatMap((word) => toPieces(vocabulary, word) ?? unknown)

  return [
    readPieceNumber(vocabulary, START_MARK),
    ...pieces.slice(0, MAX_PIECES - 2),
    readPieceNumber(vocabulary, END_MARK),
  ]
}
