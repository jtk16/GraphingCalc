# GraphingCalc Language (Draft v0.1)

This document captures the evolving design of the GraphingCalc language: syntax, data types, typing rules, and semantics. Think of this as a small, math‑first programming language for interactive compute and plotting.

## 0. Goals
- Math‑native syntax with implicit multiplication and LaTeX‑ready rendering.
- Deterministic operator precedence and associativity.
- First‑class data types for vectors/matrices, functions, points, and lists.
- Scalable analyzer: definitions in earlier expressions are available later.

## 1. Lexical Elements
- Numbers: `123`, `3.14`, `1_000` (underscores allowed, ignored).
- Identifiers: `x`, `alpha`, `sin`, `f`, `A1`, `_t` (letters, digits, `_`). Leading `\` tolerated in input (`\sin` → `sin`).
- Parentheses: `(` `)` group expressions and function arguments.
- Pipes: `|` absolute value delimiters: `|x|`.
- Comma `,` separates function arguments.
- Matrix shorthand: `[[a,b;c,d]]` → bmatrix with rows split by `;`, columns by `,`.
- Operators (multi‑char first): `<=` `>=` `!=` `<->` `->`, then `+ - * / ^ = < >`.

## 2. Expressions (Grammar Sketch)
- Primary: Number | Identifier | Call | Group | Absolute | Matrix.
- Call: `id '(' [expr (',' expr)*] ')'`.
- Group: `'(' expr ')'`.
- Absolute: `'|' expr '|'`.
- Matrix: `'[[' rows ']]'` where `rows := row (';' row)*`, `row := cell (',' cell)*` and each `cell` is a nested expression string.

### Operator Precedence
Highest → Lowest
1. Exponentiation: `^` (right‑associative)
2. Multiplication/Division: `*` `/` (implicit multiplication is parsed as `*`)
3. Addition/Subtraction: `+` `-`
4. Relations: `=` `<` `>` `<=` `>=` `!=` `->` `<->`
Unary `+`/`-` binds tighter than `*`/`/`.

## 3. Data Types
- `Scalar`: Real scalar.
- `Vector(n)`: Fixed‑length vector of dimension `n`.
- `Matrix(r×c)`: Matrix with `r` rows and `c` columns.
- `List<T>`: Homogeneous list of elements of type `T` (polymorphic placeholder permitted for now).
- `Point(n)`: Euclidean point of dimension `n`.
- `Function(params → ret)`: Function type with parameter types and return type.
- `Operator(arity)`: Internal marker for future operator overloading.
- `Unknown`: Unresolved or type error sentinel.

### Constructors
- `vector(a,b,...)` → `Vector(k)` where `k` = argument count.
- `point(a,b,...)` → `Point(k)`.
- `list(a,b,...)` → `List<Unknown>` (will specialize later).
- Matrix literal `[[...]]` → `Matrix(r×c)`.

## 4. Typing Rules (Selected)
- Add/Sub: `X + Y` requires same shape; result is shape `X`.
- Mul:
  - `Scalar * X` or `X * Scalar` → `X` (scale)
  - `Vector(n) * Matrix(n×m)` → `Vector(m)`
  - `Matrix(r×n) * Vector(n)` → `Vector(r)`
  - `Matrix(r×n) * Matrix(n×m)` → `Matrix(r×m)`
- Div:
  - `Scalar / Scalar` → `Scalar`
  - `X / Scalar` → `X`
  - other cases → error for now
- Pow: `Scalar ^ Scalar` → `Scalar` (others warn/unknown).
- Relations: return `Scalar` (truthy 0/1) for now; may refine to `Bool` later.
- Calls: Use environment function signature if known; otherwise default `Scalar -> Scalar`.

## 5. Environment & Definitions
- Each expression is analyzed top → bottom to build a cumulative symbol environment.
- Definition forms:
  - Variable: `A = [[1,2;3,4]]` defines `A: Matrix(2×2)`.
  - Function: `f(x,y) = x + y` defines `f: (Scalar, Scalar) → Scalar` (parameters are Scalars for now).
- Definitions are visible to all subsequent expressions.

## 6. Rendering
- Shorthand text is parsed to an AST preserving precedence. The LaTeX generator emits:
  - `a/b` → `\frac{a}{b}`
  - `x^y` → `x^{y}` with minimal parentheses for bases.
  - `|x|` → `\lvert x \rvert`
  - `[[a,b;c,d]]` → `\begin{bmatrix} a & b \\ c & d \end{bmatrix}`
  - Functions `sin, cos, ln, sqrt` map to LaTeX macros.

## 7. Known Quirks & TODOs
- Implicit multiplication currently shares precedence with `*`; consider slight tightening for `2x^2` readability.
- Derivative is provided via keyboard template and legacy shorthand `d/dx ...`; migrate to first‑class AST node.
- Lists vs Vectors: `[a,b,c]` literal not yet distinct from matrices; add vector/list literal syntax.
- Booleans and logical operators not yet modeled; relations return Scalar.
- Units and complex numbers are out of scope for this draft.

## 8. Roadmap
1. First‑class nodes: Derivative, Integral, Sum with typed semantics.
2. Vector/list literal syntax and element type inference.
3. Norms `||x||`, cases/piecewise, and domain annotations.
4. Bool type, predicates, and guards.
5. Overloads for dot/cross products, transpose, and adjoint.


## 9. Addenda (2025-10-20): Axes, Juxtaposition, Definitions

This addendum clarifies three behaviors implemented in v0.1 of the interpreter and analyzer.

9.1 Special Axis Identifiers
- The base environment pre-defines `x: Scalar` and `y: Scalar` as horizontal and vertical axes. They can be referenced in any expression without prior definition.

9.2 Juxtaposition Function Calls
- The parser recognizes juxtaposition calls for common functions: `sin x`, `cos x`, `ln x`, `sqrt x`, etc. are parsed as `sin(x)`, `cos(x)`, `ln(x)`, `sqrt(x)`.
- This preserves LaTeX-like authoring while maintaining correct precedence.

9.3 Definitions vs Relations (Implicit Functions)
- A top-level `=` defines a symbol only when the left-hand side is a plain identifier or a function signature.
  - `y = expr` defines `y` with the type of `expr` (e.g., `y = sin x` defines `y: Scalar`).
  - `f(x, y) = x + y` defines `f: (Scalar, Scalar) → Scalar`.
- If the left-hand side is not a plain identifier (e.g., `x^2 + y^2 = 1`), the statement is treated as a relation rather than a definition. The analyzer returns a `Scalar` (placeholder for a future `Bool`).

9.4 LaTeX Pass-Through
- If the source contains LaTeX macros (e.g., sequences with `\` like `\int`, `\sum`, `\frac`), the renderer bypasses shorthand parsing and renders the LaTeX directly to preserve authoring intent.
