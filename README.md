# Athena Query Builder

[![npm version](https://img.shields.io/npm/v/athena-query-builder?style=flat-square)](https://www.npmjs.com/package/athena-query-builder)
[![license](https://img.shields.io/npm/l/athena-query-builder?style=flat-square)](https://www.npmjs.com/package/athena-query-builder)
[![Node.js](https://img.shields.io/node/v/athena-query-builder?style=flat-square)](https://www.npmjs.com/package/athena-query-builder)
[![build](https://img.shields.io/github/actions/workflow/status/gammarers-aws-sdk-extensions/athena-query-builder/build.yml?label=build&style=flat-square)](https://github.com/gammarers-aws-sdk-extensions/athena-query-builder/actions/workflows/build.yml)

Fluent, immutable SQL builder for **AWS Athena** (Presto/Trino-style SQL). Build single-table `SELECT`, `INSERT`, `UPDATE`, and `DELETE` statements with escaped string literals—no query execution, catalog access, or ORM.

## Features

- **Fluent chain API** — Knex/Lucid-style method chaining; each call returns a new immutable instance
- **Unified builder** — One `AthenaQueryBuilder` class for `SELECT`, `INSERT`, `UPDATE`, and `DELETE`
- **Single-table `SELECT`** — `select`, `from`, `whereEq`, `whereNe`, `whereLt`, `whereGt`, `whereLte`, `whereGte`, `whereBetween`, `whereLike`, `whereIn`, `whereNotIn`, `whereGroup`, `orWhereGroup`, `orderBy`, `limit`
- **SELECT expressions** — `COUNT`, `SUM`, `LOWER`, `DATE_TRUNC`, `CAST`, and searched `CASE`, each with an optional `AS` alias
- **Typed literals** — `DATE`, `TIME`, `TIMESTAMP`, and `DECIMAL` values for `WHERE`, `INSERT`, `UPDATE`, and `CASE`
- **Composite literals** — `ARRAY`, `MAP`, and `ROW` values for `WHERE`, `INSERT`, `UPDATE`, and `CASE`
- **WHERE groups** — `whereGroup` and `orWhereGroup` parenthesize conditions and join those groups with `AND` or `OR`
- **Single-table `INSERT`** — `into`, `values` (single or multiple rows)
- **Single-table `UPDATE`** — `update`, `set`, and the same `WHERE` methods as `SELECT`
- **Single-table `DELETE`** — `delete` and the same `WHERE` methods as `SELECT`
- **Full-table guard** — `UPDATE` and `DELETE` require a WHERE clause unless `allRows()` is called
- **Statement isolation** — Mixing methods for different statement kinds on the same builder throws
- **Safe literals** — String values are escaped and embedded via `QuoteString` / `FormatScalar` (no bind parameters)
- **`whereIn` empty array** — Renders `1=0` (always false) instead of invalid `IN ()`
- **`whereNotIn` empty array** — Renders `1=1` (always true) instead of invalid `NOT IN ()`
- **Identifier validation** — Unquoted names limited to alphanumeric, dot, and underscore
- **TypeScript** — Strict types for columns, sort direction, insert rows, update assignments, and scalar values
- **Utilities** — `QuoteString`, `AssertIdentifier`, and `FormatScalar` for identifiers and scalar literals

## Installation

### npm

```bash
npm install athena-query-builder
```

### yarn

```bash
yarn add athena-query-builder
```

### pnpm

```bash
pnpm add athena-query-builder
```

## Usage

### SELECT

```typescript
import { AthenaQueryBuilder } from 'athena-query-builder';

const exampleKeys = ['ex-1', 'ex-2'];

const sql = new AthenaQueryBuilder()
  .select(['example_id', { column: 'example_value', as: 'v' }])
  .from('example_table')
  .whereIn('example_key', exampleKeys)
  .whereEq('example_status', 'active')
  .orderBy('example_id', 'asc')
  .limit(1000)
  .toSql();

console.log(sql);
```

Example output:

```sql
SELECT example_id, example_value AS v
FROM example_table
WHERE example_key IN ('ex-1', 'ex-2') AND example_status = 'active'
ORDER BY example_id ASC
LIMIT 1000
```

### SELECT expressions and typed literals

`COUNT(*)` omits `column`. `SUM`, `LOWER`, `DATE_TRUNC`, and `CAST` accept a column name or a nested expression. A plain string is still a `VARCHAR` literal. Pass a typed literal when the column is `DATE`, `TIME`, `TIMESTAMP`, or `DECIMAL`.

```typescript
import { AthenaQueryBuilder } from 'athena-query-builder';

const sql = new AthenaQueryBuilder()
  .select([
    { expr: { kind: 'count' }, as: 'row_count' },
    {
      expr: {
        kind: 'cast',
        column: { kind: 'dateTrunc', unit: 'day', column: 'created_at' },
        type: 'date',
      },
      as: 'created_day',
    },
    {
      expr: {
        kind: 'case',
        when: [
          { column: 'status', op: '=', value: 'open', then: 'active' },
        ],
        else: 'other',
      },
      as: 'label',
    },
  ])
  .from('example_table')
  .whereGte('created_at', { kind: 'timestamp', value: '2024-01-15 00:00:00' })
  .whereEq('amount', { kind: 'decimal', value: '12.50' })
  .toSql();

console.log(sql);
```

Example output:

```sql
SELECT COUNT(*) AS row_count, CAST(DATE_TRUNC('day', created_at) AS date) AS created_day, CASE WHEN status = 'open' THEN 'active' ELSE 'other' END AS label
FROM example_table
WHERE created_at >= TIMESTAMP '2024-01-15 00:00:00' AND amount = DECIMAL '12.50'
```

### Composite literals

`ARRAY`, `MAP`, and `ROW` use the same scalar slots as typed literals: `WHERE`, `INSERT` `VALUES`, `UPDATE` `SET`, and `CASE` results. Nested values follow the same rules, and strings stay escaped. An empty array renders `ARRAY[]`. An empty map renders `MAP()`. `ROW` with no fields is rejected.

```typescript
import { AthenaQueryBuilder } from 'athena-query-builder';

const sql = new AthenaQueryBuilder()
  .into('example_table')
  .values({
    example_tags: { kind: 'array', values: ['a', 'b'] },
    example_props: { kind: 'map', entries: [{ key: 'k', value: 1 }] },
    example_person: { kind: 'row', values: ['ann', 3] },
  })
  .toSql();

console.log(sql);
```

Example output:

```sql
INSERT INTO example_table (example_tags, example_props, example_person)
VALUES (ARRAY['a', 'b'], MAP(ARRAY['k'], ARRAY[1]), ROW('ann', 3))
```

The same objects work in `WHERE`:

```typescript
const filtered = new AthenaQueryBuilder()
  .select(['example_id'])
  .from('example_table')
  .whereEq('example_tags', { kind: 'array', values: ['a', 'b'] })
  .toSql();
```

```sql
SELECT example_id
FROM example_table
WHERE example_tags = ARRAY['a', 'b']
```

### INSERT

```typescript
import { AthenaQueryBuilder } from 'athena-query-builder';

const sql = new AthenaQueryBuilder()
  .into('example_table')
  .values({ example_id: 'ex-1', example_value: 'hello' })
  .toSql();

console.log(sql);
```

Example output:

```sql
INSERT INTO example_table (example_id, example_value)
VALUES ('ex-1', 'hello')
```

Multiple rows:

```typescript
const sql = new AthenaQueryBuilder()
  .into('example_table')
  .values([
    { example_id: 'ex-1', example_value: 'a' },
    { example_id: 'ex-2', example_value: 'b' },
  ])
  .toSql();
```

```sql
INSERT INTO example_table (example_id, example_value)
VALUES ('ex-1', 'a'), ('ex-2', 'b')
```

### UPDATE

```typescript
import { AthenaQueryBuilder } from 'athena-query-builder';

const sql = new AthenaQueryBuilder()
  .update('example_table')
  .set({ example_value: 'hello', example_count: 1 })
  .whereEq('example_id', 'ex-1')
  .toSql();

console.log(sql);
```

Example output:

```sql
UPDATE example_table
SET example_value = 'hello', example_count = 1
WHERE example_id = 'ex-1'
```

With `whereIn` and multiple `set()` calls:

```typescript
const sql = new AthenaQueryBuilder()
  .update('example_table')
  .set({ example_status: 'archived' })
  .set({ deleted_at: null })
  .whereIn('example_key', ['ex-1', 'ex-2'])
  .toSql();
```

```sql
UPDATE example_table
SET example_status = 'archived', deleted_at = NULL
WHERE example_key IN ('ex-1', 'ex-2')
```

`UPDATE` and `DELETE` reject `toSql()` when no WHERE clause was added. Call `allRows()` to affect every row:

```typescript
const sql = new AthenaQueryBuilder()
  .update('example_table')
  .set({ example_status: 'archived' })
  .allRows()
  .toSql();
```

```sql
UPDATE example_table
SET example_status = 'archived'
```

### DELETE

```typescript
import { AthenaQueryBuilder } from 'athena-query-builder';

const sql = new AthenaQueryBuilder()
  .delete('example_table')
  .whereEq('example_id', 'ex-1')
  .toSql();

console.log(sql);
```

Example output:

```sql
DELETE FROM example_table
WHERE example_id = 'ex-1'
```

With `whereIn`:

```typescript
const sql = new AthenaQueryBuilder()
  .delete('example_table')
  .whereIn('example_key', ['ex-1', 'ex-2'])
  .toSql();
```

```sql
DELETE FROM example_table
WHERE example_key IN ('ex-1', 'ex-2')
```

### Grouped WHERE

`whereGroup` and `orWhereGroup` work on `SELECT`, `UPDATE`, and `DELETE`. Each callback receives an empty builder. Return the chain from that callback. Groups are always parenthesized. Outside a group, `AND` binds more tightly than `OR`.

```typescript
import { AthenaQueryBuilder } from 'athena-query-builder';

const sql = new AthenaQueryBuilder()
  .select(['example_id'])
  .from('example_table')
  .whereGroup((query) =>
    query
      .whereEq('example_status', 'open')
      .whereGte('example_created_at', '2024-01-01')
      .whereLt('example_created_at', '2024-02-01'),
  )
  .orWhereGroup((query) =>
    query
      .whereEq('example_status', 'closed')
      .whereBetween('example_closed_at', '2024-01-01', '2024-02-01'),
  )
  .toSql();
```

```sql
SELECT example_id
FROM example_table
WHERE (example_status = 'open' AND example_created_at >= '2024-01-01' AND example_created_at < '2024-02-01') OR (example_status = 'closed' AND example_closed_at BETWEEN '2024-01-01' AND '2024-02-01')
```

### Immutable branching

Reuse a base builder and branch without side effects:

```typescript
const base = new AthenaQueryBuilder()
  .select(['example_id'])
  .from('example_table');

const forKeyA = base.whereIn('example_key', ['ex-a']);
const forKeyB = base.whereIn('example_key', ['ex-b']);
```

### SQL formatting utilities

```typescript
import { QuoteString, AssertIdentifier, FormatScalar } from 'athena-query-builder';

new QuoteString().execute("it's");              // "'it''s'"
new AssertIdentifier().execute('example_table'); // 'example_table'
new FormatScalar().execute(42);                  // '42'
new FormatScalar().execute({ kind: 'date', value: '2024-01-15' }); // "DATE '2024-01-15'"
```

## Options

### `AthenaQueryBuilder`

#### SELECT

| Method | Description |
|--------|-------------|
| `select(columns)` | `SELECT` list. Each entry is a column name, `{ column, as? }`, or `{ expr, as? }` (`SelectExpr`). |
| `from(table)` | Single table name (validated identifier). |
| `whereEq(column, value)` | `column = literal` or `column IS NULL` when `value` is `null`. |
| `whereNe(column, value)` | `column <> literal` or `column IS NOT NULL` when `value` is `null`. |
| `whereLt(column, value)` | `column < literal`. `null` is rejected. |
| `whereGt(column, value)` | `column > literal`. `null` is rejected. |
| `whereLte(column, value)` | `column <= literal`. `null` is rejected. |
| `whereGte(column, value)` | `column >= literal`. `null` is rejected. |
| `whereBetween(column, low, high)` | `column BETWEEN low AND high` (inclusive; bounds are not reordered). `null` bounds are rejected. |
| `whereLike(column, pattern)` | `column LIKE 'pattern'`. `pattern` is a string. `%` and `_` stay wildcards; quotes are escaped. |
| `whereIn(column, values)` | `column IN (...)`; empty `values` → `1=0`. |
| `whereNotIn(column, values)` | `column NOT IN (...)`; empty `values` → `1=1`. `null` entries are rendered as `NULL`. |
| `whereGroup(build)` | Parenthesized group joined with `AND`. `build` receives an empty builder, may call WHERE methods only (including nested groups), and must return that chain. An empty group is rejected. |
| `orWhereGroup(build)` | Same as `whereGroup`, joined with `OR`. A leading `OR` is omitted when the group is the first WHERE entry. |
| `orderBy(column, direction)` | Append one `ORDER BY` entry (`'asc'` \| `'desc'`). Any other direction is rejected. |
| `orderBy(entries)` | Append multiple `{ column, direction }` entries. Each direction must be `'asc'` or `'desc'`. |
| `limit(n)` | `LIMIT n` (`n` must be a non-negative integer). |

`toSql()` for `SELECT` requires both `select()` and `from()` to have been called.

`whereEq` through `whereNotIn` join with `AND`. `whereGroup` appends a parenthesized group with `AND`, and `orWhereGroup` appends one with `OR`. When `AND` and `OR` meet outside a group, `AND` binds more tightly, matching SQL. Wrap that `OR` in `whereGroup` when the whole disjunction must be one side of an `AND`.

#### INSERT

| Method | Description |
|--------|-------------|
| `into(table)` | Target table name (validated identifier). |
| `values(row)` | Append one row (`InsertRow`). |
| `values(rows)` | Append multiple rows with the same column keys as the first row. |

`toSql()` for `INSERT` requires both `into()` and `values()` to have been called.

#### UPDATE

| Method | Description |
|--------|-------------|
| `update(table)` | Target table name (validated identifier). |
| `set(assignments)` | `SET` column assignments (`UpdateAssignments`). Multiple calls merge; later values win for the same column. `null` → `column = NULL`. |
| `whereEq` / `whereNe` / `whereLt` / `whereGt` / `whereLte` / `whereGte` / `whereBetween` / `whereLike` / `whereIn` / `whereNotIn` / `whereGroup` / `orWhereGroup` | Same as SELECT. |
| `allRows()` | Opts in to an `UPDATE` with no WHERE clause. The statement updates every row. A WHERE clause on the same builder is still rendered. |

`toSql()` for `UPDATE` requires `update()`, `set()`, and a WHERE clause. `allRows()` allows an update of every row.

#### DELETE

| Method | Description |
|--------|-------------|
| `delete(table)` | Target table name (validated identifier). |
| `whereEq` / `whereNe` / `whereLt` / `whereGt` / `whereLte` / `whereGte` / `whereBetween` / `whereLike` / `whereIn` / `whereNotIn` / `whereGroup` / `orWhereGroup` | Same as SELECT. |
| `allRows()` | Opts in to a `DELETE` with no WHERE clause. The statement deletes every row. A WHERE clause on the same builder is still rendered. |

`toSql()` for `DELETE` requires `delete()` and a WHERE clause. `allRows()` allows a delete of every row.

#### Shared

| Method | Description |
|--------|-------------|
| `toSql()` | Build the final SQL string (`SELECT`, `INSERT`, `UPDATE`, or `DELETE`). |
| `build()` | Alias for `toSql()`. |

Methods for different statement kinds (`SELECT` / `INSERT` / `UPDATE` / `DELETE`) cannot be mixed on the same builder instance. WHERE methods, including `whereGroup` and `orWhereGroup`, are shared by `SELECT`, `UPDATE`, and `DELETE`.

### Types

#### `WhereScalar`

`string` \| `number` \| `boolean` \| `null` \| `SqlTypedLiteral` \| `SqlArrayLiteral` \| `SqlMapLiteral` \| `SqlRowLiteral`

Used in `WHERE`, `INSERT`, `UPDATE` / `SET`, `DELETE`, `VALUES`, and `CASE` results. Non-finite numbers (`NaN`, `Infinity`) are rejected by `FormatScalar`. A plain string stays a quoted `VARCHAR` literal. Array, map, and row values nest the same scalars.

#### `SqlTypedLiteral`

`{ kind: 'date' \| 'time' \| 'timestamp' \| 'decimal'; value: string }`

| `kind` | `value` | SQL |
|--------|---------|-----|
| `date` | `YYYY-MM-DD` | `DATE '2024-01-15'` |
| `time` | `HH:MM:SS` with an optional fraction of up to 9 digits | `TIME '12:00:00.123'` |
| `timestamp` | `YYYY-MM-DD HH:MM:SS` with an optional fraction, then an optional `UTC` or `±HH:MM` | `TIMESTAMP '2024-01-15 00:00:00 UTC'` |
| `decimal` | optional sign, digits, and an optional fraction (no exponent) | `DECIMAL '12.50'` |

Invalid text is rejected. `2024-02-30`, `24:00:00`, a `T` between the date and time, and `1e2` are invalid.

#### `SqlArrayLiteral`

`{ kind: 'array'; values: readonly WhereScalar[] }`

Renders `ARRAY[1, 'a', NULL]`. Empty `values` renders `ARRAY[]`.

#### `SqlMapLiteral`

`{ kind: 'map'; entries: readonly SqlMapEntry[] }`

`SqlMapEntry` is `{ key: WhereScalar; value: WhereScalar }`. Renders `MAP(ARRAY['k'], ARRAY[1])`. Empty `entries` renders `MAP()`. A missing `key` or `value` is rejected.

#### `SqlRowLiteral`

`{ kind: 'row'; values: readonly WhereScalar[] }`

Renders `ROW(1, 'a')`. Empty `values` is rejected.

#### `SelectColumn`

`string` \| `{ column: string; as?: string }` \| `{ expr: SelectExpr; as?: string }`

A bare column name, an aliased column, or an expression with an optional `AS` alias.

#### `SelectExpr`

| `kind` | Shape | SQL |
|--------|-------|-----|
| `count` | `{ column?: string }` | `COUNT(*)` when `column` is omitted, otherwise `COUNT(column)` |
| `sum` | `{ column: string \| SelectExpr }` | `SUM(...)` |
| `lower` | `{ column: string \| SelectExpr }` | `LOWER(...)` |
| `dateTrunc` | `{ unit: DateTruncUnit; column: string \| SelectExpr }` | `DATE_TRUNC('day', ...)` |
| `cast` | `{ column: string \| SelectExpr; type: CastType }` | `CAST(... AS varchar)` or `CAST(... AS decimal(10, 2))` |
| `case` | `{ when: CaseWhen[]; else?: CaseThen }` | searched `CASE WHEN ... THEN ... ELSE ... END` |

`DateTruncUnit` is `millisecond`, `second`, `minute`, `hour`, `day`, `week`, `month`, `quarter`, or `year`.

`CastType` is `boolean`, `tinyint`, `smallint`, `integer`, `bigint`, `real`, `double`, `varchar`, `date`, `time`, `timestamp`, or `{ name: 'decimal'; precision: number; scale: number }`. Precision is 1–38. Scale is 0 through the precision.

`CaseWhen` is `{ column, op, value, then }`. `op` is `=`, `<>`, `<`, `>`, `<=`, or `>=`. `null` with `=` / `<>` becomes `IS NULL` / `IS NOT NULL`. Other operators reject `null`. `then` and `else` are a `WhereScalar` or `{ column: string }`. An empty `when` list is rejected.

#### `OrderDirection`

`'asc'` \| `'desc'`

#### `OrderByEntry`

`{ column: string; direction: OrderDirection }`

#### `InsertRow`

`Record<string, WhereScalar>`

Column order follows `Object.keys` insertion order of the first row passed to `values()`.

#### `UpdateAssignments`

`Record<string, WhereScalar>`

Column order follows `Object.keys` insertion order of the object passed to `set()` (merged across multiple calls).

### Errors

Check the subclass before the base class.

| Error | When |
|-------|------|
| `AthenaQueryBuilderValidateError` | Invalid input: bad identifiers, missing required calls, mixed statement kinds, non-finite numbers, a sort direction other than `'asc'` or `'desc'`, `null` in comparisons or `BETWEEN`, a non-string `LIKE` pattern, an empty WHERE group, a WHERE group callback that does not return the builder, a WHERE group callback that calls a non-WHERE method, an invalid `DATE` / `TIME` / `TIMESTAMP` / `DECIMAL` literal, an invalid `ARRAY` / `MAP` / `ROW` literal, an unknown `DATE_TRUNC` unit, an invalid `CAST` type, an empty `CASE`, a `CASE` inequality compared with `null`, or an `UPDATE` or `DELETE` that has no WHERE clause and did not call `allRows()`. |
| `AthenaQueryBuilderError` | Abstract base. Every error from this package is an instance of this class. |

### Out of scope (current phase)

- `JOIN`, `WITH`, subquery `FROM`, `GROUP BY`, `HAVING`, window functions, `COUNT(DISTINCT ...)`
- `StartQueryExecution`, result polling, Glue catalog APIs
- Environment variable reads or query-plan optimization

## Requirements

- **Node.js** `>= 20.0.0`

## License

This project is licensed under the Apache-2.0 License.
