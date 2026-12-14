import type { SqlDialect } from "../src/dialects";

/** For the tests: SQL with what is special in each dialect. */
export const SAMPLES: Record<SqlDialect, string> = {
  postgresql: `select distinct on (u.id) u.id, u.data->>'name' as name, $1::int, e'it\\'s', $fn$ a -- b $fn$
from users u left join orders o using (id) where u.tags @> array['a'] /* outer /* inner */ */ and u.id = any($2) -- why
order by u.id; insert into t (a, b) values (1, 'x;y') on conflict (a) do update set b = excluded.b returning *;`,
  mysql: `select \`a b\`, "it\\"s", @total := 1 # note
from t where a <=> null limit 5, 10; insert into t (a) values (b'01') on duplicate key update a = a + 1;`,
  sqlite: `select [first name], "last", \`x\`, ?1, :id from users where name glob 'a*'; insert or replace into t (a) values (x'00');`,
  mariadb: `select \`a\`, 'it\\'s' from t # note
where a = 1; insert into t (a) values (1) returning a;`,
  transactsql: `select top 5 [first name], N'x', @id from dbo.users with (nolock) where a = 1
GO
merge into t using s on t.id = s.id when matched then update set a = 1;`,
  plsql: `select q'[it's]', nvl(a, :b) from dual where rownum < 5 connect by prior id = parent_id
/
begin x := 1; end;
/`,
  bigquery: `select r'\\d', """a "b" c""", array<int64>[1, 2], @p from \`project.data.table\` # note
where a = 1 qualify row_number() over (partition by a order by b) = 1;`,
  clickhouse: `select toDate(a), {id:UInt8} from t final prewhere a = 1 where b = 'x' limit 1 by a;`,
  db2: `select a, x'00' from t where a = :id fetch first 5 rows only with ur;`,
  db2i: `select a from lib.t /* a /* b */ */ where a = 1 fetch first 5 rows only;`,
  duckdb: `select [1, 2], {'a': 1}, $$x$$ from 'file.parquet' where a = $1; select * exclude (a) from t;`,
  hive: `select \`a\`, "b", \${hiveconf:x} from t lateral view explode(c) d as e where a = 1 distribute by a;`,
  n1ql: `select a.b[0], {"c": 1} from \`travel-sample\` use keys ["x"] unnest c where a = $1;`,
  redshift: `select a from #temp where b = 'x' limit 5; copy t from 's3://bucket' iam_role 'x' csv;`,
  singlestoredb: `select \`a\`, "b" from t where a = 1 # note
limit 5; create table t (a int, shard key (a));`,
  snowflake: `select $1, a:b.c::string, $$x$$ from t // note
where a = 'it\\'s' qualify row_number() over (order by a) = 1;`,
  spark: `select \`a\`, r'\\d', "b" from t lateral view explode(c) d as e where a <=> 1 cluster by a;`,
  sql: `select a, "b c", count(*) from t inner join s on t.id = s.id where a between 1 and 2 group by a having count(*) > 1;`,
  tidb: `select \`a\`, "b" from t where a = 1 # note
limit 5;`,
  trino: `select a, u&'x', cast(b as row(x int)) from t cross join unnest(c) as d (e) where a = ?;`,
};
