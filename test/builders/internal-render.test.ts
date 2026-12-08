import {
  AthenaQueryBuilderValidateError,
  type InsertRow,
} from '../../src';
import { renderDeleteSql } from '../../src/builders/internal/delete-state';
import { renderInsertSql } from '../../src/builders/internal/insert-state';
import { renderUpdateSql } from '../../src/builders/internal/update-state';

describe('internal statement renderers', () => {
  test('should reject DELETE state without a table', () => {
    expect(() => renderDeleteSql({ whereClauses: [] })).toThrow(
      AthenaQueryBuilderValidateError,
    );
    expect(() => renderDeleteSql({ whereClauses: [] })).toThrow(
      'delete() is required before toSql()',
    );
  });

  test('should reject INSERT rows when the first row is missing', () => {
    // InsertRow does not include a missing row.
    // undefined is passed to lock the runtime rejection.
    const rows = [undefined as unknown as InsertRow];

    expect(() => renderInsertSql({ table: 'example_table', rows })).toThrow(
      'values() is required before toSql()',
    );
  });

  test('should reject an UPDATE that has assignments but no WHERE clause', () => {
    expect(() => renderUpdateSql({
      table: 'example_table',
      assignments: { example_value: 'hello' },
      whereClauses: [],
    })).toThrow('call allRows()');
  });

  test('should reject a DELETE that names a table but has no WHERE clause', () => {
    expect(() => renderDeleteSql({
      table: 'example_table',
      whereClauses: [],
    })).toThrow('call allRows()');
  });

  test('should reject UPDATE assignments that are present but empty', () => {
    expect(() => renderUpdateSql({
      table: 'example_table',
      assignments: {},
      whereClauses: [],
    })).toThrow('set() requires at least one column assignment');
  });
});
