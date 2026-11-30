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

The app generates a random cross-solved scramble on startup. Click **New scramble** to generate another.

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

- **`src/core/search.ts`** — generic uniform-cost / Dijkstra shortest-path engine. It accepts a state key, goal predicate, and costed transitions. It knows nothing about CFOP, case numbers, or SpeedCube Quest.
- **`src/core/cube.ts`** — cubing.js adapter that compiles a supplied `F2LCase[]` into transformations and corner/edge preconditions. The bundled case set is compiled **offline**; the solver loads the resulting tables rather than compiling on the first Calculate click. Matching is still repeated at every reached state. Algorithms are checked against the source setup in all four yaw frames during preparation.
- **`src/core/scramble.ts`** — generates a legal random cubie state with the D-cross fixed, respecting corner twist, edge flip, and permutation parity. cubing.js solves it in its own search worker; the inverse is the scramble. A unit test replays the scramble against the target cubies and checks the white cross.
- **`src/engine/solve.ts`** — runs Calculate best path on the main thread, loading the selected model from the prepared index on each solve.
- **`src/ui/use-engine.ts`** — connects scramble generation and local search to React state. The controls are disabled while either operation is busy.
- **`src/ui/App.tsx`** — connects the engine to the scramble, state-viewer, and solution-path panels, owning the shared configuration and playback selection.
- **`src/ui/playback.ts`** — groups the space-separated moves of prepared actions and tracks their playback offsets. Catalog preparation expands notation without simplifying it, so each token is one literal turn.
- **`src/ui/cube-inspection.ts`** — reports the solved pair count and whether the white cross is intact after each move, starting from a shared white-down solved cube.
- **`scripts/cubing-worker-plugin.ts`** — binds cubing.js's worker URL through Vite's `?worker&url`. This makes the production build load the bundled search worker rather than the calling module. No dependency files are copied or modified.

The cube search state tracks the eight F2L pieces plus yaw. Last-layer differences are safely merged: they affect neither case matching, future F2L transitions, costs, nor the goal. Yaw is retained because front/back algorithm choices can differ. Centre sticker orientation is ignored for a normal, non-picture cube.

The engine explores the graph of reached states rather than evaluating only the four starting cases or greedily picking the cheapest first insertion. Cycles and more expensive duplicate arrivals are pruned. A returned `solved` result is optimal under these rules. `unreachable` means the graph was exhausted; `limit` means optimality has **not** been established. The UI search stops after 750,000 expansions if it has not established an optimal path.

To supply another case set, use at most one algorithm per yaw, slot, and corner/edge signature:

```ts
const model = createF2LModel(kpuzzle, myCases);
const result = shortestPath(model.problem, model.stateFromPattern(crossSolvedPattern));
```

Only the cube adapter knows case geometry. The generic search engine can also be used with an entirely different state/action representation.

## Stable algorithm snapshot

**`src/data/f2l.json`** is the source snapshot. **`src/data/f2l.prepared.json`** is its generated search index: literal actions, cubie coordinate maps, yaw changes, and the applicable case move keyed by yaw, slot, and corner/edge position and orientation. Both modes share this index; basic mode skips advanced actions. It contains no scramble-specific solutions. The app never scrapes SpeedCube Quest at startup or during a solve.

Builds use the checked-in index. Refreshing the main snapshot regenerates it automatically; after editing the snapshot by hand, run `pnpm data:prepare`. The snapshot test independently recompiles the index and checks it against the saved file.

The snapshot stores case codes, canonical setups, basic/advanced flags, per-case source dates from the FR page, and the first **rendered Pro usage row** for FR and BR, with each algorithm's literal moves, displayed ETM, AUF, usage count, and source link. The source's default reduction folding is retained. FL/BL are mirrored from FR/BR because the default ranking pools mirror-slot usage.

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

To inspect a single case, skip the overview and visit its FR/BR pages directly:

```sh
# Inspect one case without overwriting the full snapshot
pnpm data:refresh --case Mc

# Save a small independent inspection file
pnpm data:refresh --case Mc --output /tmp/mc.json
```

Every refresh reads fresh page data. If a batch is interrupted, rerun the command; the existing snapshot stays in place until validation succeeds.

### Attribution and data reuse

- [SpeedCube Quest F2L database](https://speedcube.quest/algorithms/3x3/f2l) — displayed algorithms and Pro ranking; individual source URLs are retained.
- [SpeedCube Quest credits](https://speedcube.quest/credits) — identifies SpeedCubeDB, BirdF2L, reco.nz, and archived cubesolv.es as underlying sources.
- [BirdF2L](https://andydude.github.io/birdf2l/) — case taxonomy (LGPL-3.0).
- [cubing.js](https://github.com/cubing/cubing.js) — state model, solver, notation, and visualization (MPL-2.0 / GPL-3.0-or-later). Used as an unmodified library.

No explicit redistribution license for SpeedCube Quest's combined ranking dataset has been confirmed. Preserve attribution and confirm reuse terms with the source maintainers before publishing/redistributing the snapshot. The cubing.js license does not license that dataset.

## Checks

```sh
pnpm test         # Vitest: unit tests and browser component tests
pnpm test:e2e     # Playwright smoke test: a production build opens with a real cross-solved scramble
pnpm check        # oxlint, oxfmt check, Vitest tests, typecheck, production build
pnpm format
```

React Compiler is enabled for the app and browser component tests, with recoverable diagnostics logged so skipped components and hooks remain visible.
Rely on compiler memoization for derived values and event handlers.
Oxlint enforces hook order and dependencies alongside React correctness rules.

Tests are co-located with the code they exercise. Vitest runs `*.test.ts` in Node and `*.browser.test.tsx` in Chromium using [Vitest Browser Mode and `vitest-browser-react`](https://vitest.dev/guide/browser/component-testing). Component tests use real interactions, not mocked React hooks or HTML-string assertions. Playwright E2E tests remain in `tests/e2e/`; `pnpm check` type-checks all tests as well as the app.

The tests cover dynamic state-dependent costs, U alignment, restricted sets, cycles/duplicate states, the expansion limit, literal ETM, actual cubing.js replay, catalog validation, constrained-state legality, and executable scrambles. App component tests mock the scramble generator and exercise the real solver and playback UI. The production-build test generates a real scramble using cubing.js's search worker.

Stack: React, TypeScript, Vite, cubing.js, Vitest, oxfmt, oxlint, and Playwright. No routing/data-fetching/state-management library is needed for this single-screen prototype.
