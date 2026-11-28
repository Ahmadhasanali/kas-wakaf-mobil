# Desain: Website Laporan Wakaf Mobil Serbaguna PCM Gesi

## Ringkasan

Website satu halaman, statis, mobile-first, untuk menampilkan laporan wakaf mobil serbaguna PCM Gesi. Website menampilkan total dana terkumpul, progres target, leaderboard pewakaf, riwayat transaksi masuk/keluar, dan informasi transfer bank + QRIS. Data transaksi diambil dari Google Spreadsheet publik; tidak ada admin panel. Aplikasi dibungkus Docker untuk deployment sederhana.

## Tujuan & Ruang Lingkup

### Tujuan
- Memberikan transparansi dana wakaf yang mudah dibaca, terutama untuk audiens orang tua/pengguna HP.
- Menampilkan dana yang benar-benar sudah masuk (status `Lunas`).
- Memudahkan pembaruan data cukup lewat Google Spreadsheet, tanpa mengubah kode.

### Fitur dalam ruang lingkup
- Total dana terkumpul (Pemasukan Lunas - Pengeluaran Lunas).
- Progres target Rp 250.000.000.
- Leaderboard pewakaf berdasarkan total nominal pemasukan `Lunas` per nama.
- Riwayat transaksi `Lunas` (masuk dan keluar).
- Informasi transfer 3 rekening bank.
- QRIS dari file lokal project (`Qris-KL GESI.jpeg`, akan dinormalisasi ke `assets/qris-kl-gesi.jpeg`).
- Deployment via Docker/Nginx.

### Di luar ruang lingkup
- Admin panel / autentikasi / CRUD data dari website.
- Backend/database aplikasi.
- Perhitungan data `Belum Lunas` ke total/progres/leaderboard (tetap bisa ditampilkan masa depan, bukan sekarang).
- Edit spreadsheet dari aplikasi.

## Arsitektur

### Pendekatan terpilih: Situs statis + fetch CSV di browser
Website berupa file statis (`index.html`, `styles.css`, `app.js`, `config.js`) yang disajikan oleh Nginx di dalam container Docker. Saat halaman dibuka, browser mengambil data CSV dari Google Spreadsheet publik, mem-parsing, memfilter data `Lunas`, lalu merender UI.

**Alasan:** paling sederhana, sesuai audiens, tanpa backend/admin panel, dan data Sheet update akan terbaca saat halaman dibuka/di-refresh tanpa rebuild container.

### Alternatif yang dipertimbangkan
1. **Build-time data fetch** — lebih stabil tapi data tidak otomatis update saat Sheet berubah; tidak dipilih.
2. **Aplikasi kecil + backend/API** — fleksibel tapi overkill untuk kebutuhan saat ini; tidak dipilih.

### Struktur file yang direncanakan

```text
kas-wakaf-mobil/
  assets/
    qris-kl-gesi.jpeg         # dipindah dari "Qris-KL GESI.jpeg"
  docs/
    superpowers/
      specs/
        2026-11-28-laporan-wakaf-pcm-gesi-design.md
  index.html
  styles.css
  app.js
  config.js
  Dockerfile
  docker-compose.yml
  .dockerignore
  README.md
```

## Sumber Data & Konfigurasi

### Google Spreadsheet
- Sheet ID: `1sGMoepOFVt7FFW2C3ZF4OiSQi6ny3C-yk3Dve5Q_69Y`.
- URL fetch default: `https://docs.google.com/spreadsheets/d/1sGMoepOFVt7FFW2C3ZF4OiSQi6ny3C-yk3Dve5Q_69Y/export?format=csv&gid=0`.
- Prasyarat: spreadsheet harus publik/publish-to-web agar browser bisa mengambil CSV.

### Kolom yang digunakan
| Kolom | Dipakai | Keterangan |
|---|---:|---|
| Tanggal | Ya | Ditampilkan di riwayat, diformat Indonesia |
| Kategori | Ya | `Pemasukan` / `Pengeluaran` |
| Nama / Deskripsi | Ya | Nama pewakaf/deskripsi transaksi |
| Jumlah | Tidak | Diabaikan |
| Harga Satuan | Tidak | Diabaikan |
| Total Harga | Ya | Nominal wakaf/transaksi |
| Status | Ya | Hanya `Lunas` yang dihitung/ditampilkan |
| Penanggung Jawab | Tidak | Diabaikan saat ini |
| Alamat | Tidak | Diabaikan saat ini |

### Konfigurasi statis (`config.js`)
- `SHEET_CSV_URL`: URL CSV publik.
- `TARGET_DANA`: `250000000`.
- `BANK_ACCOUNTS`: daftar rekening:
  - BSI — 6156412220 — a.n Lazismu KL Gesi
  - Bank Jateng Syariah — 6042048951 — a.n KL Gesi Lazismu Sragen
  - BRI — 032501121822501 — a.n Mujiyono
- `QRIS_IMAGE_PATH`: `assets/qris-kl-gesi.jpeg`.
- Metadata tampilan: judul, organisasi, teks footer/catatan.

## UI / Konten Halaman

Satu halaman, mobile-first, kontras tinggi, font terbaca, area sentuh cukup besar.

### 1. Header / Hero
- Judul: “Laporan Wakaf Mobil Serbaguna PCM Gesi”.
- Subteks singkat.
- Waktu “Data terakhir dimuat”.
- Tombol “Muat Ulang Data”.

### 2. Ringkasan & Progres Target
- Kartu utama: **Total Dana Terkumpul**.
- Progress bar menuju Rp 250.000.000 dengan persentase dan sisa target.
- Kartu kecil: Total Pemasukan Lunas, Total Pengeluaran Lunas, Jumlah Pewakaf.

### 3. Leaderboard Pewakaf
- Ringkasan per orang, bukan per transaksi.
- Sumber: hanya `Kategori = Pemasukan` dan `Status = Lunas`.
- Agregasi total nominal per nama ternormalisasi.
- Urut nominal terbesar ke terkecil.
- Kolom: Peringkat, Nama, Total Wakaf.
- Satu orang yang wakaf berkali-kali muncul sekali dengan total gabungan.

### 4. Riwayat Transaksi
- Daftar transaksi satu per satu.
- Sumber: hanya `Status = Lunas`, termasuk `Pemasukan` dan `Pengeluaran`.
- Kolom: Tanggal, Nama/Deskripsi, Kategori (Masuk/Keluar), Nominal.
- Urut terbaru dulu.
- Label visual jelas: Masuk (hijau), Keluar (merah).
- Responsif: tabel di desktop, kartu/list di HP.

### 5. Informasi Transfer & QRIS
- 3 kartu rekening dengan tombol “Salin No. Rekening”.
- Gambar QRIS dengan `alt`, dapat dilihat lebih besar (link/modal sederhana), fallback jika gagal load.

### 6. Status / Error / Footer
- Loading state saat fetch.
- Error state ramah + tombol coba lagi.
- State kosong jika tidak ada data valid.
- Footer: “Data diambil dari Google Spreadsheet, hanya menampilkan transaksi berstatus Lunas”.

## Penanganan Data & Aturan Bisnis

### Parsing & normalisasi
- Deteksi baris header yang mengandung `Tanggal` dan `Status`/`Total Harga`; baris judul sebelum header diabaikan.
- Ringkasan bawah sheet (`Total Lunas`, dll.) bukan transaksi; diabaikan karena tidak cocok sebagai baris transaksi valid.
- `Status` dan `Kategori` dibandingkan case-insensitive setelah trim.
- Nominal dari `Total Harga`, dibersihkan dari karakter non-angka (`Rp`, titik, koma, spasi) lalu diparse integer.
- Tanggal `MM/DD/YYYY` diformat ke Indonesia, mis. `15 Nov 2026`; jika format tak dikenal, tampilkan nilai asli aman.

### Filter
- Hanya `Status = Lunas`.
- `Pemasukan Lunas`: menambah total terkumpul, masuk riwayat, masuk leaderboard.
- `Pengeluaran Lunas`: mengurangi total terkumpul, masuk riwayat, tidak masuk leaderboard.
- Baris tanpa nominal valid/<=0 atau kategori tidak dikenal di-skip aman.
- Nama kosong pada transaksi Lunas tampil sebagai `Tanpa Nama` agar nominal tetap terhitung.

### Perhitungan
- `Total Terkumpul = Total Pemasukan Lunas - Total Pengeluaran Lunas`.
- `Progres = Total Terkumpul / TARGET_DANA`.
- Progress bar dibatasi 100% secara visual; persentase teks menampilkan nilai aktual (bisa >100% bila terlampaui).
- `Sisa Target = max(TARGET_DANA - Total Terkumpul, 0)`.
- `Jumlah Pewakaf = jumlah nama unik pada Pemasukan Lunas`.

## Error Handling & UX

- **Loading**: skeleton/teks “Memuat data…”.
- **Fetch gagal / akses / CORS / format tak terduga**: pesan ramah “Data belum dapat dimuat. Silakan coba lagi.” + tombol muat ulang; detail error ke `console.error`.
- **Data kosong**: tampilkan nol/state kosong yang jelas, bukan error.
- **Clipboard gagal**: fallback pilih teks nomor rekening / pesan “Salin manual”.
- **QRIS gagal load**: fallback teks/link ke file gambar.

## Deployment Docker

- **Dockerfile**: base `nginx:alpine`, salin file statis ke `/usr/share/nginx/html`.
- **docker-compose.yml**: service `web`, map port (default `8080:80`), `restart: unless-stopped`.
- **.dockerignore**: abaikan `.git`, docs yang tidak perlu di image bila diinginkan, file editor/temp.
- **README.md**: cara run Docker, cara update data Sheet, prasyarat Sheet publik, cara ganti target/rekening/QRIS.

Data Sheet dibaca saat runtime browser, sehingga update spreadsheet terbaca oleh deployment Docker yang sama tanpa rebuild, selama spreadsheet tetap publik.

## Testing & Kriteria Sukses

### Pengujian
- **Manual browser**: buka desktop dan mobile viewport; verifikasi total/progres/leaderboard/riwayat sesuai data Sheet.
- **Data update**: ubah data di Sheet, refresh halaman → tampilan berubah.
- **Aturan data**: pastikan hanya `Lunas` dihitung; `Belum Lunas` tidak mempengaruhi total/progres/leaderboard.
- **Interaksi**: tombol salin rekening, muat ulang, QRIS tampil/perbesar.
- **Docker smoke**: `docker compose up --build` berjalan dan situs dapat diakses.

### Kriteria sukses
- Semua fitur yang diminta tampil dan benar.
- Hanya transaksi `Lunas` yang dihitung/ditampilkan.
- Tidak ada admin panel.
- Data dari Google Spreadsheet publik terbaca oleh aplikasi yang dideploy via Docker.
- Tampilan mudah dibaca di HP.
- Perubahan di spreadsheet terlihat setelah refresh halaman tanpa rebuild container.
