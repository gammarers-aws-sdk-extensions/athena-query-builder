import { AthenaQueryBuilder } from '../../src';

describe('AthenaQueryBuilder (UPDATE)', () => {
  test('should reject UPDATE without a WHERE clause', () => {
    expect(() =>
      new AthenaQueryBuilder()
        .update('example_table')
        .set({ example_value: 'hello' })
        .toSql(),
    ).toThrow('call allRows()');
  });

  test('should update every row when allRows is called', () => {
    const sql = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_value: 'hello' })
      .allRows()
      .toSql();

    expect(sql).toBe(`UPDATE example_table
SET example_value = 'hello'`);
  });

  test('should keep WHERE when allRows is also called', () => {
    const sql = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_value: 'hello' })
      .allRows()
      .whereEq('example_id', 'ex-1')
      .toSql();

    expect(sql).toBe(`UPDATE example_table
SET example_value = 'hello'
WHERE example_id = 'ex-1'`);
  });

  test('should generate UPDATE with SET and whereEq', () => {
    const sql = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_value: 'hello' })
      .whereEq('example_id', 'ex-1')
      .toSql();

    expect(sql).toBe(`UPDATE example_table
SET example_value = 'hello'
WHERE example_id = 'ex-1'`);
  });

  test('should escape string literals in SET and WHERE', () => {
    const sql = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_name: "O'Brien" })
      .whereEq('example_label', "it's")
      .toSql();

    expect(sql).toBe(`UPDATE example_table
SET example_name = 'O''Brien'
WHERE example_label = 'it''s'`);
  });

  test('should assign an ARRAY literal in SET', () => {
    const sql = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_tags: { kind: 'array', values: ['a', 'b'] } })
      .whereEq('example_id', 'ex-1')
      .toSql();

    expect(sql).toBe(`UPDATE example_table
SET example_tags = ARRAY['a', 'b']
WHERE example_id = 'ex-1'`);
  });

  test('should render a DATE literal in SET', () => {
    const sql = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_on: { kind: 'date', value: '2024-01-15' } })
      .allRows()
      .toSql();

    expect(sql).toBe(`UPDATE example_table
SET example_on = DATE '2024-01-15'`);
  });

  test('should support number, boolean, and null scalars in SET', () => {
    const sql = new AthenaQueryBuilder()
      .update('example_table')
      .set({
        example_count: 3,
        example_active: true,
        deleted_at: null,
      })
      .whereEq('example_id', 'ex-1')
      .toSql();

    expect(sql).toBe(`UPDATE example_table
SET example_count = 3, example_active = TRUE, deleted_at = NULL
WHERE example_id = 'ex-1'`);
  });

  test('should support whereIn', () => {
    const sql = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_status: 'archived' })
      .whereIn('example_key', ['ex-1', 'ex-2'])
      .toSql();

    expect(sql).toBe(`UPDATE example_table
SET example_status = 'archived'
WHERE example_key IN ('ex-1', 'ex-2')`);
  });

  test('should OR parenthesized status and period groups', () => {
    const sql = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_status: 'archived' })
      .whereGroup((query) =>
        query
          .whereEq('example_status', 'open')
          .whereGte('example_created_at', '2024-01-01'),
      )
      .orWhereGroup((query) =>
        query
          .whereEq('example_status', 'closed')
          .whereBetween('example_closed_at', '2024-01-01', '2024-02-01'),
      )
      .toSql();

    expect(sql).toBe(`UPDATE example_table
SET example_status = 'archived'
WHERE (example_status = 'open' AND example_created_at >= '2024-01-01') \
OR (example_status = 'closed' AND example_closed_at BETWEEN '2024-01-01' AND '2024-02-01')`);
  });

  test('should support comparison and negated where predicates', () => {
    const sql = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_status: 'archived' })
      .whereGt('example_count', 0)
      .whereNe('deleted_at', null)
      .toSql();

    expect(sql).toBe(`UPDATE example_table
SET example_status = 'archived'
WHERE example_count > 0 AND deleted_at IS NOT NULL`);
  });

  test('should yield 1=0 for empty whereIn array', () => {
    const sql = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_status: 'archived' })
      .whereIn('example_key', [])
      .toSql();

    expect(sql).toBe(`UPDATE example_table
SET example_status = 'archived'
WHERE 1=0`);
  });

  test('should merge assignments across multiple set() calls', () => {
    const sql = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_value: 'a' })
      .set({ example_count: 1 })
      .whereEq('example_id', 'ex-1')
      .toSql();

    expect(sql).toBe(`UPDATE example_table
SET example_value = 'a', example_count = 1
WHERE example_id = 'ex-1'`);
  });

  test('should keep branches immutable without affecting each other', () => {
    const base = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_value: 'base' });

    const withWhere = base.whereEq('example_id', 'ex-a');
    const withAllRows = base.allRows();
    const withOtherSet = base.set({ example_count: 2 });

    expect(withWhere.toSql()).toBe(`UPDATE example_table
SET example_value = 'base'
WHERE example_id = 'ex-a'`);
    expect(withAllRows.toSql()).toBe(`UPDATE example_table
SET example_value = 'base'`);
    expect(() => withOtherSet.toSql()).toThrow('call allRows()');
    expect(() => base.toSql()).toThrow('call allRows()');
  });

  test('should return the same SQL from build() and toSql()', () => {
    const builder = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_value: 'hello' })
      .allRows();
    expect(builder.build()).toBe(builder.toSql());
  });

  test('should throw when update or set is missing', () => {
    expect(() =>
      new AthenaQueryBuilder().set({ example_value: 'hello' }).toSql(),
    ).toThrow('update()');
    expect(() =>
      new AthenaQueryBuilder().update('example_table').toSql(),
    ).toThrow('set()');
  });

  test('should throw when set has no columns', () => {
    expect(() =>
      new AthenaQueryBuilder().update('example_table').set({}).toSql(),
    ).toThrow('at least one column');
  });

  test('should reject invalid identifiers', () => {
    expect(() =>
      new AthenaQueryBuilder()
        .update('bad-table')
        .set({ example_value: 'hello' })
        .toSql(),
    ).toThrow('Invalid SQL identifier');
  });

  test('should reject mixing UPDATE with SELECT methods', () => {
    const updateBuilder = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_value: 'hello' });

    expect(() => updateBuilder.select(['example_id'])).toThrow(
      'not available for update',
    );
    expect(() => updateBuilder.from('example_table')).toThrow(
      'not available for update',
    );
  });

  test('should reject mixing UPDATE with INSERT methods', () => {
    const updateBuilder = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_value: 'hello' });

    expect(() => updateBuilder.into('example_table')).toThrow(
      'not available for update',
    );
    expect(() => updateBuilder.values({ example_id: 'ex-1' })).toThrow(
      'not available for update',
    );
  });

  test('should reject allRows before update or delete', () => {
    expect(() => new AthenaQueryBuilder().allRows()).toThrow(
      'update() or delete() is required before allRows()',
    );
  });

  test('should reject mixing UPDATE with DELETE methods', () => {
    const updateBuilder = new AthenaQueryBuilder()
      .update('example_table')
      .set({ example_value: 'hello' });

    expect(() => updateBuilder.delete('example_table')).toThrow(
      'not available for update',
    );
  });
});
