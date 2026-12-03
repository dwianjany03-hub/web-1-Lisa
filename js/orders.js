// Pesanan dari pelanggan: pelanggan memesan lewat portal, admin menerima / menolak
// (Bagian dari Anjani Market, dimuat berurutan oleh index.html)

// ===== PESANAN =====
// Alur: pelanggan memesan + memilih metode bayar → admin menerima (stok dikurangi)
// → pelanggan membayar (transfer/QRIS kirim bukti, COD bayar di tempat) → admin "Tandai Lunas"
// → pesanan tercatat sebagai transaksi tunai. Pesanan TIDAK bisa berupa utang: harus dibayar,
// dan pelanggan yang masih punya utang lama harus melunasinya dulu sebelum memesan.
const PAY_METHODS = {
    cod: 'Bayar di tempat (COD)',
    transfer: 'Transfer bank',
    qris: 'QRIS'
};
const PAY_INFO_KEY = 'anjani_pay_info';

function orderTotal(items) {
    return items.reduce((sum, i) => sum + i.price * i.qty, 0);
}

function pendingOrderCount() {
    // butuh tindakan admin: pesanan baru atau bukti pembayaran yang belum diperiksa
    return orders.filter(o => o.status === 'baru' || (o.status === 'diterima' && o.payStatus === 'menunggu')).length;
}

function orderState(o) {
    if (o.status === 'baru') return { label: 'Menunggu konfirmasi', cls: 'trx' };
    if (o.status === 'ditolak') return { label: 'Ditolak', cls: 'trx' };
    if (o.status === 'dibatalkan') return { label: 'Dibatalkan', cls: 'trx' };
    if (o.payStatus === 'lunas') return { label: 'Selesai (lunas)', cls: 'pay' };
    if (o.payStatus === 'utang') return { label: 'Diterima (kasbon)', cls: 'pay' };
    if (o.payStatus === 'menunggu') return { label: 'Bukti bayar dikirim', cls: 'trx' };
    return { label: 'Menunggu pembayaran', cls: 'trx' };
}

function updateOrderBadge() {
    const badge = document.getElementById('orderBadge');
    if (!badge) return;
    const n = pendingOrderCount();
    badge.textContent = n > 99 ? '99+' : String(n);
    badge.classList.toggle('hidden', n === 0);
}

// ----- Info pembayaran toko (diisi admin di Setelan) -----
function getPayInfo() {
    const v = DB.get(PAY_INFO_KEY, {});
    return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
}

function loadPayInfoForm() {
    const i = getPayInfo();
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
    set('payBank', i.bank); set('payNoRek', i.noRek); set('payAtasNama', i.atasNama); set('payQris', i.qris);
}

function savePayInfo(e) {
    e.preventDefault();
    const get = id => document.getElementById(id).value.trim().slice(0, 200);
    DB.set(PAY_INFO_KEY, { bank: get('payBank'), noRek: get('payNoRek'), atasNama: get('payAtasNama'), qris: get('payQris') });
    showToast('Info pembayaran disimpan');
}

function payInstructions(o) {
    const i = getPayInfo();
    if (o.payMethod === 'cod') return 'Bayar tunai ke penjual saat barang diterima.';
    if (o.payMethod === 'qris') return i.qris ? 'QRIS: ' + i.qris : 'Hubungi admin toko untuk kode QRIS.';
    if (i.bank || i.noRek) return 'Transfer ke ' + [i.bank, i.noRek, i.atasNama ? 'a.n. ' + i.atasNama : ''].filter(Boolean).join(' ');
    return 'Hubungi admin toko untuk nomor rekening.';
}

// ----- Sisi admin -----
function renderOrders() {
    const box = document.getElementById('orderList');
    if (!box) return;
    updateOrderBadge();
    const needsAction = o => o.status === 'baru' || (o.status === 'diterima' && (o.payStatus === 'belum' || o.payStatus === 'menunggu'));
    const sorted = orders.slice().sort((a, b) => {
        if (needsAction(a) !== needsAction(b)) return needsAction(a) ? -1 : 1;
        return new Date(b.date) - new Date(a.date);
    });
    if (sorted.length === 0) {
        box.innerHTML = '<p class="empty-state">Belum ada pesanan dari pelanggan</p>';
        return;
    }
    box.innerHTML = sorted.map(o => {
        const st = orderState(o);
        const id = Number(o.id) || 0;
        const canPay = o.status === 'diterima' && (o.payStatus === 'belum' || o.payStatus === 'menunggu');
        const canCancel = o.status === 'diterima' && o.payStatus !== 'lunas';
        return `
        <div class="card order-card">
            <div class="order-head">
                <div>
                    <div class="history-name">👤 ${esc(getCustomerName(o.customerId))}</div>
                    <div class="history-meta">${esc(formatDate(o.date))}</div>
                </div>
                <span class="history-badge ${st.cls}">${esc(st.label)}</span>
            </div>
            <ul class="order-items">
                ${o.items.map(i => `<li>${esc(i.name)} ×${Number(i.qty)} <span>${formatRupiah(i.price * i.qty)}</span></li>`).join('')}
            </ul>
            ${o.note ? `<div class="history-meta">📝 ${esc(o.note)}</div>` : ''}
            <div class="history-meta">💳 ${esc(PAY_METHODS[o.payMethod] || PAY_METHODS.cod)}</div>
            ${o.payNote ? `<div class="history-meta">💬 ${esc(o.payNote)}</div>` : ''}
            ${o.proof ? `<img class="proof-img" src="${esc(o.proof)}" alt="Bukti pembayaran" title="Klik untuk memperbesar" onclick="this.classList.toggle('zoom')">` : ''}
            <div class="order-total">Total: ${formatRupiah(orderTotal(o.items))}</div>
            <div class="customer-actions">
                ${o.status === 'baru' ? `
                <button class="btn btn-primary btn-sm" onclick="acceptOrder(${id})">✅ Terima Pesanan</button>
                <button class="btn btn-danger btn-sm" onclick="rejectOrder(${id})">❌ Tolak</button>` : ''}
                ${canPay ? `<button class="btn btn-primary btn-sm" onclick="markOrderPaid(${id})">💰 Tandai Lunas</button>` : ''}
                ${canCancel ? `<button class="btn btn-danger btn-sm" onclick="cancelOrder(${id})">↩️ Batalkan</button>` : ''}
            </div>
        </div>`;
    }).join('');
}

function buildOrderTransaction(o, method) {
    const total = orderTotal(o.items);
    const items = o.items.map(i => {
        const p = products.find(x => x.id === i.productId);
        return {
            productId: i.productId, name: i.name, price: i.price, buyPrice: p ? p.buyPrice : 0,
            image: p ? (p.image || '') : '', category: p ? p.category : '', qty: i.qty
        };
    });
    const tunai = method === 'tunai';
    return {
        id: Date.now(), items, subtotal: total, discount: 0, total,
        paid: tunai ? total : 0, change: 0, debt: tunai ? 0 : total,
        customerId: o.customerId, method, orderId: o.id, date: new Date().toISOString()
    };
}

function saveOrderState() {
    DB.set('anjani_products', products);
    DB.set('anjani_transactions', transactions);
    DB.set('anjani_orders', orders);
    renderOrders();
}

// Terima pesanan: stok dikurangi, lalu menunggu pembayaran (tidak ada opsi utang)
function acceptOrder(id) {
    if (!isLoggedIn()) { showToast('Hanya admin yang bisa memproses pesanan', 'error'); return false; }
    const o = orders.find(x => x.id === id);
    if (!o || o.status !== 'baru') return false;
    const short = o.items.find(i => {
        const p = products.find(x => x.id === i.productId);
        return !p || i.qty > p.stock;
    });
    if (short) {
        showToast(`Stok ${short.name} tidak mencukupi untuk pesanan ini`, 'error');
        return false;
    }
    o.items.forEach(i => { products.find(x => x.id === i.productId).stock -= i.qty; });
    o.status = 'diterima';
    o.payStatus = 'belum';
    saveOrderState();
    showToast('Pesanan diterima, menunggu pembayaran ✅');
    return true;
}

// Pembayaran sudah diterima admin → dicatat sebagai transaksi tunai
function markOrderPaid(id) {
    if (!isLoggedIn()) { showToast('Hanya admin yang bisa memproses pesanan', 'error'); return false; }
    const o = orders.find(x => x.id === id);
    if (!o || o.status !== 'diterima' || (o.payStatus !== 'belum' && o.payStatus !== 'menunggu')) return false;
    const t = buildOrderTransaction(o, 'tunai');
    transactions.unshift(t);
    o.transactionId = t.id;
    o.payStatus = 'lunas';
    o.paidAt = new Date().toISOString();
    saveOrderState();
    showToast(`Pembayaran ${formatRupiah(t.total)} tercatat, pesanan selesai 💰`);
    return true;
}

function rejectOrder(id) {
    if (!isLoggedIn()) { showToast('Hanya admin yang bisa memproses pesanan', 'error'); return false; }
    const o = orders.find(x => x.id === id);
    if (!o || o.status !== 'baru') return false;
    if (!confirm('Tolak pesanan ini?')) return false;
    o.status = 'ditolak';
    saveOrderState();
    showToast('Pesanan ditolak');
    return true;
}

// Batalkan pesanan yang sudah diterima tapi belum lunas: stok kembali, utang (jika ada) dihapus
function cancelOrder(id) {
    if (!isLoggedIn()) { showToast('Hanya admin yang bisa memproses pesanan', 'error'); return false; }
    const o = orders.find(x => x.id === id);
    if (!o || o.status !== 'diterima' || o.payStatus === 'lunas') return false;
    if (!confirm('Batalkan pesanan ini? Stok akan dikembalikan.')) return false;
    o.items.forEach(i => {
        const p = products.find(x => x.id === i.productId);
        if (p) p.stock += i.qty;
    });
    if (o.transactionId) transactions = transactions.filter(t => t.id !== o.transactionId);
    o.status = 'dibatalkan';
    o.payStatus = 'belum';
    saveOrderState();
    renderCustomers();
    showToast('Pesanan dibatalkan, stok dikembalikan');
    return true;
}

// ----- Sisi pelanggan (portal) -----
let portalCart = {}; // productId -> jumlah

function portalQty(productId, delta) {
    const p = products.find(x => x.id === productId);
    if (!p) return;
    const now = portalCart[productId] || 0;
    const next = Math.max(0, Math.min(now + delta, Math.max(0, Number(p.stock) || 0)));
    if (delta > 0 && next === now) showToast('Stok tidak mencukupi', 'error');
    if (next === 0) delete portalCart[productId]; else portalCart[productId] = next;
    renderPortalCatalog();
    renderPortalOrder();
}

function renderPortalOrder() {
    const box = document.getElementById('portalOrderBox');
    if (!box) return;
    const lines = Object.keys(portalCart).map(k => {
        const p = products.find(x => x.id === Number(k));
        return p ? { p, qty: portalCart[k] } : null;
    }).filter(Boolean);
    const total = lines.reduce((sum, l) => sum + l.p.sellPrice * l.qty, 0);
    document.getElementById('portalOrderItems').innerHTML = lines.length === 0
        ? '<p class="empty-state">Pilih produk dari katalog di bawah untuk memesan</p>'
        : '<ul class="order-items">' + lines.map(l =>
            `<li>${esc(l.p.name)} ×${l.qty} <span>${formatRupiah(l.p.sellPrice * l.qty)}</span></li>`).join('') + '</ul>';
    document.getElementById('portalOrderTotal').textContent = formatRupiah(total);
    document.getElementById('portalOrderSubmit').disabled = lines.length === 0;
}

function renderPortalMyOrders() {
    const id = getCustomerSession();
    const box = document.getElementById('portalMyOrders');
    if (!box) return;
    const mine = orders.filter(o => o.customerId === id).sort((a, b) => new Date(b.date) - new Date(a.date));
    box.innerHTML = mine.length === 0
        ? '<p class="empty-state">Belum ada pesanan</p>'
        : mine.map(o => {
            const st = orderState(o);
            const oid = Number(o.id) || 0;
            const needsProof = o.status === 'diterima' && (o.payMethod === 'transfer' || o.payMethod === 'qris')
                && (o.payStatus === 'belum' || o.payStatus === 'menunggu');
            const showHow = o.status === 'diterima' && (o.payStatus === 'belum' || o.payStatus === 'menunggu');
            return `<div class="order-mine">
                <div class="history-item ${o.payStatus === 'lunas' || o.payStatus === 'utang' ? 'pay' : 'trx'}">
                    <div class="history-info">
                        <div class="history-title">${o.items.map(i => esc(i.name) + ' ×' + Number(i.qty)).join(', ')}</div>
                        <div class="history-date">${esc(formatDate(o.date))} • ${esc(PAY_METHODS[o.payMethod] || '')} • <span class="history-badge ${st.cls}">${esc(st.label)}</span></div>
                    </div>
                    <div class="history-amount">${formatRupiah(orderTotal(o.items))}</div>
                </div>
                ${showHow ? `<div class="pay-box">
                    <div class="pay-how">💳 ${esc(payInstructions(o))}</div>
                    ${needsProof ? `
                    <label class="form-label" for="proof-${oid}">Bukti pembayaran (foto/screenshot)</label>
                    <input type="file" id="proof-${oid}" accept="image/*">
                    <input type="text" id="proofNote-${oid}" maxlength="200" placeholder="Catatan (opsional), mis. atas nama pengirim">
                    <button type="button" class="btn btn-primary btn-sm" onclick="submitPayment(${oid})">📤 Kirim Bukti Pembayaran</button>
                    ${o.payStatus === 'menunggu' ? '<div class="history-meta">Bukti sudah dikirim, menunggu diperiksa admin. Kamu bisa mengirim ulang jika perlu.</div>' : ''}` : ''}
                </div>` : ''}
            </div>`;
        }).join('');
}

function submitOrder() {
    const cid = getCustomerSession();
    if (!cid || !customers.some(c => c.id === cid)) { showToast('Silakan masuk sebagai pelanggan dulu', 'error'); return false; }
    const debt = getCustomerDebt(cid);
    if (debt > 0) {
        showToast(`Lunasi utang ${formatRupiah(debt)} dulu sebelum memesan`, 'error');
        return false;
    }
    const items = [];
    for (const k of Object.keys(portalCart)) {
        const p = products.find(x => x.id === Number(k));
        const qty = Math.floor(Number(portalCart[k]));
        if (!p || !(qty > 0)) continue;
        if (qty > p.stock) { showToast(`Stok ${p.name} tidak mencukupi`, 'error'); return false; }
        items.push({ productId: p.id, name: p.name, price: p.sellPrice, qty });
    }
    if (items.length === 0) { showToast('Pilih minimal satu produk', 'error'); return false; }
    const noteEl = document.getElementById('portalNote');
    const methodEl = document.getElementById('portalPayMethod');
    const payMethod = methodEl && PAY_METHODS[methodEl.value] ? methodEl.value : 'cod';
    orders.unshift({
        id: Date.now(),
        customerId: cid,
        items,
        note: noteEl ? noteEl.value.trim().slice(0, 200) : '',
        status: 'baru',
        payMethod,
        payStatus: 'belum',
        date: new Date().toISOString()
    });
    if (DB.set('anjani_orders', orders) === false) { orders.shift(); return false; }
    portalCart = {};
    if (noteEl) noteEl.value = '';
    renderPortalCatalog();
    renderPortalOrder();
    renderPortalMyOrders();
    updateOrderBadge();
    showToast('Pesanan terkirim! Tunggu konfirmasi dari admin toko 🛒');
    return true;
}

// Pelanggan mengirim bukti transfer/QRIS. opts.proof (data URL) dipakai untuk pengujian.
async function submitPayment(id, opts) {
    opts = opts || {};
    const cid = getCustomerSession();
    const o = orders.find(x => x.id === id);
    if (!cid || !o || o.customerId !== cid) { showToast('Pesanan tidak ditemukan', 'error'); return false; }
    if (o.status !== 'diterima' || (o.payMethod !== 'transfer' && o.payMethod !== 'qris')
        || (o.payStatus !== 'belum' && o.payStatus !== 'menunggu')) {
        showToast('Pesanan ini tidak menunggu bukti pembayaran', 'error');
        return false;
    }
    let proof = opts.proof || '';
    if (!proof) {
        const input = document.getElementById('proof-' + id);
        const file = input && input.files && input.files[0];
        if (!file) { showToast('Pilih foto bukti pembayaran dulu', 'error'); return false; }
        try { proof = await compressImage(file, 900, 0.6); }
        catch (err) { showToast('Gagal membaca foto', 'error'); return false; }
    }
    if (typeof proof !== 'string' || proof.indexOf('data:image/') !== 0 || proof.length > 600000) {
        showToast('Foto tidak valid atau terlalu besar', 'error');
        return false;
    }
    const noteEl = document.getElementById('proofNote-' + id);
    const prev = { proof: o.proof, payNote: o.payNote, payStatus: o.payStatus };
    o.proof = proof;
    o.payNote = opts.note != null ? String(opts.note).slice(0, 200) : (noteEl ? noteEl.value.trim().slice(0, 200) : '');
    o.payStatus = 'menunggu';
    if (DB.set('anjani_orders', orders) === false) { Object.assign(o, prev); return false; }
    renderPortalMyOrders();
    updateOrderBadge();
    showToast('Bukti pembayaran terkirim 📤');
    return true;
}

updateOrderBadge();
