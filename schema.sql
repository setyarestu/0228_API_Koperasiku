CREATE DATABASE IF NOT EXISTS koperasiku; USE koperasiku;
CREATE TABLE users(id INT AUTO_INCREMENT PRIMARY KEY, nama VARCHAR(100) NOT NULL, email VARCHAR(100) NOT NULL UNIQUE,
 password_hash VARCHAR(100) NOT NULL, no_telp VARCHAR(20) NOT NULL, alamat VARCHAR(255) DEFAULT '',
 role ENUM('Pengurus','Anggota') NOT NULL DEFAULT 'Anggota', tanggal_bergabung DATE NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE jenis_simpanan(id INT AUTO_INCREMENT PRIMARY KEY, nama VARCHAR(100) NOT NULL UNIQUE, deskripsi VARCHAR(255) DEFAULT '',
 minimal_setoran BIGINT NOT NULL DEFAULT 0, wajib BOOLEAN NOT NULL DEFAULT 0);
CREATE TABLE simpanan(id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, jenis_id INT NOT NULL, tipe ENUM('setor','tarik') NOT NULL,
 jumlah BIGINT NOT NULL, tanggal DATE NOT NULL, keterangan VARCHAR(255) DEFAULT '',
 FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(jenis_id) REFERENCES jenis_simpanan(id));
CREATE TABLE pinjaman(id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, jumlah BIGINT NOT NULL, tenor_bulan INT NOT NULL,
 bunga_persen DECIMAL(5,2) NOT NULL DEFAULT 1, tujuan VARCHAR(255) NOT NULL, status ENUM('Menunggu','Disetujui','Ditolak','Lunas') DEFAULT 'Menunggu',
 alasan_penolakan VARCHAR(255), dokumen_path VARCHAR(500) NOT NULL, tanggal_pengajuan DATE NOT NULL, disetujui_oleh INT,
 FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(disetujui_oleh) REFERENCES users(id));
CREATE TABLE angsuran(id INT AUTO_INCREMENT PRIMARY KEY, pinjaman_id INT NOT NULL, angsuran_ke INT NOT NULL, jumlah BIGINT NOT NULL,
 jatuh_tempo DATE NOT NULL, tanggal_bayar DATE, status ENUM('Belum bayar','Lunas') DEFAULT 'Belum bayar',
 UNIQUE(pinjaman_id,angsuran_ke), FOREIGN KEY(pinjaman_id) REFERENCES pinjaman(id) ON DELETE CASCADE);
CREATE TABLE refresh_tokens(id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, token_hash CHAR(64) NOT NULL,
 expires_at DATETIME NOT NULL, revoked BOOLEAN DEFAULT 0, FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE);
