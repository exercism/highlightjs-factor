/*
Language: Factor
Description: A concatenative, stack-based programming language
Category: scripting
Author: Exercism
Website: https://factorcode.org/
*/

import { type HLJSApi, type Language, type Mode } from "highlight.js";

// Factor words are separated by whitespace, and almost any character can be
// part of a word. Every rule below ends with this lookahead, so that it only
// matches a whole word: `i!` is a word, but `!` on its own starts a comment.
const END_OF_WORD = /(?=\s|$)/.source;

const word = (pattern: string): RegExp =>
  new RegExp(`(?:${pattern})${END_OF_WORD}`);

const escapeWord = (w: string): string =>
  w.replace(/[-[\]{}()*+?.,\\^$|#]/g, "\\$&");

const anyOf = (words: string[]): RegExp =>
  word(words.map(escapeWord).join("|"));

// Shuffle words, dataflow combinators and conditionals from the `kernel` and
// `combinators` vocabularies, and basic arithmetic. Almost every Factor
// program uses these words.
const BUILT_INS = [
  "drop", "2drop", "3drop", "4drop", "nip", "2nip",
  "dup", "2dup", "3dup", "4dup", "dupd", "over", "2over", "pick",
  "swap", "swapd", "rot", "-rot",
  "dip", "2dip", "3dip", "4dip", "keep", "2keep", "3keep", "4keep",
  "bi", "2bi", "3bi", "bi@", "2bi@", "bi*", "2bi*",
  "tri", "2tri", "3tri", "tri@", "2tri@", "tri*", "2tri*",
  "bi-curry", "bi-curry@", "bi-curry*", "tri-curry", "tri-curry@", "tri-curry*",
  "cleave", "2cleave", "3cleave", "spread",
  "curry", "2curry", "3curry", "compose", "prepose",
  "call", "execute", "?execute",
  "if", "when", "unless", "if*", "when*", "unless*", "?if", "?",
  "cond", "case", "loop", "while", "until", "do",
  "and", "or", "xor", "not", "both?", "either?",
  "new", "boa", "clone", "throw", "assert", "assert=",
  "=", "eq?", "equal?", "same?",
  // Arithmetic and comparison from the `math` vocabulary.
  "+", "-", "*", "/", "/i", "/f", "mod", "rem", "neg", "abs",
  "<", ">", "<=", ">=", "min", "max",
];

export default function (hljs: HLJSApi): Language {
  const NAME = /\S+/;
  const SPACE = /\s+/;
  const anythingElse: Mode = { match: NAME, relevance: 0 };

  // highlight.js tries a mode's own rules before its end, so a rule that
  // matches any word would swallow the `;` that ends a list. This matches any
  // word apart from the given one.
  const wordExcept = (end: string): RegExp =>
    new RegExp(`(?!(?:${end})${END_OF_WORD})\\S+`);

  const ESCAPE: Mode = {
    scope: "char.escape",
    match: /\\(?:u\{[^}\s]*\}|u[0-9a-fA-F]{6}|x[0-9a-fA-F]{2}|[\s\S])/,
    relevance: 0,
  };

  const COMMENT: Mode = {
    scope: "comment",
    relevance: 0,
    variants: [
      hljs.COMMENT(word("#?!"), /$/),
      hljs.COMMENT(word("/\\*"), /\*\//),
      ...["", "=", "==", "==="].map((eq) =>
        hljs.COMMENT(word(`!\\[${eq}\\[`), new RegExp(`\\]${eq}\\]`)),
      ),
    ],
  };

  const STRING: Mode = {
    scope: "string",
    relevance: 0,
    variants: [
      { begin: /"""/, end: /"""/ },
      // `sbuf"`, `P"`, `URL"` and other words that start a string literal.
      { begin: /[A-Za-z0-9-]*"/, end: /"/, contains: [ESCAPE] },
      ...["", "=", "==", "==="].map((eq) => ({
        begin: word(`[A-Za-z0-9-]*\\[${eq}\\[`),
        end: new RegExp(`\\]${eq}\\]`),
      })),
      // STRING: name, then lines of text up to a line holding only `;`.
      {
        begin: [word("STRING:"), SPACE, NAME],
        beginScope: { 1: "keyword", 3: "title" },
        end: /^;$/,
        endScope: "keyword",
      },
    ],
  };

  // HEREDOC: END, then lines of text up to a line holding only END.
  const HEREDOC: Mode = hljs.END_SAME_AS_BEGIN({
    scope: "string",
    begin: /HEREDOC:[ \t]+(\S+)[ \t]*$/,
    beginScope: "keyword",
    end: /^[ \t]*(\S+)[ \t]*$/,
    endScope: "keyword",
  });

  const CHARACTER: Mode = {
    begin: [word("CHAR:"), SPACE, NAME],
    beginScope: { 1: "keyword", 3: "string" },
    relevance: 0,
  };

  const REGEXP: Mode = {
    scope: "regexp",
    begin: word("R/"),
    end: /\/[a-zA-Z]*/,
    contains: [{ match: /\\[\s\S]/ }],
    relevance: 0,
  };

  const DIGITS = "\\d(?:[\\d,_]*\\d)?";
  const HEX_DIGITS = "[0-9a-fA-F](?:[0-9a-fA-F,_]*[0-9a-fA-F])?";
  const NUMBER: Mode = {
    scope: "number",
    relevance: 0,
    variants: [
      { match: word(`[+-]?0x${HEX_DIGITS}(?:\\.(?:${HEX_DIGITS})?)?(?:p[+-]?${DIGITS})?`) },
      { match: word(`[+-]?0b[01](?:[01,_]*[01])?`) },
      { match: word(`[+-]?0o[0-7](?:[0-7,_]*[0-7])?`) },
      // Ratios, such as 1/2, -3/4 and 1+1/2.
      { match: word(`[+-]?(?:${DIGITS}[+-])?${DIGITS}/${DIGITS}`) },
      { match: word(`[+-]?(?:${DIGITS}(?:\\.(?:${DIGITS})?)?|\\.${DIGITS})(?:e[+-]?${DIGITS})?`) },
      { match: [word("NAN:"), SPACE, word(HEX_DIGITS)], scope: { 1: "keyword", 3: "number" } },
    ],
  };

  const LITERAL: Mode = { scope: "literal", match: word("[tf]"), relevance: 0 };

  const BUILT_IN: Mode = {
    scope: "built_in",
    match: anyOf(BUILT_INS),
    relevance: 0,
  };

  // `{ name type initial: 0 }` inside a TUPLE: or ERROR: definition.
  const SLOT_SPEC: Mode = {
    begin: [word("\\{"), SPACE, NAME],
    beginScope: { 1: "punctuation", 3: "property" },
    end: word("\\}"),
    endScope: "punctuation",
    contains: [
      { scope: "keyword", match: word("initial:|read-only") },
      STRING,
      NUMBER,
      LITERAL,
      { scope: "type", match: wordExcept("\\}"), relevance: 0 },
    ],
  };

  const STACK_EFFECT: Mode = {
    scope: "params",
    begin: word("\\("),
    end: word("\\)"),
    relevance: 0,
    contains: [
      { scope: "operator", match: word("--"), relevance: 5 },
      // `quot: ( -- )` names a quotation and gives its own stack effect.
      { match: /\S+:(?=\s+\()/ },
      // `n: integer` gives the type of a value.
      {
        match: [/\S+:/, SPACE, wordExcept("\\)")],
        scope: { 3: "type" },
      },
      "self",
      { match: wordExcept("\\)"), relevance: 0 },
    ],
  };

  const STACK_EFFECT_CALL: Mode = {
    // The stack effect of `call( a -- b )` and `execute( a -- b )`.
    ...STACK_EFFECT,
    begin: word("call\\(|execute\\("),
    beginScope: "built_in",
    contains: STACK_EFFECT.contains!.map((m) => (m === "self" ? STACK_EFFECT : m)),
  };

  const listOf = (keyword: string, scope: string): Mode => ({
    begin: [word(keyword), SPACE],
    beginScope: { 1: "keyword" },
    end: word(";"),
    endScope: "keyword",
    contains: [COMMENT, { scope, match: wordExcept(";"), relevance: 0 }],
  });

  // A defining word followed by the names it defines, such as
  // `M: circle area` or `CONSTANT: pi 3.14`.
  const definition = (
    keyword: string,
    scopes: string[],
    relevance?: number,
  ): Mode => {
    const match: RegExp[] = [word(keyword)];
    const scope: Record<number, string> = { 1: "keyword" };
    scopes.forEach((s, i) => {
      match.push(SPACE, NAME);
      scope[2 * i + 3] = s;
    });
    return { match, scope, relevance };
  };

  const VOCABULARIES: Mode[] = [
    { ...listOf("USING:", "title"), relevance: 10 },
    { ...definition("IN:", ["title"]), relevance: 10 },
    definition("USE:|UNUSE:|QUALIFIED:", ["title"]),
    definition("QUALIFIED-WITH:", ["title", "title"]),
    {
      begin: [word("FROM:|EXCLUDE:"), SPACE, NAME, SPACE, word("=>"), SPACE],
      beginScope: { 1: "keyword", 3: "title", 5: "keyword" },
      end: word(";"),
      endScope: "keyword",
      contains: [{ match: wordExcept(";"), relevance: 0 }],
    },
    {
      match: [word("RENAME:"), SPACE, NAME, SPACE, NAME, SPACE, word("=>"), SPACE, NAME],
      scope: { 1: "keyword", 3: "title.function", 5: "title", 7: "keyword", 9: "title.function" },
    },
    { scope: "keyword", match: word("<PRIVATE|PRIVATE>") },
  ];

  const DEFINITIONS: Mode[] = [
    // `: name ( -- )`, `:: name ( -- )`, `MEMO: name ( -- )` and so on.
    definition("(?:MACRO|MEMO|IDENTITY-MEMO|TYPED)?::?|SYNTAX:|DEFER:|GENERIC:|MATH:|SLOT:", ["title.function"], 2),
    definition("GENERIC#:", ["title.function", "number"]),
    definition("HOOK:", ["title.function", "variable"]),
    definition("M::?", ["title.class", "title.function"], 2),
    definition("C:", ["title.function", "title.class"]),
    definition("ALIAS:", ["title.function", "title.function"]),
    definition("CONSTANT:|SYMBOL:|INITIALIZED-SYMBOL:", ["variable.constant"]),
    definition("MAIN:", ["title.function"]),
    definition("INSTANCE:", ["title.class", "title.class"]),
    definition("PREDICATE:", ["title.class", "keyword", "title.class.inherited"]),
    definition("MIXIN:|SINGLETON:", ["title.class"]),
    listOf("SYMBOLS:", "variable.constant"),
    listOf("SINGLETONS:", "title.class"),
    listOf("UNION:|INTERSECTION:", "title.class"),
    {
      begin: [word("TUPLE:|ERROR:|BUILTIN:"), SPACE, NAME],
      beginScope: { 1: "keyword", 3: "title.class" },
      end: word(";"),
      endScope: "keyword",
      contains: [
        COMMENT,
        {
          match: [word("<"), SPACE, NAME],
          scope: { 1: "keyword", 3: "title.class.inherited" },
        },
        SLOT_SPEC,
        { scope: "property", match: wordExcept(";"), relevance: 0 },
      ],
    },
  ];

  const LOCALS: Mode[] = [
    // `[| a b | ... ]` names the values it takes from the stack.
    {
      begin: word("\\[\\|"),
      beginScope: "punctuation",
      end: word("\\|"),
      endScope: "punctuation",
      relevance: 5,
      contains: [{ scope: "variable", match: wordExcept("\\|"), relevance: 0 }],
    },
    {
      begin: [word(":>"), SPACE, word("\\(")],
      beginScope: { 1: "keyword", 3: "punctuation" },
      end: word("\\)"),
      endScope: "punctuation",
      contains: [{ scope: "variable", match: wordExcept("\\)"), relevance: 0 }],
    },
    {
      match: [word(":>"), SPACE, NAME],
      scope: { 1: "keyword", 3: "variable" },
      relevance: 5,
    },
    { scope: "keyword", match: word("\\[let") },
  ];

  const ESCAPED_WORD: Mode = {
    // `\ foo` and `POSTPONE: foo` push the word itself, without calling it.
    scope: "symbol",
    match: new RegExp(`(?:\\\\|POSTPONE:)\\s+\\S+${END_OF_WORD}|M\\\\\\s+\\S+\\s+\\S+${END_OF_WORD}`),
    relevance: 0,
  };

  const KEYWORD: Mode = {
    scope: "keyword",
    relevance: 0,
    variants: [
      { match: word(";") },
      { match: word("inline|recursive|foldable|flushable|deprecated|final|delimiter") },
      // Any other parsing word, such as `FUNCTION:` or `STRUCT:`.
      { match: word("[A-Z][A-Z0-9#-]*::?") },
    ],
  };

  const PUNCTUATION: Mode = {
    scope: "punctuation",
    relevance: 0,
    variants: [
      // Quotations, arrays, hashtables, vectors, tuples and fried quotations.
      { match: word("'?[A-Z]*[\\[{]") },
      { match: word("[\\]}]") },
    ],
  };

  const FRY: Mode = {
    // The holes in a fried quotation, such as `'[ _ + ]`.
    scope: "variable.language",
    match: word("_|@"),
    relevance: 0,
  };

  return {
    name: "Factor",
    aliases: ["factor"],
    contains: [
      COMMENT,
      CHARACTER,
      HEREDOC,
      STRING,
      REGEXP,
      ...VOCABULARIES,
      ...DEFINITIONS,
      ...LOCALS,
      STACK_EFFECT_CALL,
      STACK_EFFECT,
      ESCAPED_WORD,
      NUMBER,
      LITERAL,
      BUILT_IN,
      KEYWORD,
      PUNCTUATION,
      FRY,
      // Every other word. Matching whole words here stops the rules above from
      // matching in the middle of a word, such as the `!` in `i!`.
      anythingElse,
    ],
  };
}
