const sql = require("mssql");
const env = require("../config/env");

let pool;

async function getPool() {
  if (pool) return pool;

  pool = await sql.connect({
    server: env.db.server,
    database: env.db.name,
    user: env.db.user,
    password: env.db.password,
    options: {
      encrypt: env.db.encrypt,
      trustServerCertificate: env.db.trustServerCertificate,
    },
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000,
    },
  });

  return pool;
}

module.exports = {
  sql,
  getPool,
};
