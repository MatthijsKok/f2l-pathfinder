export const SLOTS = ["FR", "FL", "BR", "BL"] as const;
export type Slot = (typeof SLOTS)[number];

export interface PreferredAlgorithm {
  /** Exact displayed algorithm, without the separate AUF column. Do not simplify. */
  alg: string;
  auf: string;
  etm: number;
  proUses: number;
  sourceUrl: string;
  mirroredFrom?: Slot;
}

export interface F2LCase {
  code: string;
  name: string;
  basic: boolean;
  /** Canonical front-right setup from the source, used to validate recognition. */
  setup: string;
  algDataDate: string;
  /** Some advanced source pages explicitly have zero algorithms. */
  slots: Record<Slot, PreferredAlgorithm | null>;
}

export interface F2LCatalog {
  schemaVersion: 1;
  fetchedAt: string;
  /** Latest source data date; individual case pages can have older dates. */
  algDataDate: string;
  sourceDataDates: string[];
  source: string;
  ranking: string;
  metric: string;
  cases: F2LCase[];
}
