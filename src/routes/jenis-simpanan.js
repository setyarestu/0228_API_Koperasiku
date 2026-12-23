const r = require('express').Router();
const db = require('../db');
const { need, auth, admin } = require('../util');
const data = (b) => { need(b.nama && Number(b.minimal_setoran ?? 0) >= 0, 'Nama wajib, minimal setoran tidak boleh negatif');
  return [b.nama, b.deskripsi || '', Number(b.minimal_setoran || 0), b.wajib ? 1 : 0]; };
r.use(auth);
r.get('/', async (req, res) => res.json((await db.query('SELECT * FROM jenis_simpanan WHERE nama LIKE ?', [`%${req.query.search || ''}%`]))[0]));
r.get('/:id', async (req, res) => {
  const [[j]] = await db.query('SELECT * FROM jenis_simpanan WHERE id=?', [req.params.id]);
  need(j, 'Data tidak ditemukan', 404); res.json(j);
});
r.post('/', admin, async (req, res) => {
  const [x] = await db.query('INSERT INTO jenis_simpanan(nama,deskripsi,minimal_setoran,wajib) VALUES(?,?,?,?)', data(req.body));
  res.status(201).json({ id: x.insertId });
});
r.put('/:id', admin, async (req, res) => {
  await db.query('UPDATE jenis_simpanan SET nama=?,deskripsi=?,minimal_setoran=?,wajib=? WHERE id=?', [...data(req.body), req.params.id]);
  res.json({ message: 'Data diubah' });
});
r.delete('/:id', admin, async (req, res) => {
  await db.query('DELETE FROM jenis_simpanan WHERE id=?', [req.params.id]); res.json({ message: 'Data dihapus' });
});
module.exports = r;
