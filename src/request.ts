// What docplan asks for. Another version of docplan can send something else, so it is checked before the model loads.

const TEXT_KINDS = ['question', 'document'] as const

/** What a text is for: the model reads questions and documents in different ways. */
export type TextKind = (typeof TEXT_KINDS)[number]

export type EmbedRequest = {
  readonly kind: TextKind
  readonly texts: readonly string[]
  /** How many threads share the work. Each one loads the model, which takes about 200 MB. */
  readonly workers: number
}

function isEmbedRequest(value: unknown): value is EmbedRequest {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const { kind, texts, workers } = value as Partial<Record<keyof EmbedRequest, unknown>>

  return (
    TEXT_KINDS.some((textKind) => textKind === kind) &&
    Array.isArray(texts) &&
    texts.every((text) => typeof text === 'string') &&
    Number.isInteger(workers) &&
    Number(workers) > 0
  )
}

export function readRequest(input: string): EmbedRequest {
  const request: unknown = JSON.parse(input)

  if (!isEmbedRequest(request)) {
    throw new Error(
      'The request has to be { "kind": "question" or "document", "texts": [...], "workers": 1 or more }.',
    )
  }

  return request
}
