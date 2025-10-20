# AI Graphing Calculator for Engineering — Product & Tech Spec (v0.1)

> Web-first graphing + symbolic/numeric compute + teachable steps. Mobile build later. No auth for MVP.

---

## 0. Goals and Non‑Goals
**Goals**
- Solve, teach, and document engineering math in one place.
- Natural language → math objects (expressions, plots, solvers) with editable previews.
- Step-by-step derivations with rule justifications and LaTeX export.
- Signals/Controls first: Laplace, Bode, step/impulse, partial fractions, state-space.
- Local-first compute where possible (Pyodide/WASM); server for heavy numerics.

**Non‑Goals (MVP)**
- No user accounts, sync, or payments.
- No full SPICE or 3D CAD.
- No arbitrary code execution by users.

---

## 1. MVP Scope (Foundational)
1. **Expression Engine**: parse + simplify; symbolic + numeric (SymPy-like); units (Pint-like).
2. **NL → AST**: controlled grammar for plots, solves, transforms, and parameter sweeps.
3. **Plotting**: 2D/3D, parametric, implicit; Bode/Nyquist/root locus; vector fields; contour.
4. **Tutor Mode**: derivation steps with rule names; alternate methods; hints.
5. **Assignments Editor**: rich text + insert results/plots; export PDF/LaTeX; seedable variants.
6. **Repro Manifest**: cache versions, seeds, tolerances; export JSON.

---

## 2. User Stories
- As a student, I enter “plot root locus of G(s)=(s+2)/(s(s+3))” and get an annotated plot plus pole/zero list.
- As a student, I ask “inverse Laplace of (5s+3)/(s^2+5s+6)” and receive steps: partial fractions → inverse pairs.
- As a TA, I build an assignment with 10 auto-graded questions using unit checks and numeric tolerances.
- As a learner, I tweak a slider for a parameter and see all plots and steps update.

**Acceptance criteria (MVP)**
- 95% of seed tasks in the Signals/Controls pack complete with valid steps within <3 s for medium problems.
- Unit mismatch detection blocks execution and suggests fixes.
- LaTeX export compiles without manual edits.

---

## 3. System Architecture (High Level)
**Front end**: React + TypeScript + Vite + Tailwind. Plotly for analysis plots; uPlot for high‑density time‑series. KaTeX for fast math rendering with auto‑fallback to MathJax for unsupported constructs. Monaco editor for Markdown/LaTeX notes.

**Compute**:
- **Local**: Pyodide/WASM bundle for symbolic core, parser, and light numerics; opt‑in WebAssembly threads (cross‑origin isolated) when available. Progressive enhancement to WebGPU for numeric kernels where supported; fallback to WebGL/CPU.
- **Remote**: Python microservice (FastAPI) for heavy numerics (NumPy/SciPy/python‑control). Uvicorn multi‑process supervisor (>=0.30) or Gunicorn+Uvicorn workers depending on deploy target.

**Protocol**: JSON‑RPC over HTTPS with OpenAPI schema snapshots. Typed payloads for Expr, PlotSpec, DerivationStep, Unit.

**Storage**: In‑browser (IndexedDB) for sessions, documents, cache. No server persistence in MVP.

**Security**: No user code eval. Sandboxed workers. Cross‑origin isolation enabled for WASM threads/WebGPU where possible. CSP locked to first‑party.

---

## 4. Data Model (JSON Schemas)
### 4.1 Core Types
```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "definitions": {
    "Unit": {"type": "string", "description": "SI composite, e.g., 'm/s^2'"},
    "Scalar": {"type": "number"},
    "Symbol": {"type": "string"},
    "Expr": {
      "type": "object",
      "required": ["op"],
      "properties": {
        "op": {"type": "string"},
        "args": {"type": "array", "items": {"$ref": "#/definitions/Expr"}},
        "sym": {"$ref": "#/definitions/Symbol"},
        "val": {"$ref": "#/definitions/Scalar"},
        "unit": {"$ref": "#/definitions/Unit"}
      }
    },
    "DerivationStep": {
      "type": "object",
      "required": ["rule", "input", "output"],
      "properties": {
        "rule": {"type": "string"},
        "explanation": {"type": "string"},
        "input": {"$ref": "#/definitions/Expr"},
        "output": {"$ref": "#/definitions/Expr"}
      }
    },
    "PlotSpec": {
      "type": "object",
      "required": ["kind"],
      "properties": {
        "kind": {"enum": ["cartesian2d", "param2d", "implicit2d", "bode", "nyquist", "root_locus", "vector2d", "contour", "cartesian3d"]},
        "expr": {"$ref": "#/definitions/Expr"},
        "range": {"type": "object", "properties": {"var": {"type": "string"}, "min": {"type": "number"}, "max": {"type": "number"}, "steps": {"type": "integer"}}},
        "annotations": {"type": "array", "items": {"type": "string"}}
      }
    },
    "TaskResult": {
      "type": "object",
      "properties": {
        "latex": {"type": "string"},
        "steps": {"type": "array", "items": {"$ref": "#/definitions/DerivationStep"}},
        "plots": {"type": "array", "items": {"$ref": "#/definitions/PlotSpec"}},
        "values": {"type": "object"}
      }
    }
  }
}
```

### 4.2 Repro Manifest
```json
{
  "calculator_version": "0.1.0",
  "kernel": {"mode": "local|remote", "pyodide": "0.x", "python": "3.12"},
  "packages": {"sympy": "x.y", "numpy": "x.y", "scipy": "x.y", "control": "x.y"},
  "random_seed": 12345,
  "tolerances": {"abs": 1e-9, "rel": 1e-6}
}
```

---

## 5. NL → AST Grammar (MVP)
**Intent forms**
- `plot <expr> for <var> in [a,b]`
- `bode <transfer>`
- `root locus of <transfer>`
- `inverse laplace of <expr>`
- `solve <ode> with <ics>`
- `convolution of <x(t)> and <h(t)>`
- `state-space {A,B,C,D} step response`

**Examples**
- “plot sin(x)/x for x in [-20,20]”
- “bode G(s) = (s+2)/(s(s+3))”
- “inverse laplace of (5s+3)/(s^2+5s+6)”
- “solve y''+3y'+2y=0 with y(0)=1,y'(0)=0”

Parsing pipeline: NL → intent classifier → slot fill → symbolic builder → editable preview.

---

## 6. Feature Details
### 6.1 Units and Dimensions
- Every symbol carries optional Unit.
- Dimension analysis runs pre-execution; mismatch blocks run with fix suggestions.
- Display exact + numeric with unit propagation.

### 6.2 Plotting Requirements
- Interactive cursor readouts; point tagging; export SVG/PNG.
- Bode magnitude/phase with asymptote overlay. Root locus animation over K.
- Implicit plotting via marching squares; vector fields with streamline option.
- **Performance policy**: Prefer WebGL traces for >50k points; auto‑downsample view while preserving cursor accuracy; switch to **uPlot** for streaming/high‑density time‑series; enable WebGPU path when available.

### 6.3 Tutor Mode
- Step rules enumerated and unit-tested: linearity, convolution theorem, partial fractions, completing square, Laplace pairs, algebraic identities.
- Multiple solution paths. Complexity and conditioning notes.
- Hint tiers. Toggle verbosity.

### 6.4 Assignment Builder
- Rich text editor. Insert-from-cell: plots, results, steps.
- Autograder: numeric tolerances, unit checks, symbolic equivalence.
- Variant generator with seed. Export PDF and .tex.

---

## 7. API Surface (HTTP JSON-RPC)
`POST /rpc` with `{ "method": string, "params": object, "id": string }`

**Methods**
- `nl_parse`: { text } → { intent, ast }
- `eval_expr`: { ast, settings } → { TaskResult }
- `plot`: { plotSpec } → { url|blob }
- `laplace`, `ilaplace`, `bode`, `nyquist`, `root_locus`
- `ode_solve`: { ode, ics } → { solution, steps }
- `units_check`: { exprs[] } → { ok, diagnostics[] }
- `export_latex`: { doc } → { tex, pdfBlob }

**Errors**: structured `{ code, message, data }` with user-safe diagnostics.

---

## 8. Frontend Components
- **Command Bar**: NL input, intent preview, run button.
- **Canvas**: cell list (text/result/plot). Diff view between attempts.
- **Sidebar**: parameters sliders tied to symbols; kernel status; repro manifest.
- **Plot Pane**: tabs per plot; copy-as PNG/SVG/LaTeX.
- **Tutor Panel**: steps with rule tooltips; hint toggles.
- **Assignment Editor**: rich text with insert-from-cell menu; export actions.

Keyboard: LaTeX shortcuts `\alpha`, `^`, `_`; Vim/Emacs modes; `Shift+Enter` run cell.

---

## 9. Tech Stack
- **UI**: React + TypeScript + Vite + Tailwind; Headless UI; Zustand for lightweight state. Keep component count small for fast cold starts.
- **Math rendering**: Default **KaTeX** for speed; auto‑fallback to **MathJax v3** for unsupported environments/macros.
- **Plots**: **Plotly** for engineering charts (Bode, Nyquist, 3D) with WebGL traces; add **plotly‑resampler** for downsampling very large series; **uPlot** for ultra‑dense streaming. Export SVG/PNG.
- **Editors**: Monaco for Markdown/LaTeX with inline preview.
- **Local compute**: Pyodide (NumPy/SciPy subset, OpenBLAS) in Web Workers. Enable WASM threads when COOP/COEP is set. Treat all network I/O inside Pyodide as browser‑constrained (CORS etc.).
- **Remote compute**: FastAPI. Prefer **Gunicorn + Uvicorn workers** for multi‑core scale; allow `uvicorn --workers` for simpler deploys. python‑control, SciPy, NumPy BLAS linked to platform vendor libs.
- **Distributed sweeps**: Start single‑node. Add **Ray** for parameter sweeps/ML‑style task graphs; consider **Dask** when dataframe/array scaling dominates.
- **Storage**: IndexedDB via Dexie for local persistence; follow Dexie best practices for transactions and keys. Future: Postgres for accounts/assignments; object storage for exports.
- **Builds**: PWA first. **Capacitor** wrapper for iOS/Android post‑MVP (keeps web stack). If deep native feel is required later, reassess with React Native.
- **Graphics compute**: Feature‑detect **WebGPU** and use for numeric kernels where available; fallback to WebGL/CPU.
- **Observability**: OpenTelemetry traces/metrics; Sentry FE/BE; JSON structured logs.

## 10. Performance Targets
 Performance Targets
- Cold load (Pyodide bootstrap) ≤ 3.5 s on mid‑range laptop; cached ≤ 1.5 s.
- Simple parse+plot ≤ 1.5 s warm.
- 1k‑point Bode plot ≤ 500 ms warm; 50k‑point time‑series at 30 FPS using uPlot or downsampled Plotly WebGL.
- Root locus (2nd/3rd order) ≤ 1 s.
- Worker memory cap ≤ 300 MB; Pyodide pkg lazy‑load.

---

## 11. QA and Validation
- Golden notebooks with expected LaTeX, values, and plots (image diff within tolerance).
- Rule unit tests for each Tutor rule.
- Fuzz tests for NL grammar slots.
- Property tests for units algebra.

---

## 12. Privacy & Security
- No accounts or PII. All data local to browser.
- CSP strict; no third‑party scripts. Service worker optional, no offline caching of code unless signed.
- Remote runs are stateless and discard inputs after response.

---

## 13. Roadmap
**Phase 0 (Week 0–1)**: Design tokens, component scaffold, worker bootstrap, Pyodide POC.

**Phase 1 (Week 2–5)**: NL→AST for plots + Laplace; units core; plots; Tutor rules v1.

**Phase 2 (Week 6–8)**: Signals/Controls pack (Bode, step response, root locus); Assignment editor v1; LaTeX export.

**Phase 3 (Week 9–12)**: Remote kernel for heavy ops; Repro manifest; Variant generator; PDF export polish.

**Phase 4 (Post‑MVP)**: State‑space lab, PDE/ODE pack, Robotics kinematics module; **PWA + Capacitor mobile builds**; auth + billing.

---

## 14. Risks & Mitigations
- **Symbolic performance**: constrain rule search depth; memoize; cut to numeric when needed.
- **Parser brittleness**: narrow grammar + suggestions; editable previews.
- **Unit chaos**: canonicalize SI; forbid implicit conversions; show unit trees.

---

## 15. Deliverables Checklist
- [ ] NL→AST parser with tests
- [ ] Expr engine + units
- [ ] Plotting pane with Bode/Root‑locus
- [ ] Tutor mode rules + step renderer
- [ ] Assignment editor + export (PDF/LaTeX)
- [ ] Repro manifest export
- [ ] Remote compute service (optional in MVP)

---

## 16. Open Questions
- Minimum symbolic subset in Pyodide for reliability?
- Root locus animation engine: client only or server sampled?
- Image diff tolerance for plot QA.

---

## 17. Future: Accounts and Subscriptions
- Email + OAuth; FERPA‑style data isolation for classes.
- Tiering: free core; paid packs (Control/Robotics/PDE), grader API, collaboration.
- Stripe billing; usage‑based add‑ons for heavy compute.

---

## 18. Sample RPC Payloads
**Root locus**
```json
{
  "method": "root_locus",
  "params": {"num": [1, 2], "den": [1, 3, 0], "k_range": [0, 200]},
  "id": "abc123"
}
```

**Inverse Laplace**
```json
{
  "method": "ilaplace",
  "params": {"expr": "(5*s+3)/(s^2+5*s+6)"},
  "id": "xyz789"
}
```

---

## 19. UI States (text wireframes)
- **Home**: Command bar on top; canvas center; sidebar right (Parameters/Tutor).
- **Run success**: Result cell with LaTeX + plot tabs + copy buttons.
- **Run blocked**: Unit diagnostic banner with fix suggestions.
- **Assignment**: Document editor with “Insert from canvas” modal.

---

## 20. Licensing
- MPL‑2.0 or Apache‑2.0 recommended for extensibility; verify Pyodide/SymPy license compatibility.

---

**Owner notes**
- Keep scope to Signals/Controls + calculus for MVP. Add Robotics/Circuits as plugins.
- Local‑first. No auth. Emphasize steps and LaTeX export.


## 21. Deployment & Scaling Plan
**Frontend**: Vercel or Cloudflare Pages. Static assets on CDN. PWA enabled.

**API**: Containerized FastAPI. Start with Uvicorn multi‑process; switch to Gunicorn+Uvicorn where platform prefers. Autoscale via HPA or provider autoscaling.

**Background jobs**: RQ + Redis for MVP; migrate to Celery + Redis/RabbitMQ for scheduling/retries once assignments scale.

**Numerics scaling**: Single GPU/CPU workers first; add a Ray/Dask pool for parameter sweeps and Monte‑Carlo once needed.

**Data**: MVP local only. Post‑MVP Postgres (Neon/Supabase) for accounts/assignments; object storage for exports.

**Observability**: OTel traces/metrics; Sentry; uptime checks.

**Security**: COOP/COEP for WASM threads/WebGPU; strict CSP; rate limiting on API; no PII in logs.

