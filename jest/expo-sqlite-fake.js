/**
 * A stand-in for expo-sqlite's database object under Jest, backed by Node's
 * built-in SQLite (in memory). It implements the async methods the app uses,
 * so the whole app (providers, migrations, screens) runs on real SQL in tests.
 */
function createExpoSqliteFake() {
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  const plain = (row) => (row ? { ...row } : null);
  const args = (params) => (params === undefined ? [] : Array.isArray(params) ? params : [params]);
  return {
    execAsync: async (sql) => {
      raw.exec(sql);
    },
    runAsync: async (sql, params) => {
      const r = raw.prepare(sql).run(...args(params));
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    getAllAsync: async (sql, params) =>
      raw
        .prepare(sql)
        .all(...args(params))
        .map(plain),
    getFirstAsync: async (sql, params) => plain(raw.prepare(sql).get(...args(params))),
    withTransactionAsync: async (work) => {
      raw.exec('BEGIN');
      try {
        await work();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

module.exports = { createExpoSqliteFake };
