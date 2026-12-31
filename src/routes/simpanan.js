const r = require('express').Router();
const db = require('../db');
const { need, auth, admin, isAdmin, where } = require('../util');

r.use(auth);

r.get('/rekap', async (req, res) => {
  const userId = isAdmin(req) && req.query.user_id ? req.query.user_id : req.user.id;
  const [rows] = await db.query(
    `SELECT j.id AS jenis_id, j.nama AS jenis_nama,
            COALESCE(SUM(CASE WHEN s.tipe = 'setor' THEN s.jumlah ELSE 0 END), 0) AS total_setor,
            COALESCE(SUM(CASE WHEN s.tipe = 'tarik' THEN s.jumlah ELSE 0 END), 0) AS total_tarik,
            COALESCE(SUM(CASE WHEN s.tipe = 'setor' THEN s.jumlah ELSE -s.jumlah END), 0) AS saldo
     FROM jenis_simpanan j
     LEFT JOIN simpanan s ON s.jenis_id = j.id AND s.user_id = ?
     GROUP BY j.id, j.nama
     ORDER BY j.id`,
    [userId]
  );
  const totalSaldo = rows.reduce((sum, x) => sum + Number(x.saldo || 0), 0);
  res.json({ user_id: Number(userId), total_saldo: totalSaldo, per_jenis: rows });
});

r.get('/', async (req, res) => {
  const q = req.query.search ? `%${req.query.search}%` : undefined;
  const userFilter = isAdmin(req) ? req.query.user_id : req.user.id;
  const [clause, params] = where([
    ['s.user_id = ?', userFilter],
    ['s.jenis_id = ?', req.query.jenis_id],
    ['s.tipe = ?', req.query.tipe],
    ['(u.nama LIKE ? OR j.nama LIKE ? OR s.keterangan LIKE ?)', q],
  ]);
  const extra = q ? [q, q] : [];
  const [rows] = await db.query(
    `SELECT s.*, u.nama AS nama_anggota, j.nama AS nama_jenis
     FROM simpanan s
     JOIN users u ON u.id = s.user_id
     JOIN jenis_simpanan j ON j.id = s.jenis_id${clause}
     ORDER BY s.tanggal DESC, s.id DESC`,
    [...params, ...extra]
  );
  res.json(rows);
});

r.get('/:id', async (req, res) => {
  const [[row]] = await db.query(
    `SELECT s.*, u.nama AS nama_anggota, j.nama AS nama_jenis
     FROM simpanan s
     JOIN users u ON u.id = s.user_id
     JOIN jenis_simpanan j ON j.id = s.jenis_id
     WHERE s.id = ?`,
    [req.params.id]
  );
  need(row, 'Data tidak ditemukan', 404);
  need(isAdmin(req) || row.user_id === req.user.id, 'Akses ditolak', 403);
  res.json(row);
});

r.post('/', async (req, res) => {
  const b = req.body || {};
  const targetUserId = isAdmin(req) ? (b.user_id || req.user.id) : req.user.id;
  const jenisId = b.jenis_id ?? b.jenis_simpanan_id;
  const jumlah = Number(b.jumlah ?? b.nominal);

  if (!isAdmin(req)) {
    if (b.user_id && Number(b.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Akses ditolak' });
    }
  }

  need(targetUserId && jenisId && ['setor', 'tarik'].includes(b.tipe), 'user_id, jenis_id, dan tipe (setor/tarik) wajib diisi');
  need(Number.isFinite(jumlah) && jumlah > 0, 'Jumlah harus lebih dari 0');

  const [[jenis]] = await db.query('SELECT * FROM jenis_simpanan WHERE id = ?', [jenisId]);
  need(jenis, 'Jenis simpanan tidak ditemukan', 404);
  if (b.tipe === 'setor') {
    need(jumlah >= Number(jenis.minimal_setoran || 0), `Minimal setoran ${jenis.minimal_setoran}`);
  }

  const saldo = await db.tx(async (tx) => {
    const [[sumRow]] = await tx.query(
      `SELECT COALESCE(SUM(CASE WHEN tipe = 'setor' THEN jumlah ELSE -jumlah END), 0) AS saldo
       FROM simpanan WHERE user_id = ? AND jenis_id = ? FOR UPDATE`,
      [targetUserId, jenisId]
    );
    const currentSaldo = Number(sumRow.saldo || 0);
    if (b.tipe === 'tarik') {
      need(currentSaldo >= jumlah, 'Saldo tidak mencukupi');
    }
    const [ins] = await tx.query(
      `INSERT INTO simpanan (user_id, jenis_id, tipe, jumlah, tanggal, keterangan)
       VALUES (?, ?, ?, ?, COALESCE(?, CURDATE()), ?)`,
      [targetUserId, jenisId, b.tipe, jumlah, b.tanggal || null, b.keterangan || '']
    );
    return {
      id: ins.insertId,
      saldo_sesudah: b.tipe === 'setor' ? currentSaldo + jumlah : currentSaldo - jumlah,
    };
  });

  res.status(201).json({ ...saldo, message: 'Transaksi simpanan tersimpan' });
});

r.put('/:id', admin, async (req, res) => {
  const b = req.body;
  const jumlah = Number(b.jumlah);
  need(['setor', 'tarik'].includes(b.tipe) && Number.isFinite(jumlah) && jumlah > 0, 'Input tidak valid');
  const [upd] = await db.query(
    `UPDATE simpanan SET tipe = ?, jumlah = ?, tanggal = COALESCE(?, tanggal), keterangan = ? WHERE id = ?`,
    [b.tipe, jumlah, b.tanggal || null, b.keterangan || '', req.params.id]
  );
  need(upd.affectedRows > 0, 'Data tidak ditemukan', 404);
  res.json({ message: 'Data diubah' });
});

r.delete('/:id', async (req, res) => {
  const [[row]] = await db.query('SELECT id, user_id FROM simpanan WHERE id = ?', [req.params.id]);
  need(row, 'Data tidak ditemukan', 404);
  need(isAdmin(req) || Number(row.user_id) === Number(req.user.id), 'Akses ditolak', 403);

  const [del] = await db.query('DELETE FROM simpanan WHERE id = ?', [req.params.id]);
  need(del.affectedRows > 0, 'Data tidak ditemukan', 404);
  res.json({ message: 'Data dihapus' });
});

module.exports = r;
