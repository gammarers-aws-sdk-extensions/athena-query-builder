import { pushWhere } from './push-where';
import { ALL_ROWS, assertWhereOrAllRows, requiredCall } from './required-call';
import type { WhereClause } from './where-clause';
import { AthenaQueryBuilderValidateError } from '../../core/errors';

/**
 * Immutable internal state for a `DELETE` statement.
 */
export interface DeleteBuilderState {
  readonly table?: string;
  readonly whereClauses: readonly WhereClause[];
  /** Set by `allRows()` so a delete with no WHERE clause can be rendered. */
  readonly allRows?: typeof ALL_ROWS;
}

/** Default empty `DELETE` builder state. */
export const EMPTY_DELETE_STATE: DeleteBuilderState = {
  whereClauses: [],
};

/**
 * Builds a `DELETE` statement from {@link state}.
 *
 * @param state - DELETE builder state.
 * @returns Complete DELETE statement.
 * @throws {AthenaQueryBuilderValidateError} When `delete()` has not been called, or when no WHERE
 *   clause and no `allRows()` opt-in are present.
 */
export const renderDeleteSql = (state: DeleteBuilderState): string => {
  if (state.table === undefined) {
    throw new AthenaQueryBuilderValidateError(requiredCall('delete'));
  }

  assertWhereOrAllRows(state.whereClauses, state.allRows);

  const parts: string[] = [`DELETE FROM ${state.table}`];

  pushWhere(parts, state.whereClauses);

  return parts.join('\n');
};
