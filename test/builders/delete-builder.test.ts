import { AthenaQueryBuilder } from '../../src';

describe('AthenaQueryBuilder (DELETE)', () => {
  test('should reject DELETE without a WHERE clause', () => {
    expect(() => new AthenaQueryBuilder().delete('example_table').toSql()).toThrow(
      'call allRows()',
    );
  });

  test('should delete every row when allRows is called', () => {
    const sql = new AthenaQueryBuilder().delete('example_table').allRows().toSql();

    expect(sql).toBe('DELETE FROM example_table');
  });

  test('should generate DELETE with whereEq', () => {
    const sql = new AthenaQueryBuilder()
      .delete('example_table')
      .whereEq('example_id', 'ex-1')
      .toSql();

    expect(sql).toBe(`DELETE FROM example_table
WHERE example_id = 'ex-1'`);
  });

  test('should escape string literals in WHERE', () => {
    const sql = new AthenaQueryBuilder()
      .delete('example_table')
      .whereEq('example_label', "it's")
      .toSql();

    expect(sql).toBe(`DELETE FROM example_table
WHERE example_label = 'it''s'`);
  });

  test('should support whereEq with null', () => {
    const sql = new AthenaQueryBuilder()
      .delete('example_table')
      .whereEq('deleted_at', null)
      .toSql();

    expect(sql).toBe(`DELETE FROM example_table
WHERE deleted_at IS NULL`);
  });

  test('should support whereIn', () => {
    const sql = new AthenaQueryBuilder()
      .delete('example_table')
      .whereIn('example_key', ['ex-1', 'ex-2'])
      .toSql();

    expect(sql).toBe(`DELETE FROM example_table
WHERE example_key IN ('ex-1', 'ex-2')`);
  });

  test('should support range, like, and not-in predicates', () => {
    const sql = new AthenaQueryBuilder()
      .delete('example_table')
      .whereBetween('example_count', 1, 5)
      .whereLike('example_name', 'ex%')
      .whereNotIn('example_key', [])
      .toSql();

    expect(sql).toBe(`DELETE FROM example_table
WHERE example_count BETWEEN 1 AND 5 AND example_name LIKE 'ex%' AND 1=1`);
  });

  test('should yield 1=0 for empty whereIn array', () => {
    const sql = new AthenaQueryBuilder()
      .delete('example_table')
      .whereIn('example_key', [])
      .toSql();

    expect(sql).toBe(`DELETE FROM example_table
WHERE 1=0`);
  });

  test('should OR parenthesized status and period groups', () => {
    const sql = new AthenaQueryBuilder()
      .delete('example_table')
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

    expect(sql).toBe(`DELETE FROM example_table
WHERE (example_status = 'open' AND example_created_at >= '2024-01-01') \
OR (example_status = 'closed' AND example_closed_at BETWEEN '2024-01-01' AND '2024-02-01')`);
  });

  test('should combine whereEq and whereIn', () => {
    const sql = new AthenaQueryBuilder()
      .delete('example_table')
      .whereIn('example_key', ['ex-1', 'ex-2'])
      .whereEq('example_status', 'active')
      .toSql();

    expect(sql).toBe(`DELETE FROM example_table
WHERE example_key IN ('ex-1', 'ex-2') AND example_status = 'active'`);
  });

  test('should keep branches immutable without affecting each other', () => {
    const base = new AthenaQueryBuilder().delete('example_table');

    const withKey = base.whereEq('example_id', 'ex-a');
    const withOther = base.whereEq('example_id', 'ex-b');
    const withAllRows = base.allRows();

    expect(withKey.toSql()).toBe(`DELETE FROM example_table
WHERE example_id = 'ex-a'`);
    expect(withOther.toSql()).toBe(`DELETE FROM example_table
WHERE example_id = 'ex-b'`);
    expect(withAllRows.toSql()).toBe('DELETE FROM example_table');
    expect(() => base.toSql()).toThrow('call allRows()');
  });

  test('should return the same SQL from build() and toSql()', () => {
    const builder = new AthenaQueryBuilder()
      .delete('example_table')
      .whereEq('example_id', 'ex-1');
    expect(builder.build()).toBe(builder.toSql());
  });

  test('should reject invalid identifiers', () => {
    expect(() => new AthenaQueryBuilder().delete('bad-table').toSql()).toThrow(
      'Invalid SQL identifier',
    );
  });

  test('should reject mixing DELETE with SELECT methods', () => {
    const deleteBuilder = new AthenaQueryBuilder().delete('example_table');

    expect(() => deleteBuilder.select(['example_id'])).toThrow(
      'not available for delete',
    );
    expect(() => deleteBuilder.from('example_table')).toThrow(
      'not available for delete',
    );
  });

  test('should reject mixing DELETE with INSERT methods', () => {
    const deleteBuilder = new AthenaQueryBuilder().delete('example_table');

    expect(() => deleteBuilder.into('example_table')).toThrow(
      'not available for delete',
    );
    expect(() => deleteBuilder.values({ example_id: 'ex-1' })).toThrow(
      'not available for delete',
    );
  });

  test('should reject mixing DELETE with UPDATE methods', () => {
    const deleteBuilder = new AthenaQueryBuilder().delete('example_table');

    expect(() => deleteBuilder.update('example_table')).toThrow(
      'not available for delete',
    );
    expect(() => deleteBuilder.set({ example_value: 'hello' })).toThrow(
      'not available for delete',
    );
  });
});
