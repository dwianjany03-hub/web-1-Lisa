// Pesanan dari pelanggan: pelanggan memesan lewat portal, admin menerima / menolak
// (Bagian dari Anjani Market, dimuat berurutan oleh index.html)

// ===== PESANAN =====
const ORDER_STATUS = {
    baru: { label: 'Menunggu', cls: 'trx' },
    diterima: { label: 'Diterima', cls: 'pay' },
    ditolak: { label: 'Ditolak', cls: 'trx' }
};

function orderTotal(items) {
    return items.reduce((sum, i) => sum + i.price * i.qty, 0);
}

function pendingOrderCount() {
    return orders.filter(o => o.status === 'baru').length;
}

function updateOrderBadge() {
    const badge = document.getElementById('orderBadge');
    if (!badge) return;
    const n = pendingOrderCount();
    badge.textContent = n > 99 ? '99+' : String(n);
    badge.classList.toggle('hidden', n === 0);
}

// ----- Sisi admin -----
function renderOrders() {
    const box = document.getElementById('orderList');
    if (!box) return;
    updateOrderBadge();
    const sorted = orders.slice().sort((a, b) => {
        if ((a.status === 'baru') !== (b.status === 'baru')) return a.status === 'baru' ? -1 : 1;
        return new Date(b.date) - new Date(a.date);
    });
    if (sorted.length === 0) {
        box.innerHTML = '<p class="empty-state">Belum ada pesanan dari pelanggan</p>';
        return;
    }
    box.innerHTML = sorted.map(o => {
        const st = ORDER_STATUS[o.status] || ORDER_STATUS.baru;
        const id = Number(o.id) || 0;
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
            <div class="order-total">Total: ${formatRupiah(orderTotal(o.items))}</div>
            ${o.status === 'baru' ? `
            <div class="customer-actions">
                <button class="btn btn-primary btn-sm" onclick="acceptOrder(${id}, 'tunai')">✅ Terima (Tunai)</button>
                <button class="btn btn-secondary btn-sm" onclick="acceptOrder(${id}, 'utang')">🧾 Terima (Utang)</button>
                <button class="btn btn-danger btn-sm" onclick="rejectOrder(${id})">❌ Tolak</button>
            </div>` : ''}
        </div>`;
    }).join('');
}

// Terima pesanan: dicatat sebagai transaksi penjualan biasa dan stok dikurangi
function acceptOrder(id, method) {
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
    const total = orderTotal(o.items);
    const items = o.items.map(i => {
        const p = products.find(x => x.id === i.productId);
        p.stock -= i.qty;
        return {
            productId: p.id, name: p.name, price: i.price, buyPrice: p.buyPrice,
            image: p.image || '', category: p.category, qty: i.qty
        };
    });
    const tunai = method !== 'utang';
    transactions.unshift({
        id: Date.now(),
        items,
        subtotal: total,
        discount: 0,
        total,
        paid: tunai ? total : 0,
        change: 0,
        debt: tunai ? 0 : total,
        customerId: o.customerId,
        method: tunai ? 'tunai' : 'utang',
        orderId: o.id,
        date: new Date().toISOString()
    });
    o.status = 'diterima';
    DB.set('anjani_products', products);
    DB.set('anjani_transactions', transactions);
    DB.set('anjani_orders', orders);
    renderOrders();
    showToast(tunai ? 'Pesanan diterima (tunai) ✅' : 'Pesanan diterima, dicatat sebagai utang 🧾');
    return true;
}

function rejectOrder(id) {
    if (!isLoggedIn()) { showToast('Hanya admin yang bisa memproses pesanan', 'error'); return false; }
    const o = orders.find(x => x.id === id);
    if (!o || o.status !== 'baru') return false;
    if (!confirm('Tolak pesanan ini?')) return false;
    o.status = 'ditolak';
    DB.set('anjani_orders', orders);
    renderOrders();
    showToast('Pesanan ditolak');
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
            const st = ORDER_STATUS[o.status] || ORDER_STATUS.baru;
            return `<div class="history-item ${o.status === 'diterima' ? 'pay' : 'trx'}">
                <div class="history-info">
                    <div class="history-title">${o.items.map(i => esc(i.name) + ' ×' + Number(i.qty)).join(', ')}</div>
                    <div class="history-date">${esc(formatDate(o.date))} • <span class="history-badge ${st.cls}">${esc(st.label)}</span></div>
                </div>
                <div class="history-amount">${formatRupiah(orderTotal(o.items))}</div>
            </div>`;
        }).join('');
}

function submitOrder() {
    const cid = getCustomerSession();
    if (!cid || !customers.some(c => c.id === cid)) { showToast('Silakan masuk sebagai pelanggan dulu', 'error'); return false; }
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
    orders.unshift({
        id: Date.now(),
        customerId: cid,
        items,
        note: noteEl ? noteEl.value.trim().slice(0, 200) : '',
        status: 'baru',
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

updateOrderBadge();
