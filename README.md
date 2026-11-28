# highlightjs-factor &middot; [![GitHub license](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/exercism/highlightjs-factor/blob/main/LICENSE) [![npm version](https://img.shields.io/npm/v/@exercism/highlightjs-factor.svg?style=flat)](https://www.npmjs.com/package/@exercism/highlightjs-factor)

This repository contains a highlight.js plugin for the [Factor language](https://factorcode.org/).

## Installation

To install the package, run:

```shell
npm install @exercism/highlightjs-factor
```

Then register the language under the name `factor`:

```javascript
import hljs from "highlight.js";
import hljsDefineFactor from "@exercism/highlightjs-factor";

hljs.registerLanguage("factor", hljsDefineFactor);
```

The grammar uses no regex lookbehind, so it loads in every browser that highlight.js supports.

## Tests

To run the tests, run:

```shell
bun test
```

Each file in `test/markup` is some Factor code, and the `.expected` file next to it is the HTML that highlight.js should produce from it.
The `solution-*` files are example solutions from the [Exercism Factor track](https://github.com/exercism/factor).

To check the grammar against every example solution in a checkout of the Factor track, run:

```shell
bun bin/render-solutions path/to/factor path/to/output-dir
```

It lists the words given each highlight.js scope, so a word with the wrong colour stands out, and writes each solution's HTML to the output directory.

## Publish on NPM

To publish the package, run:

```shell
bun publish
```

## Local development

First, install the dependencies:

```shell
bun install
```

Then run:

```shell
bun dev
```

This will start a [Vite dev server](https://vite.dev/) that shows some highlighted Factor code.
