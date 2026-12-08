import { formatColumnCompare } from './format-where';
import { assertIdentifier, formatScalar } from './instances';
import { AthenaQueryBuilderValidateError } from '../../core/errors';
import {
  CAST_SIMPLE_TYPES,
  DATE_TRUNC_UNITS,
  type CaseThen,
  type CaseWhen,
  type CastDecimalType,
  type CastType,
  type SelectColumn,
  type SelectExpr,
  type SelectExprArg,
} from '../../types';

/** Inclusive precision accepted for `CAST(... AS decimal(precision, scale))`. */
const DECIMAL_PRECISION_RANGE = Object.freeze({
  min: 1,
  max: 38,
} as const);

/** Allow-lists derived from the public type constants. */
const DATE_TRUNC_UNIT_SET: ReadonlySet<string> = new Set(DATE_TRUNC_UNITS);
const CAST_SIMPLE_TYPE_SET: ReadonlySet<string> = new Set(CAST_SIMPLE_TYPES);

const CASE_NULL_MESSAGE =
  "CASE comparison does not accept null; use '=' or '<>' for null checks";

/**
 * Renders one SELECT list entry.
 *
 * @param col - Column identifier, aliased column, or expression.
 * @returns SQL fragment for the SELECT list.
 * @throws {AthenaQueryBuilderValidateError} When a name, unit, type, or CASE branch is invalid.
 */
export const formatSelectColumn = (col: SelectColumn): string => {
  if (typeof col === 'string') {
    return assertIdentifier.execute(col);
  }
  if ('expr' in col) {
    return withAlias(formatSelectExpr(col.expr), col.as);
  }
  return withAlias(assertIdentifier.execute(col.column), col.as);
};

/**
 * Appends `AS alias` when an alias is present.
 *
 * @param sql - Expression SQL already rendered.
 * @param alias - Optional alias. Omitted when undefined.
 * @returns `sql` or `sql AS alias`.
 * @throws {AthenaQueryBuilderValidateError} When {@link alias} is not a valid identifier.
 */
const withAlias = (sql: string, alias: string | undefined): string => {
  if (alias === undefined) {
    return sql;
  }
  return `${sql} AS ${assertIdentifier.execute(alias)}`;
};

/**
 * Renders one SELECT expression.
 *
 * @param expr - `count`, `sum`, `lower`, `dateTrunc`, `cast`, or searched `case`.
 * @returns SQL for that expression.
 * @throws {AthenaQueryBuilderValidateError} When {@link expr} has an unknown kind or a nested value is invalid.
 */
const formatSelectExpr = (expr: SelectExpr): string => {
  if (expr.kind === 'count') {
    return formatCount(expr.column);
  }
  if (expr.kind === 'sum') {
    return `SUM(${formatSelectArg(expr.column)})`;
  }
  if (expr.kind === 'lower') {
    return `LOWER(${formatSelectArg(expr.column)})`;
  }
  if (expr.kind === 'dateTrunc') {
    return formatDateTrunc(expr.unit, expr.column);
  }
  if (expr.kind === 'cast') {
    return `CAST(${formatSelectArg(expr.column)} AS ${formatCastType(expr.type)})`;
  }
  if (expr.kind === 'case') {
    return formatCase(expr.when, expr.else);
  }

  // Reachable only when a non-TypeScript caller supplies an unknown kind.
  const unexpected: { readonly kind: unknown } = expr;
  throw new AthenaQueryBuilderValidateError(
    `Invalid SELECT expression kind: ${String(unexpected.kind)}`,
  );
};

/**
 * Renders `COUNT(*)` or `COUNT(column)`.
 *
 * @param column - Column to count. Omitted means `COUNT(*)`.
 * @returns SQL `COUNT` expression.
 * @throws {AthenaQueryBuilderValidateError} When {@link column} is not a valid identifier.
 */
const formatCount = (column: string | undefined): string => {
  if (column === undefined) {
    return 'COUNT(*)';
  }
  return `COUNT(${assertIdentifier.execute(column)})`;
};

/**
 * Renders a column name or a nested SELECT expression.
 *
 * @param arg - Column identifier, or a nested expression.
 * @returns SQL for the argument.
 * @throws {AthenaQueryBuilderValidateError} When {@link arg} is not a valid identifier or expression.
 */
const formatSelectArg = (arg: SelectExprArg): string => {
  if (typeof arg === 'string') {
    return assertIdentifier.execute(arg);
  }
  return formatSelectExpr(arg);
};

/**
 * Renders `DATE_TRUNC(unit, column)`.
 *
 * @param unit - Truncation unit from the public allow-list.
 * @param column - Column or nested expression to truncate.
 * @returns SQL `DATE_TRUNC` expression.
 * @throws {AthenaQueryBuilderValidateError} When {@link unit} is not allowed, or {@link column} is invalid.
 */
const formatDateTrunc = (unit: string, column: SelectExprArg): string => {
  if (!DATE_TRUNC_UNIT_SET.has(unit)) {
    throw new AthenaQueryBuilderValidateError(`Invalid DATE_TRUNC unit: ${unit}`);
  }
  return `DATE_TRUNC(${formatScalar.execute(unit)}, ${formatSelectArg(column)})`;
};

/**
 * Renders a `CAST` target type.
 *
 * @param type - Bare type name, or a decimal precision and scale.
 * @returns SQL type text such as `varchar` or `decimal(10, 2)`.
 * @throws {AthenaQueryBuilderValidateError} When {@link type} is not an allowed `CAST` target.
 */
const formatCastType = (type: CastType): string => {
  if (typeof type === 'string') {
    if (!CAST_SIMPLE_TYPE_SET.has(type)) {
      throw new AthenaQueryBuilderValidateError(`Invalid CAST type: ${type}`);
    }
    return type;
  }
  return formatDecimalCast(type);
};

/**
 * Renders `decimal(precision, scale)`.
 *
 * @param type - Decimal target. `name` must be `decimal`.
 * @returns SQL decimal type.
 * @throws {AthenaQueryBuilderValidateError} When {@link type} is not a decimal target, or precision or scale is out of range.
 */
const formatDecimalCast = (type: CastDecimalType): string => {
  if (type.name !== 'decimal') {
    throw new AthenaQueryBuilderValidateError(`Invalid CAST type: ${String(type.name)}`);
  }
  assertDecimalPrecision(type.precision);
  assertDecimalScale(type.scale, type.precision);
  return `decimal(${type.precision}, ${type.scale})`;
};

/**
 * Accepts an integer precision inside {@link DECIMAL_PRECISION_RANGE}.
 *
 * @param precision - Total number of digits.
 * @throws {AthenaQueryBuilderValidateError} When {@link precision} is not an integer in that range.
 */
const assertDecimalPrecision = (precision: number): void => {
  if (Number.isInteger(precision)
    && precision >= DECIMAL_PRECISION_RANGE.min
    && precision <= DECIMAL_PRECISION_RANGE.max) {
    return;
  }
  throw new AthenaQueryBuilderValidateError(`Invalid DECIMAL precision: ${String(precision)}`);
};

/**
 * Accepts an integer scale from 0 through the precision.
 *
 * @param scale - Digits after the decimal point.
 * @param precision - Total number of digits. Scale cannot exceed it.
 * @throws {AthenaQueryBuilderValidateError} When {@link scale} is not an integer in that range.
 */
const assertDecimalScale = (scale: number, precision: number): void => {
  if (Number.isInteger(scale) && scale >= 0 && scale <= precision) {
    return;
  }
  throw new AthenaQueryBuilderValidateError(`Invalid DECIMAL scale: ${String(scale)}`);
};

/**
 * Renders a searched `CASE`.
 *
 * @param when - `WHEN` branches. At least one is required.
 * @param otherwise - Optional `ELSE` result.
 * @returns SQL `CASE` expression.
 * @throws {AthenaQueryBuilderValidateError} When {@link when} is empty, or a branch is invalid.
 */
const formatCase = (when: readonly CaseWhen[], otherwise: CaseThen | undefined): string => {
  if (when.length === 0) {
    throw new AthenaQueryBuilderValidateError('CASE requires at least one WHEN');
  }
  const branches = when.map((branch) => formatWhen(branch)).join(' ');
  if (otherwise === undefined) {
    return `CASE ${branches} END`;
  }
  return `CASE ${branches} ELSE ${formatCaseResult(otherwise)} END`;
};

/**
 * Renders one `WHEN` branch.
 *
 * @param when - Comparison and the `THEN` result.
 * @returns SQL `WHEN ... THEN ...` fragment.
 * @throws {AthenaQueryBuilderValidateError} When the comparison or result is invalid.
 */
const formatWhen = (when: CaseWhen): string => {
  const condition = formatColumnCompare(when.column, when.op, when.value, CASE_NULL_MESSAGE);
  return `WHEN ${condition} THEN ${formatCaseResult(when.then)}`;
};

/**
 * A `{ column }` result is an identifier. Typed literals are objects too, so
 * a `kind` field keeps them on the scalar path.
 */
const formatCaseResult = (result: CaseThen): string => {
  if (isColumnResult(result)) {
    return assertIdentifier.execute(result.column);
  }
  return formatScalar.execute(result);
};

const isColumnResult = (
  result: CaseThen,
): result is Extract<CaseThen, { readonly column: string }> =>
  typeof result === 'object' && result !== null && 'column' in result && !('kind' in result);
