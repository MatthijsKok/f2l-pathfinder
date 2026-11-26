# F2L pathfinder

A small TypeScript/React app for exploring the **lowest-cost CFOP F2L path** on a 3×3 cube. No timer, accounts, backend, or smart-cube integration.

## Run

Use Node.js 26 LTS and pnpm.

This personal project supports only the latest stable browser versions. TypeScript's `target` and `lib`, and Vite's build target, are all `ESNext`.

```sh
pnpm install
pnpm dev
```

Apply the displayed scramble to a solved cube held **white down, green front**. The scramble leaves the white cross correctly aligned. Click **Calculate best path**, then use **Next move** or **Previous move** to watch one turn at a time. Click a move in the path, **Start**, or **Final state** to jump directly to that position.

For a reproducible example:

```text
http://localhost:5173/?scramble=R%20U'%20R'
```

A preset is validated; it must leave the white cross solved. **New scramble** always generates a fresh random state.

## Search rules

- Goal: all four F2L pairs solved relative to the centres; OLL/PLL are irrelevant.
- Legal transitions: `U`, `U2`, `U'`, or the supplied top-ranked algorithm for a matching case and slot.
- Each standalone U turn costs **1** (including U2).
- A case algorithm costs its **displayed ETM** on SpeedCube Quest. Face turns, wide turns, slices, and rotations each count once.
- The separate source AUF column is **not** part of the algorithm cost or silently prepended. The search has to reach the algorithm's alignment using its own costed U transitions.
- Algorithms are executed literally, **not simplified**. For example, the displayed Mc reduction `R' U2 R R U R'` costs 6 ETM, not 5.
- Front/back choices are separate; left/right choices are geometrically mirrored without inserting extra rotations.
- A top algorithm may disturb another solved pair. Such transitions are allowed. A shortest path can contain more than four case applications.
- Disabling advanced cases restricts the algorithm set, **not the random state generator**. No extraction or alternative algorithm is quietly added. A restricted set can fail to produce a path.

### Core architecture

- **`src/core/search.ts`** — generic uniform-cost / Dijkstra shortest-path engine. It accepts a state key, goal predicate, and costed transitions. It also accepts an optional admissible heuristic for A*. It knows nothing about CFOP, case numbers, or SpeedCube Quest.
- **`src/core/cube.ts`** — cubing.js adapter that compiles an arbitrary supplied `F2LCase[]` into transformations and corner/edge preconditions. The bundled case set is compiled **offline**; the worker loads the resulting tables rather than compiling on the first Calculate click. Matching is still repeated at every reached state. Algorithms are checked against the source setup in all four yaw frames during preparation.
- **`src/core/scramble.ts`** — generates a legal random cubie state with the D-cross fixed, respecting corner twist, edge flip, and permutation parity. cubing.js solves it; the inverse is the scramble. The resulting scramble is verified before display.
- **`src/engine/cube.worker.ts`** — exposes typed `generate()` and `solve()` methods through Comlink, with a progress callback. Generation and search run off the UI thread.
- **`src/engine/engine-client.ts`** — creates the native Vite module worker and owns its lifetime. Cancellation terminates the worker and rejects pending calls; no Comlink-specific Vite plugin is needed.
- **`src/ui/use-engine.ts`** — connects engine promises to React state, ignoring results and progress from cancelled or superseded tasks.
- **`src/ui/App.tsx`** — connects the engine to the scramble, state-viewer, and solution-path panels, owning the shared configuration and playback selection.
- **`src/ui/playback.ts`** — pure expansion of actions into move groups and playback offsets, preserving literal execution order.
- **`src/ui/cube-inspection.ts`** — pure state inspection that explicitly distinguishes intermediate orientation changes from inspectable states. `use-cube-inspection.ts` owns puzzle loading and surfaces unexpected failures separately.
- **`scripts/cubing-worker-plugin.ts`** — binds cubing.js's worker URL through Vite's `?worker&url`. This avoids the library's `import.meta.url` fallback pointing back to the enclosing application-worker bundle in production. No dependency files are copied or modified.

The cube search state tracks the eight F2L pieces plus yaw. Last-layer differences are safely merged: they affect neither case matching, future F2L transitions, costs, nor the goal. Yaw is retained because front/back algorithm choices can differ. Centre sticker orientation is ignored for a normal, non-picture cube.

The engine explores the graph of reached states rather than evaluating only the four starting cases or greedily picking the cheapest first insertion. Cycles and more expensive duplicate arrivals are pruned. A returned `solved` result is optimal under these rules. `unreachable` means the graph was exhausted; `limit` means optimality has **not** been established. The UI search is bounded at 750,000 expansions / 30 seconds to avoid unbounded resource usage.

To supply another case set:

```ts
const model = createF2LModel(kpuzzle, myCases);
const result = shortestPath(model.problem, model.stateFromPattern(initialPattern));
```

Only the cube adapter knows case geometry. The generic search engine can also be used with an entirely different state/action representation.

## Stable algorithm snapshot

**`src/data/f2l.json`** is the source snapshot. **`src/data/f2l.prepared.json`** is its generated search index: literal actions, cubie coordinate maps, yaw changes, and lists of applicable actions keyed by yaw, slot, and corner/edge position and orientation. Both modes share this index; basic mode skips advanced actions. It contains no scramble-specific solutions. The app never scrapes SpeedCube Quest at startup or during a solve.

`pnpm data:prepare` regenerates the index locally without a browser or network access. Normal builds and refreshes of the main snapshot also regenerate it. The snapshot test independently recompiles the index and checks it against the saved file.

The snapshot stores case codes, canonical setups, basic/advanced flags, per-case source dates, and the first **rendered Pro usage row** for FR and BR, with each algorithm's literal moves, displayed ETM, AUF, usage count, and source link. The source's default reduction folding is retained. FL/BL are mirrored from FR/BR because the default ranking pools mirror-slot usage.

Some advanced pages explicitly list **zero algorithms**, and some have an algorithm only for front or back slots. Their corresponding entries are `null`: the catalog preserves the case inventory, but does not invent missing legal moves. Some nonempty pages also have zero recorded Pro uses; the source's first default row is still retained.

### Refresh manually

```sh
pnpm exec playwright install chromium
pnpm data:refresh
```

This can take several minutes. It discovers the case pages from the overview, visits FR/BR with a fresh Playwright browser, and reads the selected row's exact executable sequence from the source's cubing.js player. This is necessary because:

1. The source renders FR on the server even for a BR URL; the correct back-slot ranking appears after hydration.
2. Rotation chips hide notation, and folded reductions may use a different ending than the underlying raw algorithm.

The script uses a 250 ms pause between page visits, validates all non-null algorithms (ETM, case preconditions, yaw, and cross preservation), and **atomically replaces the snapshot only after successful validation**. It does not copy the source site's application code.

Development/recovery options:

```sh
# Inspect one case without overwriting the full snapshot
pnpm data:refresh --case Mc

# Save a small independent inspection file
pnpm data:refresh --case Mc --output /tmp/mc.json

# Resume the same interrupted batch using cached page results
pnpm data:refresh --resume
```

Caches live under `.cache/f2l-source/` and are not part of the app. `--resume` is for recovering an interrupted batch, not obtaining entirely fresh rankings. Normal refreshes ignore that cache. The scraper relies on current DOM/model conventions and fails explicitly if they change, rather than silently replacing good data with guessed algorithms.

### Attribution and data reuse

- [SpeedCube Quest F2L database](https://speedcube.quest/algorithms/3x3/f2l) — displayed algorithms and Pro ranking; individual source URLs are retained.
- [SpeedCube Quest credits](https://speedcube.quest/credits) — identifies SpeedCubeDB, BirdF2L, reco.nz, and archived cubesolv.es as underlying sources.
- [BirdF2L](https://andydude.github.io/birdf2l/) — case taxonomy (LGPL-3.0).
- [cubing.js](https://github.com/cubing/cubing.js) — state model, solver, notation, and visualization (MPL-2.0 / GPL-3.0-or-later). Used as an unmodified library.

No explicit redistribution license for SpeedCube Quest's combined ranking dataset has been confirmed. Preserve attribution and confirm reuse terms with the source maintainers before publishing/redistributing the snapshot. The cubing.js license does not license that dataset.

## Checks

```sh
pnpm test         # Vitest: unit tests and browser component tests
pnpm test:e2e     # Playwright against a production build: calculation, playback, random scramble, mobile layout
pnpm check        # oxlint, oxfmt check, Vitest tests, typecheck, production build
pnpm format
```

React Compiler is enabled for the app and browser component tests, with recoverable diagnostics logged so skipped components and hooks remain visible.
Rely on compiler memoization for derived values and event handlers.
Oxlint enforces hook order and dependencies alongside React correctness rules.

Tests are co-located with the code they exercise. Vitest runs `*.test.ts` in Node and `*.browser.test.tsx` in Chromium using [Vitest Browser Mode and `vitest-browser-react`](https://vitest.dev/guide/browser/component-testing). Component tests use real interactions, not mocked React hooks or HTML-string assertions. Playwright E2E tests remain in `tests/e2e/`; `pnpm build` type-checks all tests as well as the app.

The tests cover dynamic state-dependent costs, U alignment, restricted sets, cycles/duplicate states, invalid costs, budget exhaustion, literal ETM, actual cubing.js replay, catalog validation, constrained-state legality, and executable scrambles. The browser test blocks SpeedCube Quest requests to verify that runtime does not depend on scraping.

Stack: React, TypeScript, Vite, Comlink, cubing.js, Vitest, oxfmt, oxlint, and Playwright. No routing/data-fetching/state-management library is needed for this single-screen prototype.
