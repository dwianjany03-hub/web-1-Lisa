// ===== ANJANI MARKET - TES OTOMATIS =====
// Cara pakai: jalankan web (JALANKAN.bat), buka http://localhost:8000,
// tekan F12 > Console, tempel seluruh isi file ini lalu Enter.
// Data asli di localStorage disimpan dulu dan dikembalikan lagi setelah tes selesai.

(async function runTests() {
  const results = [];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const fakeEvent = { preventDefault() {} };
  const $ = id => document.getElementById(id);
  const originalConfirm = window.confirm;
  window.confirm = () => true; // supaya tes tidak berhenti di dialog konfirmasi

  const KEYS = DATA_KEYS.slice();
  const snapshot = {};
  KEYS.forEach(k => { snapshot[k] = localStorage.getItem(k); });

  async function test(name, fn) {
    try {
      await fn();
      results.push({ name, ok: true });
      console.log('✅ ' + name);
    } catch (err) {
      results.push({ name, ok: false, detail: err.message });
      console.log('❌ ' + name + ' — ' + err.message);
    }
  }
  function assert(cond, msg) { if (!cond) throw new Error(msg); }
  function resetSaleForm_() {
    clearCart();
    $('saleDiscount').value = '';
    $('saleDiscountType').value = 'rupiah';
    $('salePaid').value = '';
    $('saleCustomer').value = '';
  }

  let prod, cust;

  await test('Tambah produk', async () => {
    openProductModal();
    $('productName').value = 'Produk Tes';
    $('productCategory').value = 'Sembako';
    $('productBuyPrice').value = '10000';
    $('productSellPrice').value = '15000';
    $('productStock').value = '20';
    $('productMinStock').value = '5';
    await saveProduct(fakeEvent);
    prod = products.find(p => p.name === 'Produk Tes');
    assert(prod, 'produk tidak tersimpan');
    assert(prod.stock === 20, 'stok awal salah');
  });

  await test('Edit harga jual produk', async () => {
    openProductModal(prod);
    $('productSellPrice').value = '16000';
    await saveProduct(fakeEvent);
    prod = products.find(p => p.id === prod.id);
    assert(prod.sellPrice === 16000, 'harga tidak berubah');
  });

  await test('Validasi: harga jual tidak boleh negatif/kosong', async () => {
    const before = products.length;
    openProductModal();
    $('productName').value = 'Produk Invalid';
    $('productBuyPrice').value = '1000';
    $('productSellPrice').value = '';
    $('productStock').value = '1';
    await saveProduct(fakeEvent);
    assert(products.length === before, 'produk invalid ikut tersimpan');
    closeProductModal();
  });

  await test('Stok masuk +5', async () => {
    openStockModal('masuk');
    $('stockProduct').value = String(prod.id);
    $('stockAmount').value = '5';
    saveStockChange(fakeEvent);
    assert(products.find(p => p.id === prod.id).stock === 25, 'stok tidak bertambah');
  });

  await test('Stok keluar -3', async () => {
    openStockModal('keluar');
    $('stockProduct').value = String(prod.id);
    $('stockAmount').value = '3';
    saveStockChange(fakeEvent);
    assert(products.find(p => p.id === prod.id).stock === 22, 'stok tidak berkurang');
  });

  await test('Stok keluar melebihi stok ditolak', async () => {
    openStockModal('keluar');
    $('stockProduct').value = String(prod.id);
    $('stockAmount').value = '999';
    saveStockChange(fakeEvent);
    assert(products.find(p => p.id === prod.id).stock === 22, 'stok berubah padahal harus ditolak');
    closeStockModal();
  });

  await test('Tambah pelanggan', async () => {
    openCustomerModal();
    $('customerName').value = 'Pelanggan Tes';
    $('customerPhone').value = '08123456789';
    saveCustomer(fakeEvent);
    cust = customers.find(c => c.name === 'Pelanggan Tes');
    assert(cust, 'pelanggan tidak tersimpan');
  });

  await test('Edit pelanggan', async () => {
    openCustomerEdit(cust.id);
    $('customerName').value = 'Pelanggan Tes Edit';
    saveCustomer(fakeEvent);
    cust = customers.find(c => c.id === cust.id);
    assert(cust.name === 'Pelanggan Tes Edit', 'nama tidak berubah');
    assert(customers.filter(c => c.id === cust.id).length === 1, 'pelanggan terduplikasi');
  });

  await test('Penjualan tunai + diskon 10% + kembalian', async () => {
    resetSaleForm_();
    addToCart(prod.id); addToCart(prod.id); // 2 x 16000 = 32000
    $('saleDiscount').value = '10';
    $('saleDiscountType').value = 'percent';
    $('salePaid').value = '50000';
    const stokAwal = products.find(p => p.id === prod.id).stock;
    const trxAwal = transactions.length;
    processSale('tunai');
    const t = transactions[0];
    assert(transactions.length === trxAwal + 1, 'transaksi tidak tercatat');
    assert(t.total === 28800, 'total salah: ' + t.total);
    assert(t.change === 21200, 'kembalian salah: ' + t.change);
    assert(products.find(p => p.id === prod.id).stock === stokAwal - 2, 'stok tidak berkurang');
  });

  await test('Uang kurang ditolak pada penjualan tunai', async () => {
    resetSaleForm_();
    addToCart(prod.id);
    $('salePaid').value = '1000';
    const n = transactions.length;
    processSale('tunai');
    assert(transactions.length === n, 'transaksi seharusnya ditolak');
    resetSaleForm_();
  });

  await test('Penjualan utang (DP 6000 dari 16000) mencatat sisa utang 10000', async () => {
    resetSaleForm_();
    addToCart(prod.id);
    $('saleCustomer').value = String(cust.id);
    $('salePaid').value = '6000';
    processSale('utang');
    assert(transactions[0].method === 'utang', 'metode salah');
    assert(getCustomerDebt(cust.id) === 10000, 'utang salah: ' + getCustomerDebt(cust.id));
  });

  await test('Utang tanpa pelanggan ditolak', async () => {
    resetSaleForm_();
    addToCart(prod.id);
    const n = transactions.length;
    processSale('utang');
    assert(transactions.length === n, 'seharusnya ditolak');
    resetSaleForm_();
  });

  await test('Bayar cicilan utang 4000 → sisa 6000', async () => {
    openPaymentModal(cust.id);
    $('paymentAmount').value = '4000';
    saveCustomerPayment(fakeEvent);
    assert(getCustomerDebt(cust.id) === 6000, 'sisa utang salah: ' + getCustomerDebt(cust.id));
  });

  await test('Bayar melebihi utang ditolak', async () => {
    openPaymentModal(cust.id);
    $('paymentAmount').value = '999999';
    saveCustomerPayment(fakeEvent);
    assert(getCustomerDebt(cust.id) === 6000, 'pembayaran berlebih diterima');
    closePaymentModal();
  });

  await test('Laporan laba: omzet, HPP, laba konsisten', async () => {
    const r = calcProfitReport(transactions);
    assert(r.net === r.revenue - r.cost, 'laba != omzet - HPP');
    assert(r.count === transactions.length, 'jumlah transaksi salah');
  });

  await test('Batalkan transaksi mengembalikan stok', async () => {
    const t = transactions[0]; // transaksi utang terakhir (1 item)
    const stokAwal = products.find(p => p.id === prod.id).stock;
    voidTransaction(t.id);
    assert(!transactions.find(x => x.id === t.id), 'transaksi masih ada');
    assert(products.find(p => p.id === prod.id).stock === stokAwal + 1, 'stok tidak kembali');
  });

  await test('Backup lalu restore mengembalikan data', async () => {
    const backup = JSON.parse(JSON.stringify(buildBackup()));
    const jumlahProduk = products.length;
    products = [];
    DB.set('anjani_products', products);
    const ok = await applyRestore(backup);
    assert(ok !== false, 'restore gagal');
    assert(products.length === jumlahProduk, 'jumlah produk setelah restore salah');
  });

  await test('Restore menolak file sampah', async () => {
    const jumlah = products.length;
    await applyRestore({ foo: 'bar' });
    assert(products.length === jumlah, 'data berubah oleh file tidak valid');
  });

  await test('DB.get tidak crash pada JSON rusak', async () => {
    localStorage.setItem('anjani_tes_rusak', '{bukan json');
    const v = DB.get('anjani_tes_rusak', ['default']);
    localStorage.removeItem('anjani_tes_rusak');
    assert(Array.isArray(v) && v[0] === 'default', 'tidak jatuh ke default');
  });

  await test('Hapus pelanggan & produk uji', async () => {
    deleteCustomer(cust.id);
    deleteProduct(prod.id);
    assert(!customers.find(c => c.id === cust.id), 'pelanggan masih ada');
    assert(!products.find(p => p.id === prod.id), 'produk masih ada');
  });

  // ---------- Login pelanggan ----------
  const loginAs = async (u, p) => {
    $('loginUser').value = u; $('loginPass').value = p;
    await handleLogin(fakeEvent);
  };
  const custSess = sessionStorage.getItem(SESSION_KEY);
  let ctest;
  await test('Pelanggan: admin membuat akun (kata sandi disimpan sebagai hash)', async () => {
    openCustomerModal();
    $('customerName').value = 'Bu Siti Tes';
    $('customerPhone').value = '0899-1111-222';
    $('customerPass').value = 'siti1234';
    await saveCustomer(fakeEvent);
    ctest = customers.find(c => c.name === 'Bu Siti Tes');
    assert(ctest && ctest.hash && ctest.salt, 'akun tidak dibuat');
    assert(JSON.stringify(ctest).indexOf('siti1234') === -1, 'kata sandi tersimpan polos');
  });

  await test('Pelanggan: nomor HP yang sama tidak boleh dipakai dua akun', async () => {
    const n = customers.length;
    openCustomerModal();
    $('customerName').value = 'Duplikat';
    $('customerPhone').value = '+62 899 1111 222';
    $('customerPass').value = 'abcd1234';
    await saveCustomer(fakeEvent);
    assert(customers.length === n, 'akun duplikat ikut tersimpan');
    closeCustomerModal();
  });

  await test('Pelanggan: login berhasil melihat portal & utang sendiri', async () => {
    sessionStorage.removeItem(SESSION_KEY); setLoginRole('customer'); showLogin();
    await loginAs('08991111222', 'siti1234');
    assert(getCustomerSession() === ctest.id, 'sesi pelanggan tidak aktif');
    assert(!isLoggedIn(), 'pelanggan tidak boleh dianggap admin');
    assert(!$('customerPortal').classList.contains('hidden'), 'portal tidak tampil');
    assert(document.body.classList.contains('role-customer'), 'tampilan admin tidak disembunyikan');
    assert($('portalName').textContent.indexOf('Bu Siti Tes') !== -1, 'nama tidak tampil');
  });

  await test('Pelanggan: kata sandi salah ditolak dan tidak bisa masuk sebagai admin', async () => {
    logout(); setLoginRole('customer');
    await loginAs('08991111222', 'salah');
    assert(getCustomerSession() === null, 'login seharusnya gagal');
    setLoginRole('admin');
    await loginAs('08991111222', 'siti1234');
    assert(!isLoggedIn(), 'kredensial pelanggan dipakai masuk admin');
    failedAttempts = 0; lockUntil = 0;
  });

  await test('Pelanggan: logout kembali ke layar login', async () => {
    setLoginRole('customer');
    await loginAs('08991111222', 'siti1234');
    logout();
    assert(getCustomerSession() === null, 'sesi masih aktif');
    assert(!document.body.classList.contains('role-customer'), 'class pelanggan masih ada');
    assert(!$('loginScreen').classList.contains('hidden'), 'layar login tidak tampil');
  });

  // ---------- Pesanan pelanggan ----------
  const asCustomer = id => sessionStorage.setItem(SESSION_KEY, 'c:' + id);
  const asAdmin = () => sessionStorage.setItem(SESSION_KEY, '1');
  const placeOrder = qty => {
    asCustomer(ctest.id);
    portalCart = {};
    portalQty(orderProd.id, qty);
    return submitOrder();
  };
  const orderProd = products.find(p => p.stock >= 6) || products[0];
  const savedStock = orderProd.stock;

  await test('Pesanan: pelanggan mengirim pesanan (status menunggu)', async () => {
    const n = orders.length;
    assert(placeOrder(2) === true, 'pesanan gagal dikirim');
    assert(orders.length === n + 1, 'pesanan tidak tersimpan');
    assert(orders[0].status === 'baru' && orders[0].customerId === ctest.id, 'status/pemilik salah');
    assert(orders[0].items[0].qty === 2, 'jumlah salah');
    assert(orderProd.stock === savedStock, 'stok tidak boleh berkurang sebelum diterima');
  });

  await test('Pesanan: jumlah dibatasi stok dan pesanan kosong ditolak', async () => {
    asCustomer(ctest.id); portalCart = {};
    portalQty(orderProd.id, 99999);
    assert(portalCart[orderProd.id] <= orderProd.stock, 'jumlah melebihi stok');
    portalCart = {};
    assert(submitOrder() === false, 'pesanan kosong seharusnya ditolak');
  });

  await test('Pesanan: pelanggan tidak bisa menerima/menolak pesanan', async () => {
    asCustomer(ctest.id);
    assert(acceptOrder(orders[0].id, 'tunai') === false, 'pelanggan bisa menerima pesanan');
    assert(orders[0].status === 'baru', 'status berubah');
  });

  await test('Pesanan: admin menerima → stok berkurang, menunggu pembayaran, belum jadi transaksi', async () => {
    asAdmin();
    const o = orders[0], trxN = transactions.length;
    assert(acceptOrder(o.id) === true, 'gagal diterima');
    assert(o.status === 'diterima' && o.payStatus === 'belum', 'status tidak sesuai');
    assert(transactions.length === trxN, 'transaksi tidak boleh tercatat sebelum dibayar');
    assert(orderProd.stock === savedStock - 2, 'stok tidak berkurang');
  });

  await test('Pesanan: ditandai lunas → transaksi tunai tanpa utang', async () => {
    asAdmin();
    const o = orders[0], trxN = transactions.length, debtBefore = getCustomerDebt(ctest.id);
    assert(markOrderPaid(o.id) === true, 'gagal ditandai lunas');
    assert(o.payStatus === 'lunas', 'status bayar salah');
    assert(transactions.length === trxN + 1 && transactions[0].method === 'tunai', 'transaksi tidak tercatat');
    assert(transactions[0].total === orderProd.sellPrice * 2 && transactions[0].debt === 0, 'total/utang transaksi salah');
    assert(getCustomerDebt(ctest.id) === debtBefore, 'utang pelanggan berubah');
  });

  await test('Pesanan: metode utang tidak tersedia', async () => {
    assert(!PAY_METHODS.utang, 'metode utang masih ada');
    const opts = Array.from($('portalPayMethod').options).map(o => o.value);
    assert(opts.indexOf('utang') === -1, 'opsi utang masih tampil di form');
  });

  await test('Pesanan: pelanggan yang masih berutang tidak bisa memesan', async () => {
    resetSaleForm_();
    addToCart(orderProd.id);
    $('saleCustomer').value = String(ctest.id);
    $('salePaid').value = '1';
    processSale('utang');
    assert(getCustomerDebt(ctest.id) > 0, 'utang uji tidak terbentuk');
    const n = orders.length;
    assert(placeOrder(1) === false, 'pesanan seharusnya ditolak karena masih berutang');
    assert(orders.length === n, 'pesanan tetap tersimpan');
    voidTransaction(transactions[0].id); // bersihkan utang uji (stok kembali)
    assert(getCustomerDebt(ctest.id) === 0, 'utang uji tidak terhapus');
    resetSaleForm_();
  });

  await test('Pesanan: ditolak tidak mengubah stok', async () => {
    placeOrder(1);
    asAdmin();
    const stok = orderProd.stock;
    assert(rejectOrder(orders[0].id) === true, 'gagal menolak');
    assert(orders[0].status === 'ditolak', 'status salah');
    assert(orderProd.stock === stok, 'stok berubah');
  });

  await test('Pesanan: gagal diterima bila stok sudah habis', async () => {
    placeOrder(1);
    asAdmin();
    const stok = orderProd.stock;
    orderProd.stock = 0;
    assert(acceptOrder(orders[0].id, 'tunai') === false, 'seharusnya gagal');
    assert(orders[0].status === 'baru', 'status berubah');
    orderProd.stock = stok;
  });

  await test('Pelanggan: akun terhapus bersama data pelanggan', async () => {
    deleteCustomer(ctest.id);
    assert(!customers.find(c => c.id === ctest.id), 'pelanggan masih ada');
    assert(!orders.some(o => o.customerId === ctest.id), 'pesanan pelanggan masih tersisa');
  });
  setLoginRole('admin');
  if (custSess === null) sessionStorage.removeItem(SESSION_KEY); else sessionStorage.setItem(SESSION_KEY, custSess);

  // ---------- Login admin ----------
  const authBackup = localStorage.getItem(AUTH_KEY);
  const sessBackup = sessionStorage.getItem(SESSION_KEY);

  await test('Login: akun bawaan dibuat dan kata sandi tidak tersimpan polos', async () => {
    localStorage.removeItem(AUTH_KEY);
    await ensureAdmin();
    const raw = localStorage.getItem(AUTH_KEY);
    assert(raw && raw.indexOf(DEFAULT_ADMIN.pass) === -1, 'kata sandi tersimpan polos / akun tidak dibuat');
  });

  await test('Login: kata sandi salah ditolak', async () => {
    sessionStorage.removeItem(SESSION_KEY); showLogin();
    await loginAs('admin', 'salah');
    assert(!isLoggedIn(), 'seharusnya belum login');
    assert(!$('loginScreen').classList.contains('hidden'), 'layar login hilang');
    assert($('loginError').textContent.length > 0, 'pesan error kosong');
  });

  await test('Login: kredensial benar masuk, lalu logout', async () => {
    await loginAs('admin', 'admin123');
    assert(isLoggedIn(), 'gagal login');
    assert($('loginScreen').classList.contains('hidden'), 'layar login masih tampil');
    logout();
    assert(!isLoggedIn(), 'sesi masih aktif setelah logout');
  });

  await test('Login: dikunci setelah 5 kali salah', async () => {
    failedAttempts = 0; lockUntil = 0;
    for (let i = 0; i < MAX_ATTEMPTS; i++) await loginAs('admin', 'x' + i);
    await loginAs('admin', 'admin123');
    assert(!isLoggedIn(), 'login berhasil padahal sedang dikunci');
    lockUntil = 0; failedAttempts = 0;
  });

  await test('Login: ganti kata sandi', async () => {
    $('oldPass').value = 'admin123'; $('newUser').value = 'lisa';
    $('newPass').value = 'rahasia1'; $('newPass2').value = 'rahasia1';
    await changeAdminPassword({ preventDefault() {}, target: { reset() {} } });
    sessionStorage.removeItem(SESSION_KEY);
    await loginAs('admin', 'admin123');
    assert(!isLoggedIn(), 'kata sandi lama masih berlaku');
    await loginAs('lisa', 'rahasia1');
    assert(isLoggedIn(), 'kata sandi baru tidak berlaku');
  });

  // kembalikan akun & sesi asli
  if (authBackup === null) localStorage.removeItem(AUTH_KEY); else localStorage.setItem(AUTH_KEY, authBackup);
  if (sessBackup === null) sessionStorage.removeItem(SESSION_KEY); else sessionStorage.setItem(SESSION_KEY, sessBackup);
  if (sessBackup === '1') hideLogin(); else showLogin();
  // login pelanggan dites sebelum bagian admin, jadi data pelanggan uji sudah dibersihkan

  // ---------- Kembalikan data asli ----------
  KEYS.forEach(k => {
    if (snapshot[k] === null) localStorage.removeItem(k);
    else localStorage.setItem(k, snapshot[k]);
  });
  window.confirm = originalConfirm;

  const gagal = results.filter(r => !r.ok);
  console.log(`\n===== HASIL: ${results.length - gagal.length}/${results.length} lulus =====`);
  if (gagal.length) console.table(gagal);
  console.log('Data asli sudah dikembalikan. Refresh halaman (F5) untuk memuat ulang tampilan.');
  window.__testResults = results;
  return results;
})();
