/**
 * Athena typed literal.
 *
 * A plain string renders as `VARCHAR`. These objects render as `DATE '...'`,
 * `TIME '...'`, `TIMESTAMP '...'`, or `DECIMAL '...'` so the value matches a
 * typed column in comparisons, `INSERT`, and `UPDATE`.
 *
 * @example
 * ```ts
 * { kind: 'date', value: '2024-01-15' }
 * { kind: 'timestamp', value: '2024-01-15 00:00:00 UTC' }
 * { kind: 'decimal', value: '12.50' }
 * ```
 */
export type SqlTypedLiteral =
  | {
    /** SQL `DATE` literal. */
    readonly kind: 'date';
    /** Calendar date `YYYY-MM-DD`. */
    readonly value: string;
  }
  | {
    /** SQL `TIME` literal. */
    readonly kind: 'time';
    /** Time of day `HH:MM:SS` with an optional fraction of up to 9 digits. */
    readonly value: string;
  }
  | {
    /** SQL `TIMESTAMP` literal. */
    readonly kind: 'timestamp';
    /**
     * `YYYY-MM-DD HH:MM:SS` with an optional fraction.
     * An optional `UTC` or `±HH:MM` suffix may follow.
     */
    readonly value: string;
  }
  | {
    /** SQL `DECIMAL` literal. */
    readonly kind: 'decimal';
    /** Optional sign, digits, and an optional fraction. No exponent. */
    readonly value: string;
  };

/**
 * Athena `ARRAY` literal.
 *
 * Elements use the same scalar rules, including nested maps and rows.
 * An empty list renders `ARRAY[]`.
 *
 * @example
 * ```ts
 * { kind: 'array', values: [1, 'a', null] }
 * ```
 */
export type SqlArrayLiteral = {
  /** SQL `ARRAY` literal. */
  readonly kind: 'array';
  /** Elements in order. */
  readonly values: readonly WhereScalar[];
};

/**
 * One key and value inside a {@link SqlMapLiteral}.
 */
export type SqlMapEntry = {
  /** Map key. */
  readonly key: WhereScalar;
  /** Map value. */
  readonly value: WhereScalar;
};

/**
 * Athena `MAP` literal.
 *
 * Athena writes a map as `MAP(ARRAY[...], ARRAY[...])`. An empty map renders `MAP()`.
 *
 * @example
 * ```ts
 * { kind: 'map', entries: [{ key: 'k', value: 1 }] }
 * ```
 */
export type SqlMapLiteral = {
  /** SQL `MAP` literal. */
  readonly kind: 'map';
  /** Entries in order. Each key stays aligned with its value. */
  readonly entries: readonly SqlMapEntry[];
};

/**
 * Positional Athena `ROW` literal.
 *
 * Renders `ROW(...)`. An empty field list is rejected because `ROW()` is not valid SQL.
 *
 * @example
 * ```ts
 * { kind: 'row', values: ['ann', 3] }
 * ```
 */
export type SqlRowLiteral = {
  /** SQL `ROW` literal. */
  readonly kind: 'row';
  /** Fields in position order. */
  readonly values: readonly WhereScalar[];
};

/** Array, map, or row literal. */
export type SqlCompositeLiteral = SqlArrayLiteral | SqlMapLiteral | SqlRowLiteral;

/**
 * Scalar value accepted in WHERE, INSERT, UPDATE, SET, DELETE, VALUES, and CASE.
 *
 * Array, map, and row literals nest the same scalars.
 */
export type WhereScalar = string | number | boolean | null | SqlTypedLiteral | SqlCompositeLiteral;
