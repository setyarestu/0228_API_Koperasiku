const r = require('express').Router();
const bcrypt = require('bcrypt'), jwt = require('jsonwebtoken'), crypto = require('crypto');
const db = require('../db');
const { need, validUser } = require('../util');
const hash = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const access = (u) => jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '15m' });

r.post('/register', async (req, res) => {
  const b = req.body; validUser(b);
  need(String(b.password || '').length >= 8, 'Password minimal 8 karakter');
  await db.query('INSERT INTO users(nama,email,no_telp,password_hash,tanggal_bergabung) VALUES(?,?,?,?,CURDATE())',
    [b.nama, b.email, b.no_telp, await bcrypt.hash(b.password, 10)]);
  res.status(201).json({ message: 'Registrasi berhasil' });
});
r.post('/login', async (req, res) => {
  const [[u]] = await db.query('SELECT * FROM users WHERE email=?', [req.body.email || '']);
  need(u && await bcrypt.compare(String(req.body.password || ''), u.password_hash), 'Email atau password salah', 401);
  const refresh = crypto.randomBytes(32).toString('hex');
  await db.query('INSERT INTO refresh_tokens(user_id,token_hash,expires_at) VALUES(?,?,NOW() + INTERVAL 7 DAY)', [u.id, hash(refresh)]);
  res.json({ access_token: access(u), refresh_token: refresh, user: { id: u.id, nama: u.nama, role: u.role } });
});
r.post('/refresh', async (req, res) => {
  const [[u]] = await db.query('SELECT u.id,u.role FROM refresh_tokens t JOIN users u ON u.id=t.user_id WHERE t.token_hash=? AND t.revoked=0 AND t.expires_at>NOW()', [hash(req.body.refresh_token)]);
  need(u, 'Sesi berakhir, silakan login lagi', 401);
  res.json({ access_token: access(u) });
});
r.post('/logout', async (req, res) => {
  await db.query('UPDATE refresh_tokens SET revoked=1 WHERE token_hash=?', [hash(req.body.refresh_token)]);
  res.json({ message: 'Logout berhasil' });
});
module.exports = r;
