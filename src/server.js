const express = require('express');
const fs = require('fs');
const app = express();
app.use(express.json());
app.use((req, res, next) => { req.body ||= {}; next(); });
// Setiap file di routes/ otomatis menjadi endpoint sesuai namanya
const dir = __dirname + '/routes';
if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) app.use('/' + f.replace('.js', ''), require(dir + '/' + f));
app.use((err, req, res, next) => {
  if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ message: 'Data sudah ada' });
  if (err.code === 'ER_ROW_IS_REFERENCED_2') return res.status(400).json({ message: 'Data masih dipakai, tidak bisa dihapus' });
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ message: err.status ? err.message : 'Kesalahan server' });
});
app.listen(process.env.PORT || 3000, () => console.log('API jalan'));
