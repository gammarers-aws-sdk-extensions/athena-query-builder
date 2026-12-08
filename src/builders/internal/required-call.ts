import type { WhereClause } from './where-clause';
import { AthenaQueryBuilderValidateError } from '../../core/errors';

/**
 * Message for a chain method the caller must invoke before `toSql()`.
 *
 * @param method - Builder method name, without parentheses.
 * @returns Error message ending in `is required before toSql()`.
 */
export const requiredCall = (method: string): string =>
  `${method}() is required before toSql()`;

/** Opt-in stored when `allRows()` allows an `UPDATE` or `DELETE` with no WHERE clause. */
export const ALL_ROWS = 'all' as const;

/** Error when `UPDATE` or `DELETE` would affect every row without `allRows()`. */
export const WHERE_REQUIRED_MESSAGE =
  'WHERE is required before toSql(); call allRows() to affect every row';

/**
 * Rejects an `UPDATE` or `DELETE` that has no WHERE clause and no `allRows()` opt-in.
 *
 * A WHERE clause satisfies the guard even when `allRows()` was also called.
 * The clause is still rendered.
 *
 * @param clauses - Collected WHERE entries.
 * @param allRows - {@link ALL_ROWS} when the caller opted in. Otherwise omitted.
 * @throws {AthenaQueryBuilderValidateError} When {@link clauses} is empty and {@link allRows} is omitted.
 */
export const assertWhereOrAllRows = (
  clauses: readonly WhereClause[],
  allRows: typeof ALL_ROWS | undefined,
): void => {
  if (clauses.length > 0) {
    return;
  }
  if (allRows === ALL_ROWS) {
    return;
  }
  throw new AthenaQueryBuilderValidateError(WHERE_REQUIRED_MESSAGE);
};
