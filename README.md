# docplan-meaning

**An optional add-on for [docplan](https://github.com/cloverinteractive/docplan): it finds a section by what it means, also when the question uses other words.**

docplan searches for the words in a question. That works well when the document uses the same ones, and less when someone asks "can I take back an offer?" and the document says "withdrawing a bid". This package adds a small model that compares meanings.

The model runs on your computer. There is no account and no key, and your documents are never sent anywhere.

## Install

It needs docplan 0.5.0 or later, and Node 22.16 or later.

```sh
npm install --save-dev @cloverinteractive/docplan-meaning
npx --no -- docplan index
```

`docplan index` gets your documents ready. After that, search as always: `docplan search "<the question>"`. When a few sections change, the next search updates them in the background. Until then, they are found by their words. After a change to many documents, docplan asks you to run `docplan index` again: it only does the sections that changed.

## Is it worth it?

It is for projects with many documents, where people or agents ask in everyday words. With a few documents, docplan alone is enough.

We measured it with copies of two projects: a web app and its API with more than 60 documents, and a small website. Each number says how many questions found the right section first:

| Questions                      | docplan | With this add-on | Tokens to the answer |
| ------------------------------ | ------- | ---------------- | -------------------- |
| Web app, 148 in everyday words | 32      | 43               | -23%                 |
| Web app, 58 of its own         | 39      | 42               | -10%                 |
| Web app, 54 of them reworded   | 35      | 40               | -13%                 |
| Website, 16 of its own         | 12      | 13               | -2%                  |
| Website, 12 in everyday words  | 3       | 6                | -21%                 |

No right section dropped out of the first five results. We chose how much the meaning counts with these same questions, so expect somewhat less in your project. `docplan benchmark` measures it with your own questions.

## What it costs

| What                          | How much                                                              |
| ----------------------------- | --------------------------------------------------------------------- |
| Download and installed size   | 27 MB, and 44 MB on disk. The model comes in the package              |
| Each search                   | About a second more. A search for a code name doesn't use the model   |
| The first `docplan index`     | About two minutes for the web app, with six threads                   |
| Memory during the first index | About 0.7 GB with three threads, the most that it uses unless you ask |

Times are from a 2019 laptop with an Intel processor.

## What it doesn't do

- **It only reads English well.** The model was trained with English text, and we haven't tested others.
- **It doesn't write or summarize.** It turns a text into numbers, and docplan compares them.
- **It isn't for searching code.** To find a name or a place in the code, use ripgrep or grep.

## How it works

docplan starts the program of this package, passes it texts as JSON, and gets back a vector for each one. The model is [bge-small-en-v1.5](https://huggingface.co/BAAI/bge-small-en-v1.5), and it runs with [ONNX Runtime](https://onnxruntime.ai) as WebAssembly. So the same files work on Windows, macOS and Linux, with nothing to compile and no npm dependencies.

It has its own versions, apart from docplan's. When one of them is too old for the other, docplan says so.

## Development

See [Contributing](CONTRIBUTING.md).

## License

[MIT](LICENSE). The engine and the model are by others, also under MIT: see [the notice](NOTICE.md).
