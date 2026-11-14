import { Alg } from "cubing/alg";
import type { KPuzzle, KTransformation } from "cubing/kpuzzle";
import { KPattern } from "cubing/kpuzzle";
import { SLOTS } from "./catalog.ts";
import type { F2LCase, Slot } from "./catalog.ts";
import { executionTurns, mirrorAlg } from "./notation.ts";
import type { SearchProblem, Transition } from "./search.ts";

const SLOT_POSITIONS: Record<Slot, { corner: number; edge: number }> = {
  FR: { corner: 4, edge: 8 },
  FL: { corner: 5, edge: 9 },
  BR: { corner: 7, edge: 10 },
  BL: { corner: 6, edge: 11 },
};
const CROSS = [4, 5, 6, 7];
const YAWS = ["", "y", "y2", "y'"];

/** cubing.js has white U and green F. z2 puts white D while keeping green F. */
export function whiteDownSolved(kpuzzle: KPuzzle): KPattern {
  return kpuzzle.defaultPattern().applyAlg("z2");
}

/** Intermediate rotations and slices can temporarily leave the white-down frame. */
export function tryReferenceFor(pattern: KPattern): KPattern | null {
  const base = whiteDownSolved(pattern.kpuzzle);
  const centers = pattern.patternData.CENTERS!.pieces.join(",");
  for (const yaw of YAWS) {
    const ref = base.applyAlg(yaw);
    if (ref.patternData.CENTERS!.pieces.join(",") === centers) return ref;
  }
  return null;
}

export function referenceFor(pattern: KPattern): KPattern {
  const reference = tryReferenceFor(pattern);
  if (!reference) throw new Error("Expected a white-down cube orientation");
  return reference;
}

function piecesSolved(
  pattern: KPattern,
  reference: KPattern,
  orbit: string,
  positions: number[],
): boolean {
  const actual = pattern.patternData[orbit]!;
  const expected = reference.patternData[orbit]!;
  return positions.every(
    (p) =>
      actual.pieces[p] === expected.pieces[p] && actual.orientation[p] === expected.orientation[p],
  );
}

export function hasWhiteCross(pattern: KPattern): boolean {
  return piecesSolved(pattern, referenceFor(pattern), "EDGES", CROSS);
}

export function solvedSlots(pattern: KPattern): Slot[] {
  const reference = referenceFor(pattern);
  return SLOTS.filter((slot) => {
    const { corner, edge } = SLOT_POSITIONS[slot];
    return (
      piecesSolved(pattern, reference, "CORNERS", [corner]) &&
      piecesSolved(pattern, reference, "EDGES", [edge])
    );
  });
}

export function hasF2L(pattern: KPattern): boolean {
  return hasWhiteCross(pattern) && solvedSlots(pattern).length === 4;
}

/** Only the eight F2L pieces and current yaw matter. Last-layer pieces are irrelevant. */
export interface CubeState {
  corners: number[];
  edges: number[];
  frame: number;
}

export type F2LAction =
  | { kind: "u"; alg: string; cost: number }
  | {
      kind: "case";
      alg: string;
      cost: number;
      code: string;
      slot: Slot;
      advanced: boolean;
      sourceUrl: string;
    };

interface PreparedMove {
  action: F2LAction;
  cornerMap: Uint8Array;
  edgeMap: Uint8Array;
  frames: number[];
}
interface Target {
  cornerIndex: number;
  edgeIndex: number;
}

function coordinate(pattern: KPattern, orbitName: string, piece: number): number {
  const orbit = pattern.patternData[orbitName]!;
  const pos = orbit.pieces.indexOf(piece);
  if (pos < 0) throw new Error(`Missing ${orbitName} piece ${piece}`);
  return pos * (orbitName === "CORNERS" ? 3 : 2) + orbit.orientation[pos]!;
}

function coordinateMap(
  transformation: KTransformation,
  orbitName: string,
  orientations: number,
): Uint8Array {
  const orbit = transformation.transformationData[orbitName]!;
  const map = new Uint8Array(orbit.permutation.length * orientations);
  for (let nextPos = 0; nextPos < orbit.permutation.length; nextPos++) {
    const oldPos = orbit.permutation[nextPos]!;
    for (let ori = 0; ori < orientations; ori++) {
      map[oldPos * orientations + ori] =
        nextPos * orientations + ((ori + orbit.orientationDelta[nextPos]!) % orientations);
    }
  }
  return map;
}

function setupForSlot(setup: string, slot: Slot): string {
  if (slot === "FR") return setup;
  if (slot === "FL") return mirrorAlg(setup, "LR");
  const back = mirrorAlg(setup, "FB");
  return slot === "BR" ? back : mirrorAlg(back, "LR");
}

export function createF2LModel(kpuzzle: KPuzzle, cases: readonly F2LCase[]) {
  const base = whiteDownSolved(kpuzzle);
  const references = YAWS.map((yaw) => base.applyAlg(yaw));
  const centerKeys = references.map((ref) => ref.patternData.CENTERS!.pieces.join(","));
  const cornerIds = [4, 5, 6, 7].map((p) => base.patternData.CORNERS!.pieces[p]!);
  const edgeIds = [8, 9, 10, 11].map((p) => base.patternData.EDGES!.pieces[p]!);
  const frameOf = (pattern: KPattern): number => {
    const frame = centerKeys.indexOf(pattern.patternData.CENTERS!.pieces.join(","));
    if (frame < 0) throw new Error("Algorithm leaves the cube outside a white-down orientation");
    return frame;
  };
  const stateFromPattern = (pattern: KPattern): CubeState => {
    const frame = frameOf(pattern);
    if (!piecesSolved(pattern, references[frame]!, "EDGES", CROSS))
      throw new Error("Initial cross must be solved");
    return {
      frame,
      corners: cornerIds.map((id) => coordinate(pattern, "CORNERS", id)),
      edges: edgeIds.map((id) => coordinate(pattern, "EDGES", id)),
    };
  };
  const goals = references.map(stateFromPattern);
  const targets: Target[][] = references.map((ref) =>
    SLOTS.map((slot) => ({
      cornerIndex: cornerIds.indexOf(ref.patternData.CORNERS!.pieces[SLOT_POSITIONS[slot].corner]!),
      edgeIndex: edgeIds.indexOf(ref.patternData.EDGES!.pieces[SLOT_POSITIONS[slot].edge]!),
    })),
  );
  const lookups = references.map(() => SLOTS.map(() => new Map<number, PreparedMove[]>()));
  const prepared: PreparedMove[] = [];
  function prepare(action: F2LAction): PreparedMove {
    const transformation = kpuzzle.algToTransformation(action.alg);
    const frames = references.map((ref) => {
      const result = ref.applyTransformation(transformation);
      const frame = frameOf(result);
      if (!piecesSolved(result, references[frame]!, "EDGES", CROSS)) {
        throw new Error(`${action.alg} does not preserve the cross at its boundary`);
      }
      return frame;
    });
    const move = {
      action,
      frames,
      cornerMap: coordinateMap(transformation, "CORNERS", 3),
      edgeMap: coordinateMap(transformation, "EDGES", 2),
    };
    prepared.push(move);
    return move;
  }
  const uMoves = ["U", "U2", "U'"].map((alg) => prepare({ kind: "u", alg, cost: 1 }));
  for (const entry of cases) {
    for (const [slotIndex, slot] of SLOTS.entries()) {
      const preference = entry.slots[slot];
      if (!preference) continue;
      if (executionTurns(preference.alg) !== preference.etm || preference.etm <= 0) {
        throw new Error(`Invalid ETM for ${entry.code}/${slot}`);
      }
      const move = prepare({
        kind: "case",
        alg: preference.alg,
        cost: preference.etm,
        code: entry.code,
        slot,
        advanced: !entry.basic,
        sourceUrl: preference.sourceUrl,
      });
      const inverse = new Alg(preference.alg).invert();
      for (let frame = 0; frame < references.length; frame++) {
        const { cornerIndex, edgeIndex } = targets[frame]![slotIndex]!;
        const required = references[move.frames[frame]!]!.applyAlg(inverse);
        const c = coordinate(required, "CORNERS", cornerIds[cornerIndex]!);
        const e = coordinate(required, "EDGES", edgeIds[edgeIndex]!);
        const canonical = references[frame]!.applyAlg(setupForSlot(entry.setup, slot)).applyAlg(
          preference.auf,
        );
        if (
          c !== coordinate(canonical, "CORNERS", cornerIds[cornerIndex]!) ||
          e !== coordinate(canonical, "EDGES", edgeIds[edgeIndex]!)
        ) {
          throw new Error(
            `Extracted algorithm does not match source case ${entry.code}/${slot}: ${preference.alg}`,
          );
        }
        const lookup = lookups[frame]![slotIndex]!;
        const key = c * 24 + e;
        lookup.getOrInsertComputed(key, () => []).push(move);
      }
    }
  }
  const apply = (state: CubeState, move: PreparedMove): CubeState => ({
    frame: move.frames[state.frame]!,
    corners: state.corners.map((c) => move.cornerMap[c]!),
    edges: state.edges.map((e) => move.edgeMap[e]!),
  });
  const key = (state: CubeState): number => {
    let key = state.frame;
    for (const coordinate of [...state.corners, ...state.edges]) key = key * 24 + coordinate;
    return key;
  };
  const isGoal = (state: CubeState): boolean => {
    const goal = goals[state.frame]!;
    return (
      state.corners.every((c, i) => c === goal.corners[i]) &&
      state.edges.every((e, i) => e === goal.edges[i])
    );
  };
  function* expand(state: CubeState): Iterable<Transition<CubeState, F2LAction>> {
    for (const move of uMoves) yield { state: apply(state, move), action: move.action, cost: 1 };
    for (let slot = 0; slot < SLOTS.length; slot++) {
      const { cornerIndex, edgeIndex } = targets[state.frame]![slot]!;
      const signature = state.corners[cornerIndex]! * 24 + state.edges[edgeIndex]!;
      for (const move of lookups[state.frame]![slot]!.get(signature) ?? []) {
        yield { state: apply(state, move), action: move.action, cost: move.action.cost };
      }
    }
  }
  const problem: SearchProblem<CubeState, F2LAction> = { key, isGoal, expand };
  return { problem, stateFromPattern, preparedMoveCount: prepared.length, goals };
}
