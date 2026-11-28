# Laporan Wakaf Mobil Serbaguna PCM Gesi

Website laporan statis untuk menampilkan total dana wakaf yang sudah lunas, progres target, leaderboard pewakaf, riwayat transaksi, dan informasi transfer bank + QRIS.

## Menjalankan dengan Docker (Production + Traefik)

Setup ini menggunakan **Traefik** sebagai reverse proxy yang sudah berjalan di server ini
(container `traefik`, berbagi network eksternal `traefik-public`), dengan akses publik melalui
**Cloudflare Tunnel** (TLS dikelola Cloudflare, lalu tunnel meneruskan ke Traefik).

### Struktur

- `docker-compose.yml` — layanan `web` (nginx static) yang terhubung ke network `traefik-public`
- `traefik.yml` — konfigurasi static Traefik (entrypoint, Docker provider, dashboard) — **milik server Traefik utama** di `/root/app/traefik`
- `nginx.conf` — server block nginx (gzip, cache, security headers)

### Menjalankan

```bash
docker compose up -d --build
```

### Akses

- **Web app**: `http://localhost:80` → via Cloudflare Tunnel diharapkan di:
  `kas-wakaf-mobil.ahmadhasan.my.id`
- **Dashboard Traefik**: `http://localhost:8081/dashboard`

### Cloudflare Tunnel

Tunnel Cloudflare (`cloudflared`) harus dikonfigurasi dengan ingress service:

```yaml
- hostname: kas-wakaf-mobil.ahmadhasan.my.id
  service: http://localhost:80
```

### Update / stop

```bash
docker compose up -d --build   # rebuild & jalankan ulang
docker compose logs -f web     # lihat log web (nginx)
docker compose down             # stop & remove container
```

## Menjalankan tanpa Docker

```bash
python3 -m http.server 8000
```

Buka `http://localhost:8000`.

## Sumber data

Data transaksi diambil saat halaman dibuka dari Google Spreadsheet publik:

`https://docs.google.com/spreadsheets/d/1sGMoepOFVt7FFW2C3ZF4OiSQi6ny3C-yk3Dve5Q_69Y/export?format=csv&gid=0`

Prasyarat: spreadsheet harus dapat diakses publik ("Siapa saja yang memiliki link dapat melihat" atau dipublikasikan ke web).

Aturan perhitungan:

- Hanya baris dengan `Status = Lunas` yang dihitung dan ditampilkan.
- `Total Terkumpul = Pemasukan Lunas - Pengeluaran Lunas`.
- Kolom yang dipakai: `Tanggal`, `Kategori`, `Nama / Deskripsi`, `Total Harga`, `Status`.
- Kolom `Jumlah` dan `Harga Satuan` diabaikan.

Karena data diambil di browser saat halaman dimuat, perubahan spreadsheet akan terlihat setelah halaman di-refresh tanpa perlu rebuild container, selama spreadsheet tetap publik.

## Mengubah target, rekening, atau QRIS

Edit `config.js`:

- `targetDana` — target dana dalam angka, default `250000000`.
- `bankAccounts` — daftar rekening yang ditampilkan.
- `qrisImagePath` — path gambar QRIS, default `assets/qris-kl-gesi.jpeg`.

Setelah mengubah `config.js`, jalankan ulang container:

```bash
docker compose up -d --build
```

## Menjalankan test data

```bash
node --test tests/data.test.js
```

## Struktur berkas

```text
index.html      struktur halaman
styles.css      tampilan responsif
config.js       target dana, rekening, path QRIS
data.js         parsing CSV + perhitungan (dipakai browser & test)
app.js          fetch Google Sheet + render laporan
assets/         gambar QRIS dan favicon
tests/          test Node untuk data.js
mockup/         mockup desain awal (tidak dipakai produksi)
docs/           spec dan implementation plan
```
