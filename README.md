# Anjani Market

## Cara menjalankan
1. Ekstrak folder `tugasweblisa`.
2. Buka `index.html` melalui browser atau jalankan `JALANKAN.bat`.
3. Halaman login akan muncul terlebih dahulu.

## Akun admin demo
- Username: `admin`
- Password: `anjani123`

## Akun pelanggan
1. Pilih tab **Pelanggan** pada halaman login.
2. Klik **Belum punya akun pelanggan? Daftar di sini**.
3. Isi nama lengkap, email, alamat, username, dan password.
4. Setelah akun berhasil dibuat, login menggunakan username dan password.

## Fitur pelanggan
- Melihat katalog produk yang stoknya tersedia.
- Mencari produk.
- Menambahkan produk ke keranjang dan mengatur jumlahnya.
- Membuat pesanan; stok akan berkurang sesuai jumlah pesanan.

## Fitur admin
- Semua fitur pengelolaan toko yang sudah tersedia tetap dipertahankan.
- Menu **Pesanan** menampilkan nomor pesanan, identitas pelanggan, alamat, rincian barang, total, dan status.
- Admin dapat memperbarui status menjadi Menunggu diproses, Sedang diproses, Siap diambil / dikirim, atau Selesai.

## Catatan penyimpanan dan keamanan
Versi ini merupakan demo website statis. Akun pelanggan, produk, stok, dan pesanan disimpan di penyimpanan browser (localStorage). Karena itu, pesanan hanya terlihat pada browser/perangkat yang menggunakan penyimpanan yang sama; data tidak otomatis tersinkron antarperangkat. Untuk toko online yang diakses pelanggan dari perangkat berbeda, dibutuhkan backend/server dan database online.

Password demo dan akun pelanggan pada versi ini juga belum menggunakan autentikasi server yang aman. Jangan gunakan data atau password penting untuk demo ini.
