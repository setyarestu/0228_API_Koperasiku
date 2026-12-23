const jwt = require('jsonwebtoken');
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const need = (ok, message, status = 400) => ok || fail(status, message);
const auth = (req, res, next) => {
  try { req.user = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), process.env.JWT_SECRET); next(); }
  catch { res.status(401).json({ message: 'Token tidak valid' }); }
};
const isAdmin = (req) => req.user.role === 'Pengurus';
const admin = (req, res, next) => isAdmin(req) ? next() : res.status(403).json({ message: 'Akses ditolak' });
const validUser = (b) => {
  need(b.nama && b.email && b.no_telp, 'Nama, email, dan nomor telepon wajib diisi');
  need(/^\S+@\S+\.\S+$/.test(b.email), 'Format email salah');
  need(/^\+?\d{8,15}$/.test(b.no_telp), 'Nomor telepon salah');
};
// Susun WHERE dari filter yang terisi saja (nilai selalu lewat placeholder)
const where = (filters) => {
  const used = filters.filter(([, v]) => v !== undefined && v !== '');
  return [used.length ? ' WHERE ' + used.map(([s]) => s).join(' AND ') : '', used.map(([, v]) => v)];
};
module.exports = { need, auth, admin, isAdmin, validUser, where };
