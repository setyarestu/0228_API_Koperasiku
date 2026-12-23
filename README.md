# 0228_API_KoperasiKu

REST API untuk KoperasiKu, aplikasi manajemen simpan pinjam koperasi berbasis Android.

**Nama:** Restu Setya Nugroho
**NIM:** 20240140228
**Mata kuliah:** Pengembangan Aplikasi Mobile

## Teknologi
Node.js, Express, MySQL, JWT + refresh token, bcrypt

## Cara menjalankan
1. `npm install`
2. Salin `.env.example` menjadi `.env`, lalu isi
3. Jalankan `schema.sql` di MySQL
4. `npm run seed`
5. `npm start`

## Status fitur
| Fitur | Status |
|---|---|
| Autentikasi (register, login, refresh, logout) | Selesai |
| Otorisasi role | Selesai |
| CRUDS anggota | Selesai |
| CRUDS jenis simpanan | Selesai |
| CRUDS simpanan dan rekap | Selesai |
| CRUDS pinjaman | Selesai |
| CRUDS angsuran | Selesai |
<img width="1917" height="1115" alt="image" src="https://github.com/user-attachments/assets/52b98fbc-996c-47fa-b505-8c6281cf29af" />
<img width="1912" height="1198" alt="Screenshot 2026-12-24 011550" src="https://github.com/user-attachments/assets/5d8313a8-6206-4cb1-b74c-a1ae7173fbaa" />
<img width="1917" height="1195" alt="Screenshot 2026-12-24 011625" src="https://github.com/user-attachments/assets/f4326b65-be5d-430c-8f98-b9a1d1705061" />
<img width="1917" height="1198" alt="Screenshot 2026-12-24 011710" src="https://github.com/user-attachments/assets/09e3c8df-5ce7-4a8d-947d-8a027a3db244" />
<img width="1917" height="1198" alt="Screenshot 2026-12-24 011741" src="https://github.com/user-attachments/assets/36612b01-0b9c-4084-aae4-4af0228828bf" />
<img width="1917" height="1198" alt="Screenshot 2026-12-24 011805" src="https://github.com/user-attachments/assets/dc67a9a8-dd9c-4079-abe8-92729f6e06ee" />




## Progress mingguan
### 24 November 2026
- Menyusun SRS KoperasiKu versi 0.1

### 22 Desember 2026
- Setup repository: `.gitignore`, project Express, contoh konfigurasi env

### 23 Desember 2026
- Skema database (`schema.sql`) dan koneksi MySQL (`src/db.js`)
- Server & error handler (`src/server.js`) serta middleware JWT, role, dan validasi (`src/util.js`)
- Autentikasi (`src/routes/auth.js`): register, login, refresh, logout dan tes di Postman
- Seed akun Pengurus (`src/seed.js`) dan CRUDS anggota (`src/routes/users.js`)

### 24 Desember 2026
- Implementasi dan pengujian CRUDS jenis simpanan (`src/routes/jenis-simpanan.js`) di Postman
