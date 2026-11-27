# 🛒 Anjani Market

**Sistem manajemen toko sembako berbasis web (Progressive Web App).**
Kasir, stok, laporan laba, dan catatan utang pelanggan dalam satu aplikasi yang bisa dipasang di HP dan tetap jalan tanpa internet.

🔗 **Demo online:** https://dwianjany03-hub.github.io/web-1-Lisa/

> Dibuat untuk tugas UTS mata kuliah Pemrograman Web.
> **Lisa Dwi Anjany – NIM 60225104**

![Halaman Penjualan](docs/screenshots/penjualan.jpg)

---

## ✨ Fitur

| Halaman | Fitur |
|---|---|
| 🏠 **Dashboard** | Ringkasan total produk, total stok, jumlah penjualan dan pendapatan hari ini, peringatan stok hampir habis |
| 📦 **Produk** | Tambah, edit, hapus produk (CRUD), kategori, harga beli dan jual, stok minimum, foto produk (dikompres otomatis, disimpan di IndexedDB), pencarian. Sudah ada 8 produk contoh lengkap dengan foto |
| 🔄 **Stok** | Catat stok masuk dan keluar beserta riwayat perubahan stok |
| 🛒 **Penjualan** | Kasir dengan keranjang, diskon (Rp atau %), hitung kembalian, bayar tunai atau **utang** per pelanggan, validasi stok agar tidak bisa menjual melebihi stok |
| 📊 **Laporan** | Filter harian, mingguan, bulanan, semua. Omzet, modal, **laba bersih**, margin, produk terlaris, riwayat transaksi, total piutang |
| 👤 **Pelanggan** | Data pelanggan, sisa utang, riwayat transaksi, pembayaran (cicilan) utang |
| ⚙️ **Setelan** | Backup dan restore data (.json), ekspor transaksi ke CSV dan Excel (.xlsx), ringkasan penyimpanan |
| 📲 **PWA** | Bisa di-*install* ke HP atau desktop, tetap bisa dipakai saat offline (Service Worker), notifikasi saat ada versi baru |
| 💬 **Tanya Admin** | Tombol WhatsApp mengambang untuk menghubungi admin toko |

## 📸 Tampilan

| Dashboard | Produk |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.jpg) | ![Produk](docs/screenshots/produk.jpg) |
| **Stok** | **Laporan** |
| ![Stok](docs/screenshots/stok.jpg) | ![Laporan](docs/screenshots/laporan.jpg) |
| **Pelanggan** | **Setelan** |
| ![Pelanggan](docs/screenshots/pelanggan.jpg) | ![Setelan](docs/screenshots/setelan.jpg) |

**Tampilan HP (responsif):**

<p>
  <img src="docs/screenshots/mobile-dashboard.jpg" width="260" alt="Dashboard di HP">
  <img src="docs/screenshots/mobile-penjualan.jpg" width="260" alt="Penjualan di HP">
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
├── js/
│   └── script.js       # Logika aplikasi: data, produk, stok, kasir, laporan, pelanggan, backup
├── lib/
│   └── xlsx.mini.min.js  # Library SheetJS untuk ekspor Excel
├── assets/
│   ├── icons/          # Ikon aplikasi 192px & 512px
│   └── produk/         # Foto bawaan untuk 8 produk contoh
├── tests/
│   └── test-auto.js    # Tes otomatis alur aplikasi (22 skenario)
└── docs/
    └── screenshots/    # Gambar untuk README
```

## 🧪 Pengujian

`tests/test-auto.js` menguji 22 skenario: CRUD produk, stok masuk dan keluar, CRUD pelanggan, keranjang, diskon, transaksi tunai, pengurangan stok, laporan, ekspor backup/CSV/Excel, dan Service Worker.

Cara menjalankan:
1. Jalankan aplikasi di `http://localhost:8000`.
2. Tekan **F12**, lalu buka tab **Console**.
3. Copy-paste seluruh isi `tests/test-auto.js`, lalu tekan Enter.
4. Hasilnya tampil sebagai ✅ / ❌ beserta ringkasan total.

> ⚠️ Tes menambah dan menghapus data uji. Lakukan **Unduh Backup** di halaman Setelan dulu jika ada data penting.

## 💾 Catatan Penyimpanan Data

Semua data (termasuk foto yang di-upload lewat aplikasi) disimpan **di browser perangkat masing-masing** (localStorage dan IndexedDB), tidak di server. Artinya:
- Data tidak hilang saat aplikasi ditutup, tapi akan hilang jika data browser dihapus.
- Data di HP dan di laptop tidak tersinkron.
- Gunakan fitur **Backup** secara rutin untuk menyimpan salinan data.
- Untuk memindahkan data ke perangkat atau alamat lain (misalnya dari `localhost` ke GitHub Pages), gunakan **Unduh Backup** lalu **Restore** di tempat tujuan.

## 👩‍💻 Pembuat

**Lisa Dwi Anjany** – 60225104
GitHub: [@dwianjany03-hub](https://github.com/dwianjany03-hub)
