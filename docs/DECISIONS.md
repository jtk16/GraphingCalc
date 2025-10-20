# Language Design Notes & Decisions (Working Log)

This log tracks design decisions, odd interactions, and cross references as the language evolves.

## 2025-10-20
- Parser: Implemented Pratt parser with precedence: `^` > `*`/`/` > `+`/`-` > relations.
- Implicit multiplication: parsed as `*` when a primary follows another primary/group/call/matrix. Rendering uses `\cdot` for now (may switch to thin space for readability).
- Matrices: `[[a,b;c,d]]` accepted and rendered as bmatrix. Analyzer checks row length consistency.
- Definitions: `name = expr` and `f(x,...) = expr` record in environment; params default to Scalar.
- Division typing: `X / Scalar` allowed; `Scalar / Scalar` allowed; others error for now.
- Exponent typing: Scalars only; others warn and produce Unknown.
- Relations typing: returns Scalar (placeholder for Bool until predicate semantics are added).
- KaTeX keyboard: Introduced a “Home” tab and centered layout. Icons render via KaTeX to reduce ambiguity.
- Fallback rendering: If parse fails, fall back to legacy replacements to avoid breaking preview.

### Additions (afternoon)
- Axis variables: Added `x: Scalar` and `y: Scalar` to the base environment. Always available and represent horizontal/vertical axes.
- Juxtaposition calls: `sin x` (and similar) are parsed as function calls binding tighter than implicit multiplication.
- Definition gate: Only `id = expr` or `f(args) = expr` are treated as definitions; otherwise `=` is a relation. This enables implicit curves (`x^2 + y^2 = 1`) without creating bogus definitions.
- LaTeX pass-through: If an expression contains `\...`, the LaTeX is rendered as-is to preserve keyboard-inserted templates.

### UI/UX Notes queued
- Consolidate each expression row into a single math display with a “Source” toggle for raw LaTeX.
- Maintain per-row caret/selection in the panel so global keyboard inserts work even when the input is not focused.

## Open Questions
- Should implicit multiplication render as thin space instead of `\cdot`? (affects readability vs clarity.)
- Vector/List literal syntax: `[a,b,c]` for vector and `{a,b,c}` for set/list? (Introduce in grammar and analyzer.)
- Bool type introduction: change relation result type from Scalar to Bool and propagate through analyzer.
- Derivative/Integral/Sum as AST nodes: capture bounds and variables; allow type‑directed simplification later.
- Operator overloading: define dot/cross product operators with type‑driven selection.

## Style & Structure
- TypeScript modules under `web/src/lib/` with TSDoc comments for exported APIs.
- Keep nodes and types minimal and orthogonal. Prefer adding explicit AST nodes over regex preprocessing.
- All new constructs should update: tokenizer, parser, AST, generator, analyzer, and docs in `docs/LANGUAGE.md`.
