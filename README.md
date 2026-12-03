# 🛒 Anjani Market

**Sistem manajemen toko sembako berbasis web (Progressive Web App).**
Kasir, stok, laporan laba, dan catatan utang pelanggan dalam satu aplikasi yang bisa dipasang di HP dan tetap jalan tanpa internet.

🔗 **Demo online:** https://dwianjany03-hub.github.io/web-1-Lisa/

> Dibuat untuk tugas UTS mata kuliah Pemrograman Web.
> **Lisa Dwi Anjany – NIM 60225104**

![Halaman Penjualan](docs/screenshots/penjualan.png)

> **Login admin bawaan:** username `admin`, kata sandi `admin123`. Segera ganti lewat menu **Setelan → Akun Admin**.
> **Login pelanggan:** buat dulu di halaman **Pelanggan** (isi kolom *Kata sandi akun pelanggan*), lalu pelanggan masuk lewat tab **Pelanggan** memakai nomor HP + kata sandi tersebut.
> Aplikasi ini web statis tanpa server dan data tersimpan di browser perangkat masing-masing, jadi login berfungsi sebagai pengaman ringan di sisi browser (cocok untuk demo di satu perangkat), bukan keamanan tingkat server. Agar pelanggan bisa melihat utangnya dari HP sendiri, data perlu dipindah ke server/database online.

---

## ✨ Fitur

| Halaman | Fitur |
|---|---|
| 🏠 **Dashboard** | Ringkasan total produk, total stok, jumlah penjualan dan pendapatan hari ini, peringatan stok hampir habis |
| 📦 **Produk** | Tambah, edit, hapus produk (CRUD), kategori, harga beli dan jual, stok minimum, foto produk (dikompres otomatis, disimpan di IndexedDB), pencarian. Sudah ada 8 produk contoh lengkap dengan foto |
| 🔄 **Stok** | Catat stok masuk dan keluar beserta riwayat perubahan stok |
| 🛒 **Penjualan** | Kasir dengan keranjang, diskon (Rp atau %), hitung kembalian, bayar tunai atau **utang** per pelanggan, validasi stok agar tidak bisa menjual melebihi stok |
| 📊 **Laporan** | Filter harian, mingguan, bulanan, semua. Omzet, modal, **laba bersih**, margin, produk terlaris, riwayat transaksi (bisa **dibatalkan** → stok kembali, dan **cetak struk**), total piutang |
| 👤 **Pelanggan** | Tambah, **edit**, hapus pelanggan, sisa utang, riwayat transaksi, pembayaran (cicilan) utang |
| ⚙️ **Setelan** | Backup dan restore data (.json), ekspor transaksi ke CSV dan Excel (.xlsx), ringkasan penyimpanan |
| 🔐 **Login Admin** | Halaman login (username + kata sandi ter-*hash*), tombol Keluar, ganti kata sandi di Setelan, penguncian 30 detik setelah 5 kali salah |
| 👤 **Login Pelanggan** | Admin membuatkan akun saat menambah/mengedit pelanggan (nomor HP + kata sandi). Pelanggan hanya bisa **melihat** sisa utang, riwayat belanja dan pembayaran miliknya, serta katalog produk. Pelanggan juga bisa **memesan** barang dari katalog (dengan catatan). Tidak ada akses ke kasir, stok, atau laporan |
| 📥 **Pesanan** | Admin melihat pesanan masuk (lencana jumlah pesanan baru di tab), lalu **Terima** atau **Tolak**. Saat diterima, stok langsung berkurang dan pelanggan membayar lewat metode yang dipilih (**COD**, **transfer bank**, atau **QRIS**; info rekening diisi admin di Setelan). Setelah pembayaran diterima, admin menekan **Tandai Lunas** dan pesanan tercatat sebagai transaksi **tunai (tanpa utang)**. Pesanan tidak bisa berupa utang, dan pelanggan yang masih punya utang lama harus melunasinya dulu sebelum memesan. Bila stok tidak cukup, pesanan tidak bisa diterima |
| 📲 **PWA** | Bisa di-*install* ke HP atau desktop, tetap bisa dipakai saat offline (Service Worker), notifikasi saat ada versi baru |
| 💬 **Tanya Admin** | Tombol WhatsApp mengambang untuk menghubungi admin toko |

## 📸 Tampilan

| Dashboard | Produk |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Produk](docs/screenshots/produk.png) |
| **Stok** | **Laporan** |
| ![Stok](docs/screenshots/stok.png) | ![Laporan](docs/screenshots/laporan.png) |
| **Pelanggan** | **Setelan** |
| ![Pelanggan](docs/screenshots/pelanggan.png) | ![Setelan](docs/screenshots/setelan.png) |
| **Login Admin** | **Login Pelanggan** |
| ![Login](docs/screenshots/login.png) | ![Login Pelanggan](docs/screenshots/login-pelanggan.png) |
| **Portal Pelanggan (pesan)** | **Pesanan Masuk (admin)** |
| ![Portal](docs/screenshots/portal-pelanggan.png) | ![Pesanan](docs/screenshots/pesanan.png) |

**Tampilan HP (responsif):**

<p>
  <img src="docs/screenshots/mobile-dashboard.png" width="260" alt="Dashboard di HP">
  <img src="docs/screenshots/mobile-penjualan.png" width="260" alt="Penjualan di HP">
</p>

## 🧰 Teknologi

- **HTML5, CSS3, JavaScript (vanilla)**, tanpa framework
- **localStorage** untuk data produk, transaksi, dan pelanggan
- **IndexedDB** untuk foto produk (agar localStorage tidak cepat penuh)
- **Service Worker + Web App Manifest** untuk PWA dan mode offline
- **[SheetJS](https://sheetjs.com/)** (`lib/xlsx.mini.min.js`) untuk ekspor Excel
- Google Fonts: Poppins dan Bricolage Grotesque

## 🚀 Cara Menjalankan

**Cara paling mudah:** buka link demo di atas.

**Menjalankan di komputer sendiri** (butuh [Python](https://www.python.org/downloads/)):

- **Windows:** klik dua kali `JALANKAN.bat`. Browser akan terbuka otomatis di `http://localhost:8000`.
- **Mac / Linux / Windows lewat terminal:**
  ```bash
  git clone https://github.com/dwianjany03-hub/web-1-Lisa.git
  cd web-1-Lisa
  python -m http.server 8000
  ```
  Lalu buka `http://localhost:8000` di browser.

> Aplikasi harus dibuka lewat server (`http://`), bukan dengan klik dua kali `index.html`, karena Service Worker tidak jalan di `file://`.

## 📁 Struktur Folder

```
web-1-Lisa/
├── index.html          # Halaman utama (semua halaman/tab ada di sini)
├── manifest.json       # Konfigurasi PWA (nama, ikon, warna)
├── sw.js               # Service Worker: cache offline (harus di root agar scope-nya mencakup seluruh app)
├── JALANKAN.bat        # Menjalankan server lokal di Windows
├── css/
│   └── style.css       # Seluruh tampilan + media query responsif
├── js/                 # Logika aplikasi, dipecah per bagian (dimuat berurutan oleh index.html)
│   ├── storage.js      # localStorage, IndexedDB (foto), dan state data
│   ├── utils.js        # Sanitasi data, navigasi, fungsi bantu, toast
│   ├── inventory.js    # Dashboard, produk, dan stok
│   ├── sales.js        # Kasir / penjualan
│   ├── reports.js      # Laporan laba, batalkan transaksi, cetak struk
│   ├── customers.js    # Pelanggan, utang, tombol WhatsApp admin
│   ├── orders.js       # Pesanan pelanggan (kirim, terima, tolak)
│   ├── backup.js       # Backup/restore, ekspor CSV & Excel, setelan
│   ├── app.js          # PWA install, service worker, inisialisasi
│   └── auth.js         # Login admin & pelanggan, portal pelanggan
├── lib/
│   └── xlsx.mini.min.js  # Library SheetJS untuk ekspor Excel
├── assets/
│   ├── icons/          # Ikon aplikasi 192px & 512px
│   └── produk/         # Foto bawaan untuk 8 produk contoh
├── tests/
│   ├── test-auto.js    # Tes otomatis (40 skenario, tempel di Console)
│   └── run-headless.js # Menjalankan test-auto.js di Chrome headless (Playwright)
├── LICENSE             # Lisensi MIT
└── docs/
    └── screenshots/    # Gambar untuk README
```

## 🧪 Pengujian

`tests/test-auto.js` menguji 40 skenario: tambah/edit/validasi produk, stok masuk dan keluar (termasuk penolakan stok berlebih), tambah/edit pelanggan, penjualan tunai dengan diskon dan kembalian, penolakan uang kurang, penjualan **utang**, **cicilan** utang, laporan laba, **pembatalan transaksi** (stok kembali), **backup & restore**, ketahanan data rusak, **login admin** (salah/benar/logout/penguncian/ganti sandi), **login pelanggan** (buat akun, nomor HP ganda, login, portal, logout), dan **pesanan** (kirim, batas stok, terima, tandai lunas tanpa utang, larangan metode utang dan memesan saat masih berutang, tolak, stok habis, hak akses).

Cara menjalankan:
1. Jalankan aplikasi di `http://localhost:8000`.
2. Tekan **F12**, lalu buka tab **Console**.
3. Copy-paste seluruh isi `tests/test-auto.js`, lalu tekan Enter.
4. Hasilnya tampil sebagai ✅ / ❌ beserta ringkasan total.

Alternatif otomatis di Chrome headless (butuh Node.js + Playwright): `node tests/run-headless.js`.

> Tes menyimpan data asli di localStorage dan **mengembalikannya** setelah selesai. Tetap disarankan **Unduh Backup** dulu jika ada data penting.

## 💾 Catatan Penyimpanan Data

Semua data (termasuk foto yang di-upload lewat aplikasi) disimpan **di browser perangkat masing-masing** (localStorage dan IndexedDB), tidak di server. Artinya:
- Data tidak hilang saat aplikasi ditutup, tapi akan hilang jika data browser dihapus.
- Data di HP dan di laptop tidak tersinkron.
- Gunakan fitur **Backup** secara rutin untuk menyimpan salinan data.
- Untuk memindahkan data ke perangkat atau alamat lain (misalnya dari `localhost` ke GitHub Pages), gunakan **Unduh Backup** lalu **Restore** di tempat tujuan.

## 📝 Riwayat Perubahan

- **v17** – Pesanan wajib dibayar: opsi utang dihapus dari pesanan; pelanggan yang masih berutang harus melunasi dulu sebelum memesan.
- **v15–v16** – Pelanggan bisa memesan dari portal; halaman Pesanan untuk admin (terima tunai/utang atau tolak); pesanan ikut dalam backup/restore.
- **v14** – Login pelanggan (portal lihat-saja: utang, riwayat, katalog); akun dibuat admin di data pelanggan.
- **v13** – Login admin; edit pelanggan; batalkan transaksi (stok dikembalikan); cetak struk; tombol "tampilkan lebih banyak" di riwayat; Esc menutup modal; aksesibilitas (label terhubung ke input, `role="dialog"`, `aria-label`); `script.js` dipecah jadi modul per bagian; tes ditulis ulang (tidak menggantung di `confirm()`, mencakup utang, cicilan, restore, login); LICENSE MIT.
- **v12** – Versi UTS awal: CRUD produk, stok, kasir, laporan laba, utang pelanggan, backup/restore, PWA.

## 📄 Lisensi

[MIT](LICENSE)

## 👩‍💻 Pembuat

**Lisa Dwi Anjany** – 60225104
GitHub: [@dwianjany03-hub](https://github.com/dwianjany03-hub)
