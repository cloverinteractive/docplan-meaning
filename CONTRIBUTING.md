# Contributing

## Before a pull request

```sh
npm install
npm test
npm run typecheck
npm run lint
npm run format:check
```

They have to pass on Node 22.16, the oldest version that it supports. The first `npm test` downloads the engine and the
model, about 46 MB. It has no dependencies at runtime, and a new one needs a very good reason: size is why this package
is apart from docplan.

## What goes here, and what goes in docplan

| The change is about                                            | Where                                                                                                             |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| The model, its engine, or how a text is read                   | Here                                                                                                              |
| How documents are split, stored, compared or shown             | [docplan](https://github.com/cloverinteractive/docplan)                                                           |
| An idea to find more, such as another way to mix both rankings | [docplan's contributing](https://github.com/cloverinteractive/docplan/blob/master/CONTRIBUTING.md#trying-an-idea) |

## How docplan calls it

`docplan` in `package.json` says how:

- `protocol`: raise it when an older docplan couldn't use this version any more. docplan needs a release for it too.
- `program`: what docplan starts. It reads `{ "kind": "question" or "document", "texts": [...], "workers": 3 }` from its
  input, and writes one line for each text: its vector as 32-bit floats, in base64.
- `model`: change it whenever the vectors change, also with the same model in another version or another tokenizer. Every
  project then makes its vectors again, since old and new ones can't be compared.

## Finding out what fails

docplan shows one line when this program fails. `DOCPLAN_DEBUG=1` adds where it happened:

```sh
DOCPLAN_DEBUG=1 docplan search "can I take back an offer"
```

To run the program without docplan, after `npm run build`:

```sh
echo '{ "kind": "question", "texts": ["can I take back an offer"], "workers": 1 }' | node dist/embed.js
```

The start of `src/embed.ts` says what each file does. With `"workers": 1`, everything happens in one thread, which is easier
to follow with a debugger.

## Changing the model or the engine

`files.json` has the address and the checksum of each file. Point it to a fixed version, never to the latest one. Git
doesn't have the files themselves.

A new model stays only if docplan's benchmark says so, on two projects: the right section comes first more often, none is
lost from the first five, and the tokens don't go up. Write its size and its license in the pull request, and update
[the notice](NOTICE.md).

We also tried all-MiniLM-L6-v2. It takes 11 MB less, but it lost right answers that bge-small-en-v1.5 found.

## Releasing

1. Raise the version in `package.json`, and merge it.
2. `npm publish` downloads the files, checks them and packs them.
3. Create the tag and the GitHub release, such as `v1.0.1`. The release copies the package to GitHub Packages.
