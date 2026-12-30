const r = require('express').Router();
const db = require('../db');
const { need, auth, admin, isAdmin, where } = require('../util');

r.use(auth);

r.get('/', async (req, res) => {
  const q = req.query.search ? `%${req.query.search}%` : undefined;
  const userFilter = isAdmin(req) ? req.query.user_id : req.user.id;
  const [clause, params] = where([
    ['p.user_id = ?', userFilter],
    ['p.status = ?', req.query.status],
    ['(u.nama LIKE ? OR p.tujuan LIKE ?)', q],
  ]);
  const extra = q ? [q] : [];
  const [rows] = await db.query(
    `SELECT p.*, u.nama AS nama_anggota
     FROM pinjaman p
     JOIN users u ON u.id = p.user_id${clause}
     ORDER BY p.id DESC`,
    [...params, ...extra]
  );
  res.json(rows);
});

r.get('/:id', async (req, res) => {
  const [[row]] = await db.query(
    `SELECT p.*, u.nama AS nama_anggota
     FROM pinjaman p
     JOIN users u ON u.id = p.user_id
     WHERE p.id = ?`,
    [req.params.id]
  );
  need(row, 'Data pinjaman tidak ditemukan', 404);
  need(isAdmin(req) || row.user_id === req.user.id, 'Akses ditolak', 403);
  res.json(row);
});

r.post('/', async (req, res) => {
  const b = req.body;
  const userId = isAdmin(req) && b.user_id ? b.user_id : req.user.id;
  const jumlah = Number(b.jumlah);
  const tenor = Number(b.tenor_bulan);
  need(Number.isFinite(jumlah) && jumlah > 0, 'Jumlah pinjaman harus lebih dari 0');
  need(Number.isInteger(tenor) && tenor > 0, 'Tenor bulan harus bilangan bulat > 0');
  need(b.tujuan && b.dokumen_path, 'Tujuan dan dokumen_path wajib diisi');

  const [ins] = await db.query(
    `INSERT INTO pinjaman (user_id, jumlah, tenor_bulan, bunga_persen, tujuan, status, dokumen_path, tanggal_pengajuan)
     VALUES (?, ?, ?, ?, ?, 'Menunggu', ?, COALESCE(?, CURDATE()))`,
    [userId, jumlah, tenor, Number(b.bunga_persen ?? 1), b.tujuan, b.dokumen_path, b.tanggal_pengajuan || null]
  );
  res.status(201).json({ id: ins.insertId, message: 'Pengajuan pinjaman berhasil dibuat' });
});

r.put('/:id/setujui', admin, async (req, res) => {
  const result = await db.tx(async (tx) => {
    const [[p]] = await tx.query('SELECT * FROM pinjaman WHERE id = ? FOR UPDATE', [req.params.id]);
    need(p, 'Data pinjaman tidak ditemukan', 404);
    need(p.status === 'Menunggu', 'Pinjaman sudah diproses sebelumnya');

    const bunga = req.body.bunga_persen !== undefined ? Number(req.body.bunga_persen) : Number(p.bunga_persen || 1);
    need(Number.isFinite(bunga) && bunga >= 0, 'Bunga tidak valid');

    await tx.query(
      `UPDATE pinjaman SET status = 'Disetujui', bunga_persen = ?, disetujui_oleh = ?, alasan_penolakan = NULL WHERE id = ?`,
      [bunga, req.user.id, p.id]
    );

    // Rumus bunga flat per bulan: total = pokok + (pokok * bunga% * tenor)
    const pokok = Number(p.jumlah);
    const tenor = Number(p.tenor_bulan);
    const totalBayar = pokok + (pokok * (bunga / 100) * tenor);
    const cicilan = Math.round(totalBayar / tenor);

    for (let ke = 1; ke <= tenor; ke++) {
      await tx.query(
        `INSERT INTO angsuran (pinjaman_id, angsuran_ke, jumlah, jatuh_tempo, status)
         VALUES (?, ?, ?, DATE_ADD(CURDATE(), INTERVAL ? MONTH), 'Belum bayar')`,
        [p.id, ke, cicilan, ke]
      );
    }

    return { cicilan_per_bulan: cicilan, tenor_bulan: tenor, bunga_persen: bunga };
  });

  res.json({ message: 'Pinjaman disetujui dan jadwal angsuran dibuat', ...result });
});

r.put('/:id/tolak', admin, async (req, res) => {
  const alasan = String(req.body.alasan_penolakan || '').trim();
  need(alasan, 'Alasan penolakan wajib diisi');
  const [upd] = await db.query(
    `UPDATE pinjaman SET status = 'Ditolak', alasan_penolakan = ?, disetujui_oleh = ? WHERE id = ? AND status = 'Menunggu'`,
    [alasan, req.user.id, req.params.id]
  );
  need(upd.affectedRows > 0, 'Pinjaman tidak ditemukan atau sudah diproses', 404);
  res.json({ message: 'Pinjaman ditolak' });
});

r.put('/:id', async (req, res) => {
  const [[row]] = await db.query('SELECT * FROM pinjaman WHERE id = ?', [req.params.id]);
  need(row, 'Data pinjaman tidak ditemukan', 404);

  const isOwnerPending = row.user_id === req.user.id && row.status === 'Menunggu';
  need(isAdmin(req) || isOwnerPending, 'Akses ditolak', 403);

  const b = req.body || {};
  const jumlah = b.jumlah !== undefined ? Number(b.jumlah) : null;
  const tenorBulan = b.tenor_bulan !== undefined ? Number(b.tenor_bulan) : null;

  if (jumlah !== null) {
    need(Number.isFinite(jumlah) && jumlah > 0, 'Jumlah pinjaman harus lebih dari 0');
  }
  if (tenorBulan !== null) {
    need(Number.isInteger(tenorBulan) && tenorBulan > 0, 'Tenor harus lebih dari 0');
  }

  const allowAmountEdit = isAdmin(req) || row.status === 'Menunggu';
  const [upd] = await db.query(
    `UPDATE pinjaman
     SET jumlah = COALESCE(?, jumlah),
         tenor_bulan = COALESCE(?, tenor_bulan),
         tujuan = COALESCE(?, tujuan),
         dokumen_path = COALESCE(?, dokumen_path)
     WHERE id = ?`,
    [
      allowAmountEdit ? jumlah : null,
      allowAmountEdit ? tenorBulan : null,
      b.tujuan ? String(b.tujuan).trim() : null,
      b.dokumen_path ? String(b.dokumen_path).trim() : null,
      req.params.id
    ]
  );
  need(upd.affectedRows > 0, 'Data pinjaman tidak ditemukan', 404);
  res.json({ message: 'Data pinjaman diubah' });
});

r.delete('/:id', async (req, res) => {
  const [[row]] = await db.query('SELECT * FROM pinjaman WHERE id = ?', [req.params.id]);
  need(row, 'Data pinjaman tidak ditemukan', 404);

  const isOwnerPending = row.user_id === req.user.id && row.status === 'Menunggu';
  need(isAdmin(req) || isOwnerPending, 'Akses ditolak', 403);

  const [del] = await db.query('DELETE FROM pinjaman WHERE id = ?', [req.params.id]);
  need(del.affectedRows > 0, 'Data pinjaman tidak ditemukan', 404);
  res.json({ message: 'Data pinjaman dihapus' });
});

module.exports = r;
