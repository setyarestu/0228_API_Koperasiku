const bcrypt = require('bcrypt');
const db = require('./db');
(async () => {
  await db.query("INSERT INTO users(nama,email,password_hash,no_telp,role,tanggal_bergabung) VALUES('Admin','admin@koperasiku.id',?,'081234567890','Pengurus',CURDATE())",
    [await bcrypt.hash('admin12345', 10)]);
  console.log('Pengurus dibuat: admin@koperasiku.id / admin12345'); await db.end();
})();
