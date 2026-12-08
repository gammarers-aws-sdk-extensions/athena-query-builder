import { AthenaQueryBuilderValidateError } from './errors';
import type {
  SqlArrayLiteral,
  SqlCompositeLiteral,
  SqlMapEntry,
  SqlMapLiteral,
  SqlRowLiteral,
  WhereScalar,
} from './scalar';

/** `kind` values that render as Athena array, map, or row constructors. */
const COMPOSITE_KIND = Object.freeze({
  ARRAY: 'array',
  MAP: 'map',
  ROW: 'row',
} as const);

/** SQL for a map with no entries. `MAP()` is the Athena constructor for that case. */
const EMPTY_MAP_SQL = 'MAP()';

/**
 * Whether {@link literal} is an array, map, or row rather than a typed scalar.
 *
 * @param literal - Object scalar whose `kind` selects the SQL constructor.
 * @returns `true` when formatting should use {@link formatCompositeLiteral}.
 */
export const isCompositeLiteral = (
  literal: { readonly kind: string },
): literal is SqlCompositeLiteral => {
  const kind: string = literal.kind;
  return kind === COMPOSITE_KIND.ARRAY
    || kind === COMPOSITE_KIND.MAP
    || kind === COMPOSITE_KIND.ROW;
};

/**
 * Renders an array, map, or row. Nested scalars go through {@link formatValue}.
 *
 * @param literal - Composite literal already known to be array, map, or row.
 * @param formatValue - Renders one nested scalar, including another composite.
 * @returns SQL such as `ARRAY[1, 'a']`, `MAP(ARRAY['k'], ARRAY[1])`, or `ROW(1, 'a')`.
 * @throws {AthenaQueryBuilderValidateError} When a list field is not an array, a map entry
 *   has no key or value, or a row has no fields.
 */
export const formatCompositeLiteral = (
  literal: SqlCompositeLiteral,
  formatValue: (value: WhereScalar) => string,
): string => {
  if (literal.kind === COMPOSITE_KIND.ARRAY) {
    return formatArray(literal, formatValue);
  }
  if (literal.kind === COMPOSITE_KIND.MAP) {
    return formatMap(literal, formatValue);
  }
  return formatRow(literal, formatValue);
};

const formatElements = (
  values: readonly WhereScalar[],
  formatValue: (value: WhereScalar) => string,
): string => values.map((element) => formatValue(element)).join(', ');

const formatArray = (
  literal: SqlArrayLiteral,
  formatValue: (value: WhereScalar) => string,
): string => {
  const values = literal.values;
  if (!Array.isArray(values)) {
    throw new AthenaQueryBuilderValidateError('Array literal values must be an array');
  }
  return `ARRAY[${formatElements(values, formatValue)}]`;
};

const formatMap = (
  literal: SqlMapLiteral,
  formatValue: (value: WhereScalar) => string,
): string => {
  const entries = literal.entries;
  if (!Array.isArray(entries)) {
    throw new AthenaQueryBuilderValidateError('Map literal entries must be an array');
  }
  if (entries.length === 0) {
    return EMPTY_MAP_SQL;
  }

  const keys: string[] = [];
  const values: string[] = [];
  for (const entry of entries) {
    const pair = assertMapEntry(entry);
    keys.push(formatValue(pair.key));
    values.push(formatValue(pair.value));
  }
  return `MAP(ARRAY[${keys.join(', ')}], ARRAY[${values.join(', ')}])`;
};

const formatRow = (
  literal: SqlRowLiteral,
  formatValue: (value: WhereScalar) => string,
): string => {
  const values = literal.values;
  if (!Array.isArray(values)) {
    throw new AthenaQueryBuilderValidateError('Row literal values must be an array');
  }
  // `ROW()` is not valid Athena SQL.
  if (values.length === 0) {
    throw new AthenaQueryBuilderValidateError(
      'Row literal values must contain at least one element',
    );
  }
  return `ROW(${formatElements(values, formatValue)})`;
};

/**
 * A JavaScript caller can put any value in `entries`. Keep objects that have both fields.
 *
 * @param entry - One map entry from the caller.
 * @returns The same entry when `key` and `value` are present.
 * @throws {AthenaQueryBuilderValidateError} When {@link entry} is not an object with both fields.
 */
const assertMapEntry = (entry: unknown): SqlMapEntry => {
  if (!isMapEntry(entry)) {
    throw new AthenaQueryBuilderValidateError('Map literal entry must include key and value');
  }
  return entry;
};

const isMapEntry = (entry: unknown): entry is SqlMapEntry => {
  if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
    return false;
  }
  if (!('key' in entry) || !('value' in entry)) {
    return false;
  }
  if (entry.key === undefined || entry.value === undefined) {
    return false;
  }
  return true;
};
