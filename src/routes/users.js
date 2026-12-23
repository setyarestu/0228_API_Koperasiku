const r = require('express').Router();
const bcrypt = require('bcrypt');
const db = require('../db');
const { need, auth, admin, isAdmin, validUser } = require('../util');
const cols = 'id,nama,email,no_telp,alamat,role,tanggal_bergabung';
const own = (req) => need(isAdmin(req) || req.user.id == req.params.id, 'Akses ditolak', 403);
r.use(auth);
r.get('/', admin, async (req, res) => {
  const q = `%${req.query.search || ''}%`;
  const [rows] = await db.query(`SELECT ${cols} FROM users WHERE nama LIKE ? OR email LIKE ? OR no_telp LIKE ? ORDER BY nama`, [q, q, q]);
  res.json(rows);
});
r.get('/:id', async (req, res) => {
  own(req);
  const [[u]] = await db.query(`SELECT ${cols} FROM users WHERE id=?`, [req.params.id]);
  need(u, 'Data tidak ditemukan', 404); res.json(u);
});
r.post('/', admin, async (req, res) => {
  const b = req.body; validUser(b);
  need(String(b.password || '').length >= 8, 'Password minimal 8 karakter');
  const [x] = await db.query('INSERT INTO users(nama,email,no_telp,alamat,role,tanggal_bergabung,password_hash) VALUES(?,?,?,?,?,COALESCE(?,CURDATE()),?)',
    [b.nama, b.email, b.no_telp, b.alamat || '', b.role || 'Anggota', b.tanggal_bergabung || null, await bcrypt.hash(b.password, 10)]);
  res.status(201).json({ id: x.insertId });
});
r.put('/:id', async (req, res) => {
  own(req); const b = req.body; validUser(b);
  const role = isAdmin(req) ? b.role || null : null; // hanya Pengurus yang boleh ubah role
  await db.query('UPDATE users SET nama=?,email=?,no_telp=?,alamat=?,role=COALESCE(?,role) WHERE id=?', [b.nama, b.email, b.no_telp, b.alamat || '', role, req.params.id]);
  res.json({ message: 'Data diubah' });
});
r.delete('/:id', admin, async (req, res) => {
  const [[p]] = await db.query("SELECT COUNT(*) n FROM pinjaman WHERE user_id=? AND status='Disetujui'", [req.params.id]);
  need(!p.n, 'Anggota masih punya pinjaman aktif');
  await db.query('DELETE FROM users WHERE id=?', [req.params.id]);
  res.json({ message: 'Data dihapus' });
});
module.exports = r;
