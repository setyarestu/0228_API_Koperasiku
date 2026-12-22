const mysql = require('mysql2/promise');
const e = process.env;
const pool = mysql.createPool({ host: e.DB_HOST, user: e.DB_USER, password: e.DB_PASSWORD, database: e.DB_NAME, dateStrings: true, decimalNumbers: true });
// Transaksi: semua query berhasil, atau semuanya dibatalkan
pool.tx = async (fn) => {
  const c = await pool.getConnection();
  try { await c.beginTransaction(); const r = await fn(c); await c.commit(); return r; }
  catch (err) { await c.rollback(); throw err; }
  finally { c.release(); }
};
module.exports = pool;
