/**
 * Public re-exports of scalar literal types defined in `core`.
 *
 * Definitions live in `core` so formatting helpers do not import `types`.
 *
 * @module types
 */
export type {
  SqlArrayLiteral,
  SqlCompositeLiteral,
  SqlMapEntry,
  SqlMapLiteral,
  SqlRowLiteral,
  SqlTypedLiteral,
  WhereScalar,
} from '../core/scalar';
