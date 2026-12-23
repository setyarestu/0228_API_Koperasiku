const r = require('express').Router();
const db = require('../db');
const { need, auth, admin, isAdmin, where } = require('../util');

r.use(auth);

r.get('/', async (req, res) => {
  const userFilter = isAdmin(req) ? req.query.user_id : req.user.id;
  const [clause, params] = where([
    ['p.user_id = ?', userFilter],
    ['a.pinjaman_id = ?', req.query.pinjaman_id],
    ['a.status = ?', req.query.status],
  ]);
  const [rows] = await db.query(
    `SELECT a.*, p.user_id, u.nama AS nama_anggota, p.tujuan AS tujuan_pinjaman
     FROM angsuran a
     JOIN pinjaman p ON p.id = a.pinjaman_id
     JOIN users u ON u.id = p.user_id${clause}
     ORDER BY a.pinjaman_id DESC, a.angsuran_ke ASC`,
    params
  );
  res.json(rows);
});

r.get('/:id', async (req, res) => {
  const [[row]] = await db.query(
    `SELECT a.*, p.user_id, u.nama AS nama_anggota
     FROM angsuran a
     JOIN pinjaman p ON p.id = a.pinjaman_id
     JOIN users u ON u.id = p.user_id
     WHERE a.id = ?`,
    [req.params.id]
  );
  need(row, 'Data angsuran tidak ditemukan', 404);
  need(isAdmin(req) || row.user_id === req.user.id, 'Akses ditolak', 403);
  res.json(row);
});

r.put('/:id/bayar', admin, async (req, res) => {
  const result = await db.tx(async (tx) => {
    const [[a]] = await tx.query('SELECT * FROM angsuran WHERE id = ? FOR UPDATE', [req.params.id]);
    need(a, 'Data angsuran tidak ditemukan', 404);
    need(a.status !== 'Lunas', 'Angsuran ini sudah lunas');

    await tx.query(
      `UPDATE angsuran SET status = 'Lunas', tanggal_bayar = COALESCE(?, CURDATE()) WHERE id = ?`,
      [req.body.tanggal_bayar || null, a.id]
    );

    const [[sisa]] = await tx.query(
      `SELECT COUNT(*) AS belum_lunas FROM angsuran WHERE pinjaman_id = ? AND status = 'Belum bayar'`,
      [a.pinjaman_id]
    );
    if (Number(sisa.belum_lunas) === 0) {
      await tx.query(`UPDATE pinjaman SET status = 'Lunas' WHERE id = ?`, [a.pinjaman_id]);
    }
    return { pinjaman_lunas: Number(sisa.belum_lunas) === 0 };
  });

  res.json({ message: 'Angsuran berhasil dibayar', ...result });
});

r.delete('/:id', admin, async (req, res) => {
  const [del] = await db.query('DELETE FROM angsuran WHERE id = ?', [req.params.id]);
  need(del.affectedRows > 0, 'Data angsuran tidak ditemukan', 404);
  res.json({ message: 'Data angsuran dihapus' });
});

module.exports = r;
