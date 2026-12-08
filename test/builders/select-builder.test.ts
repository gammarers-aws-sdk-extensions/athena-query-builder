import {
  AthenaQueryBuilder,
  AthenaQueryBuilderValidateError,
} from '../../src';

describe('AthenaQueryBuilder', () => {
  test('should generate minimal SELECT FROM', () => {
    const sql = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table')
      .toSql();

    expect(sql).toBe(`SELECT example_id
FROM example_table`);
  });

  test('should select with alias object', () => {
    const sql = new AthenaQueryBuilder()
      .select([{ column: 'example_value', as: 'v' }])
      .from('example_table')
      .toSql();

    expect(sql).toBe(`SELECT example_value AS v
FROM example_table`);
  });

  test('should select object column without alias as bare identifier', () => {
    const sql = new AthenaQueryBuilder()
      .select([{ column: 'example_value' }])
      .from('example_table')
      .toSql();

    expect(sql).toBe(`SELECT example_value
FROM example_table`);
  });

  test('should escape string literals in whereEq', () => {
    const sql = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table')
      .whereEq('example_name', "O'Brien")
      .toSql();

    expect(sql).toBe(`SELECT example_id
FROM example_table
WHERE example_name = 'O''Brien'`);
  });

  test('should compare columns with ARRAY, MAP, and ROW literals', () => {
    const sql = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table')
      .whereEq('example_tags', { kind: 'array', values: ['a', 'b'] })
      .whereEq('example_props', { kind: 'map', entries: [{ key: 'k', value: 1 }] })
      .whereEq('example_person', { kind: 'row', values: ['ann', 3] })
      .toSql();

    expect(sql).toBe(`SELECT example_id
FROM example_table
WHERE example_tags = ARRAY['a', 'b'] AND example_props = MAP(ARRAY['k'], ARRAY[1]) AND example_person = ROW('ann', 3)`);
  });

  test('should support number and null in whereEq', () => {
    const sql = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table')
      .whereEq('example_count', 3)
      .whereEq('deleted_at', null)
      .toSql();

    expect(sql).toBe(`SELECT example_id
FROM example_table
WHERE example_count = 3 AND deleted_at IS NULL`);
  });

  test('should generate whereIn with values', () => {
    const sql = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table')
      .whereIn('example_key', ['ex-1', 'ex-2'])
      .toSql();

    expect(sql).toBe(`SELECT example_id
FROM example_table
WHERE example_key IN ('ex-1', 'ex-2')`);
  });

  test('should render comparison, range, like, and negated predicates', () => {
    const sql = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table')
      .whereNe('example_status', 'draft')
      .whereNe('deleted_at', null)
      .whereLt('example_count', 10)
      .whereGt('example_count', 0)
      .whereLte('example_score', 100)
      .whereGte('example_score', 1)
      .whereBetween('example_count', 1, 9)
      .whereLike('example_name', "O'Brien%")
      .whereNotIn('example_key', ['ex-1', null])
      .toSql();

    expect(sql).toBe(`SELECT example_id
FROM example_table
WHERE example_status <> 'draft' AND deleted_at IS NOT NULL AND example_count < 10 \
AND example_count > 0 AND example_score <= 100 AND example_score >= 1 \
AND example_count BETWEEN 1 AND 9 AND example_name LIKE 'O''Brien%' \
AND example_key NOT IN ('ex-1', NULL)`);
  });

  test('should yield 1=1 for empty whereNotIn array', () => {
    const sql = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table')
      .whereNotIn('example_key', [])
      .toSql();

    expect(sql).toBe(`SELECT example_id
FROM example_table
WHERE 1=1`);
  });

  test.each(['whereLt', 'whereGt', 'whereLte', 'whereGte'] as const)(
    'should reject null in %s',
    (method) => {
      const builder = new AthenaQueryBuilder()
        .select(['example_id'])
        .from('example_table');
      expect(() => builder[method]('example_count', null)).toThrow(
        AthenaQueryBuilderValidateError,
      );
      expect(() => builder[method]('example_count', null)).toThrow(
        `${method}() does not accept null`,
      );
    },
  );

  test('should reject null bounds in whereBetween', () => {
    const builder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');
    expect(() => builder.whereBetween('example_count', null, 1)).toThrow(
      'whereBetween() does not accept null',
    );
    expect(() => builder.whereBetween('example_count', 1, null)).toThrow(
      'whereBetween() does not accept null',
    );
  });

  test('should reject a non-string whereLike pattern', () => {
    const builder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');
    expect(() => {
      // @ts-expect-error -- exercise the runtime guard for a non-string pattern
      builder.whereLike('example_name', null);
    }).toThrow(AthenaQueryBuilderValidateError);
  });

  test('should yield 1=0 for empty whereIn array', () => {
    const sql = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table')
      .whereIn('example_key', [])
      .toSql();

    expect(sql).toBe(`SELECT example_id
FROM example_table
WHERE 1=0`);
  });

  test('should orderBy a single column', () => {
    const sql = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table')
      .orderBy('example_id', 'asc')
      .toSql();

    expect(sql).toBe(`SELECT example_id
FROM example_table
ORDER BY example_id ASC`);
  });

  test('should orderBy via array overload', () => {
    const sql = new AthenaQueryBuilder()
      .select(['example_a', 'example_b'])
      .from('example_table')
      .orderBy([
        { column: 'example_a', direction: 'desc' },
        { column: 'example_b', direction: 'asc' },
      ])
      .toSql();

    expect(sql).toBe(`SELECT example_a, example_b
FROM example_table
ORDER BY example_a DESC, example_b ASC`);
  });

  test('should apply limit', () => {
    const sql = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table')
      .limit(10)
      .toSql();

    expect(sql).toBe(`SELECT example_id
FROM example_table
LIMIT 10`);
  });

  test('should build full chain with select, from, whereIn, orderBy, and limit', () => {
    const sql = new AthenaQueryBuilder()
      .select(['example_id', 'example_value'])
      .from('example_table')
      .whereIn('example_key', ['ex-1', 'ex-2'])
      .orderBy('example_id', 'asc')
      .limit(1000)
      .toSql();

    expect(sql).toBe(`SELECT example_id, example_value
FROM example_table
WHERE example_key IN ('ex-1', 'ex-2')
ORDER BY example_id ASC
LIMIT 1000`);
  });

  test('should keep branches immutable without affecting each other', () => {
    const base = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');

    const withKey = base.whereIn('example_key', ['ex-a']);
    const withLimit = base.limit(5);

    expect(withKey.toSql()).toBe(`SELECT example_id
FROM example_table
WHERE example_key IN ('ex-a')`);
    expect(withLimit.toSql()).toBe(`SELECT example_id
FROM example_table
LIMIT 5`);
    expect(base.toSql()).toBe(`SELECT example_id
FROM example_table`);
  });

  test('should reject allRows on SELECT', () => {
    expect(() => new AthenaQueryBuilder().select(['example_id']).allRows()).toThrow(
      'not available for select',
    );
  });

  test('should return the same SQL from build() and toSql()', () => {
    const builder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');
    expect(builder.build()).toBe(builder.toSql());
  });

  test('should throw when select or from is missing', () => {
    expect(() => new AthenaQueryBuilder().from('example_table').toSql()).toThrow(
      'select()',
    );
    expect(() => new AthenaQueryBuilder().select(['example_id']).toSql()).toThrow(
      'from()',
    );
  });

  test('should throw when no statement kind is configured', () => {
    expect(() => new AthenaQueryBuilder().toSql()).toThrow(
      'select(), into(), update(), or delete() is required before toSql()',
    );
  });

  test('should reject an unknown orderBy direction', () => {
    const builder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');
    expect(() => {
      // @ts-expect-error -- exercise the runtime guard for a bad direction
      builder.orderBy('example_id', 'sideways');
    }).toThrow(AthenaQueryBuilderValidateError);
  });

  test('should throw when orderBy is given a column without direction', () => {
    const builder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');
    expect(() => {
      // @ts-expect-error -- exercise runtime guard for missing direction
      builder.orderBy('example_id');
    }).toThrow('orderBy requires a direction');
  });

  test('should throw when limit is not a non-negative integer', () => {
    const builder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');
    expect(() => builder.limit(-1)).toThrow(
      'limit must be a non-negative integer',
    );
    expect(() => builder.limit(1.5)).toThrow(
      'limit must be a non-negative integer',
    );
  });

  test('should reject invalid identifiers', () => {
    expect(() =>
      new AthenaQueryBuilder()
        .from('bad-column')
        .select(['example_id'])
        .toSql(),
    ).toThrow('Invalid SQL identifier');
  });

  test('should reject mixing SELECT with INSERT methods', () => {
    const selectBuilder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');

    expect(() => selectBuilder.into('example_table')).toThrow(
      'not available for select',
    );
    expect(() => selectBuilder.values({ example_id: 'ex-1' })).toThrow(
      'not available for select',
    );
  });

  test('should reject mixing SELECT with UPDATE methods', () => {
    const selectBuilder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');

    expect(() => selectBuilder.update('example_table')).toThrow(
      'not available for select',
    );
    expect(() => selectBuilder.set({ example_value: 'hello' })).toThrow(
      'not available for select',
    );
  });

  test('should OR parenthesized status and period groups', () => {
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

    expect(sql).toBe(`SELECT example_id
FROM example_table
WHERE (example_status = 'open' AND example_created_at >= '2024-01-01' AND example_created_at < '2024-02-01') \
OR (example_status = 'closed' AND example_closed_at BETWEEN '2024-01-01' AND '2024-02-01')`);
  });

  test('should nest an OR group inside an AND group', () => {
    const sql = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table')
      .whereEq('example_tenant_id', 't1')
      .whereGroup((query) =>
        query
          .whereEq('example_status', 'open')
          .whereGte('example_updated_at', '2024-01-01')
          .orWhereGroup((inner) =>
            inner
              .whereEq('example_status', 'closed')
              .whereBetween('example_closed_at', '2024-01-01', '2024-02-01'),
          ),
      )
      .toSql();

    expect(sql).toBe(`SELECT example_id
FROM example_table
WHERE example_tenant_id = 't1' AND (example_status = 'open' AND example_updated_at >= '2024-01-01' \
OR (example_status = 'closed' AND example_closed_at BETWEEN '2024-01-01' AND '2024-02-01'))`);
  });

  test('should leave top-level AND and OR in SQL precedence order', () => {
    const sql = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table')
      .whereEq('example_tenant_id', 't1')
      .orWhereGroup((query) => query.whereEq('example_status', 'open'))
      .whereEq('example_active', true)
      .toSql();

    expect(sql).toBe(`SELECT example_id
FROM example_table
WHERE example_tenant_id = 't1' OR (example_status = 'open') AND example_active = TRUE`);
  });

  test('should omit a leading OR when orWhereGroup is the first WHERE entry', () => {
    const sql = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table')
      .orWhereGroup((query) => query.whereEq('example_status', 'open'))
      .toSql();

    expect(sql).toBe(`SELECT example_id
FROM example_table
WHERE (example_status = 'open')`);
  });

  test('should keep the base builder free of group clauses', () => {
    const base = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');
    const grouped = base.whereGroup((query) => query.whereEq('example_status', 'open'));

    expect(base.toSql()).toBe(`SELECT example_id
FROM example_table`);
    expect(grouped.toSql()).toBe(`SELECT example_id
FROM example_table
WHERE (example_status = 'open')`);
  });

  test('should reject an empty WHERE group', () => {
    const builder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');

    expect(() => builder.whereGroup((query) => query)).toThrow(
      'whereGroup() requires at least one condition',
    );
    expect(() => builder.orWhereGroup((query) => query)).toThrow(
      'orWhereGroup() requires at least one condition',
    );
  });

  test('should reject a WHERE group that ignores the chained builder', () => {
    const builder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');

    expect(() =>
      builder.whereGroup((query) => {
        query.whereEq('example_status', 'open');
        return query;
      }),
    ).toThrow('whereGroup() requires at least one condition');
  });

  test('should reject a WHERE group callback that does not return the builder', () => {
    const builder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');

    expect(() => {
      // @ts-expect-error -- exercise the runtime guard when the callback returns nothing
      builder.whereGroup(() => undefined);
    }).toThrow('whereGroup() callback must return an AthenaQueryBuilder');
  });

  test('should reject a WHERE group callback that calls from', () => {
    const builder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');

    expect(() => builder.whereGroup((query) => query.from('example_table'))).toThrow(
      'whereGroup() callback must only call WHERE methods',
    );
  });

  test('should reject a WHERE group callback that starts an INSERT', () => {
    const builder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');

    expect(() => builder.orWhereGroup((query) => query.into('example_table'))).toThrow(
      'orWhereGroup() callback must only call WHERE methods',
    );
  });

  test('should reject a WHERE group callback that calls select, orderBy, or limit', () => {
    const builder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');

    expect(() => builder.whereGroup((query) => query.select(['example_id']))).toThrow(
      'whereGroup() callback must only call WHERE methods',
    );
    expect(() => builder.whereGroup((query) => query.orderBy('example_id', 'asc'))).toThrow(
      'whereGroup() callback must only call WHERE methods',
    );
    expect(() => builder.whereGroup((query) => query.limit(1))).toThrow(
      'whereGroup() callback must only call WHERE methods',
    );
  });

  test('should reject a WHERE group callback that starts UPDATE or DELETE', () => {
    const builder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');

    expect(() => builder.whereGroup((query) => query.update('example_table'))).toThrow(
      'whereGroup() callback must only call WHERE methods',
    );
    expect(() => builder.whereGroup((query) => query.delete('example_table'))).toThrow(
      'whereGroup() callback must only call WHERE methods',
    );
  });

  test('should reject mixing SELECT with DELETE methods', () => {
    const selectBuilder = new AthenaQueryBuilder()
      .select(['example_id'])
      .from('example_table');

    expect(() => selectBuilder.delete('example_table')).toThrow(
      'not available for select',
    );
  });
});
