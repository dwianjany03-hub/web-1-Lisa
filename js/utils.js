// Sanitasi data, navigasi, dan fungsi bantu
// (Bagian dari Anjani Market, dimuat berurutan oleh index.html)

// ===== SANITASI DATA =====
// Data bisa rusak: file backup diedit manual, penyimpanan terpotong, atau versi lama.
function num(v, fallback = 0) {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
}

function cleanStr(v, fallback = '') {
    if (v == null) return fallback;
    return typeof v === 'string' ? v : String(v);
}

function cleanDate(v) {
    const d = new Date(v);
    return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function asList(v) {
    return Array.isArray(v) ? v : [];
}

function asObject(src) {
    return (src && typeof src === 'object' && !Array.isArray(src)) ? src : {};
}

function sanitizeCollections() {
    const pid = new Set();
    products = asList(products).map(asObject)
        .map((src, i) => {
            let id = Math.round(num(src.id, 0));
            if (!id || pid.has(id)) id = Date.now() + i;
            pid.add(id);
            return {
                id,
                name: cleanStr(src.name).trim(),
                category: cleanStr(src.category).trim() || 'Lainnya',
                buyPrice: Math.max(0, Math.round(num(src.buyPrice))),
                sellPrice: Math.max(0, Math.round(num(src.sellPrice))),
                stock: Math.max(0, Math.round(num(src.stock))),
                minStock: Math.max(0, Math.round(num(src.minStock, 5))),
                image: typeof src.image === 'string' ? src.image : ''
            };
        })
        .filter(p => p.name !== '');

    transactions = asList(transactions).map(asObject).map((src, i) => {
        const items = asList(src.items).map(asObject).map(it => ({
            productId: Math.round(num(it.productId, 0)),
            name: cleanStr(it.name).trim(),
            price: Math.max(0, Math.round(num(it.price))),
            buyPrice: Math.max(0, Math.round(num(it.buyPrice))),
            qty: Math.max(0, Math.round(num(it.qty, 0))),
            category: cleanStr(it.category),
            image: typeof it.image === 'string' ? it.image : ''
        })).filter(it => it.name !== '' && it.qty > 0);
        const subtotal = Math.max(0, Math.round(num(src.subtotal)));
        const total = Math.max(0, Math.round(num(src.total)));
        return {
            id: Math.round(num(src.id, Date.now() + i)),
            items,
            subtotal,
            discount: Math.max(0, Math.min(Math.round(num(src.discount)), subtotal || total)),
            total,
            paid: Math.max(0, Math.round(num(src.paid))),
            change: Math.max(0, Math.round(num(src.change))),
            debt: Math.max(0, Math.round(num(src.debt))),
            customerId: src.customerId ? Math.round(num(src.customerId, 0)) : null,
            method: src.method === 'utang' ? 'utang' : 'tunai',
            date: cleanDate(src.date)
        };
    });

    const cid = new Set();
    customers = asList(customers).map(asObject).map((src, i) => {
        let id = Math.round(num(src.id, 0));
        if (!id || cid.has(id)) id = Date.now() + i;
        cid.add(id);
        const c = { id, name: cleanStr(src.name).trim(), phone: cleanStr(src.phone).trim() };
        // Akun login pelanggan (opsional): hanya hash kata sandi, tidak pernah kata sandi polos
        if (cleanStr(src.hash) && cleanStr(src.salt)) { c.salt = cleanStr(src.salt); c.hash = cleanStr(src.hash); }
        return c;
    }).filter(c => c.name !== '');

    stockHistory = asList(stockHistory).map(asObject).map((src, i) => ({
        id: Math.round(num(src.id, Date.now() + i)),
        productId: Math.round(num(src.productId, 0)),
        productName: cleanStr(src.productName),
        type: src.type === 'keluar' ? 'keluar' : 'masuk',
        amount: Math.max(0, Math.round(num(src.amount))),
        note: cleanStr(src.note),
        date: cleanDate(src.date)
    })).filter(h => h.amount > 0);

    customerPayments = asList(customerPayments).map(asObject).map((src, i) => ({
        id: Math.round(num(src.id, Date.now() + i)),
        customerId: Math.round(num(src.customerId, 0)),
        amount: Math.max(0, Math.round(num(src.amount))),
        note: cleanStr(src.note),
        date: cleanDate(src.date)
    })).filter(p => p.amount > 0 && p.customerId > 0);

    const oid = new Set();
    orders = asList(orders).map(asObject).map((src, i) => {
        let id = Math.round(num(src.id, 0));
        if (!id || oid.has(id)) id = Date.now() + i;
        oid.add(id);
        return {
            id,
            customerId: Math.round(num(src.customerId, 0)),
            items: asList(src.items).map(asObject).map(it => ({
                productId: Math.round(num(it.productId, 0)),
                name: cleanStr(it.name),
                price: Math.max(0, num(it.price)),
                qty: Math.max(0, Math.round(num(it.qty)))
            })).filter(it => it.qty > 0 && it.productId > 0),
            note: cleanStr(src.note).slice(0, 200),
            status: ['baru', 'diterima', 'ditolak', 'dibatalkan'].indexOf(src.status) >= 0 ? src.status : 'baru',
            payMethod: ['cod', 'transfer', 'qris'].indexOf(src.payMethod) >= 0 ? src.payMethod : 'cod',
            payStatus: ['belum', 'menunggu', 'lunas', 'utang'].indexOf(src.payStatus) >= 0 ? src.payStatus : 'belum',
            payNote: cleanStr(src.payNote).slice(0, 200),
            proof: (typeof src.proof === 'string' && src.proof.indexOf('data:image/') === 0 && src.proof.length <= 600000) ? src.proof : '',
            transactionId: Math.round(num(src.transactionId, 0)),
            paidAt: src.paidAt ? cleanDate(src.paidAt) : '',
            date: cleanDate(src.date)
        };
    }).filter(o => o.customerId > 0 && o.items.length > 0);
}

function collectionByKey(key) {
    if (key === 'anjani_products') return products;
    if (key === 'anjani_stock_history') return stockHistory;
    if (key === 'anjani_transactions') return transactions;
    if (key === 'anjani_customers') return customers;
    if (key === 'anjani_customer_payments') return customerPayments;
    if (key === 'anjani_orders') return orders;
    return [];
}

// ===== NAVIGATION =====
document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById('page-' + tab.dataset.page).classList.add('active');
        renderCurrentPage(tab.dataset.page);
    });
});

function renderCurrentPage(page) {
    if (page === 'dashboard') renderDashboard();
    else if (page === 'produk') renderProducts();
    else if (page === 'stok') renderStockHistory();
    else if (page === 'penjualan') renderSalesProducts();
    else if (page === 'pesanan') renderOrders();
    else if (page === 'laporan') renderReport();
    else if (page === 'pelanggan') renderCustomers();
    else if (page === 'setelan') renderSettings();
}

function refreshActivePage() {
    const active = document.querySelector('.nav-tab.active');
    renderCurrentPage(active ? active.dataset.page : 'dashboard');
}

// ===== UTILS =====
function formatRupiah(num) {
    return 'Rp ' + (num || 0).toLocaleString('id-ID');
}

function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, c => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
}

function getCustomerName(id) {
    if (!id) return 'Pelanggan Umum';
    const c = customers.find(x => x.id === id);
    return c ? c.name : 'Pelanggan Umum';
}

function getCustomerDebt(custId) {
    const owed = transactions
        .filter(t => t.customerId === custId && t.method === 'utang')
        .reduce((sum, t) => sum + (t.total - (t.paid || 0)), 0);
    const paid = customerPayments
        .filter(p => p.customerId === custId)
        .reduce((sum, p) => sum + p.amount, 0);
    return Math.max(0, owed - paid);
}

function getTotalDebt() {
    return customers.reduce((sum, c) => sum + getCustomerDebt(c.id), 0);
}

function getCartTotals() {
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const input = parseInt(document.getElementById('saleDiscount').value) || 0;
    const type = document.getElementById('saleDiscountType').value;
    let discount = type === 'percent'
        ? Math.round(subtotal * Math.min(input, 100) / 100)
        : input;
    discount = Math.max(0, Math.min(discount, subtotal));
    const paid = parseInt(document.getElementById('salePaid').value) || 0;
    return { subtotal, discount, total: subtotal - discount, paid };
}

function renderSaleCustomerOptions() {
    const select = document.getElementById('saleCustomer');
    if (!select) return;
    const current = select.value;
    select.innerHTML = '<option value="">Pelanggan Umum</option>' +
        customers.map(c => {
            const debt = getCustomerDebt(c.id);
            const suffix = debt > 0 ? ` — utang ${formatRupiah(debt)}` : '';
            return `<option value="${parseInt(c.id) || 0}">${esc(c.name)}${suffix}</option>`;
        }).join('');
    if (current) select.value = current;
}

let toastTimer = null;
function showToast(msg, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.className = 'toast ' + type;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add('hidden'), 2500);
}

function getCategoryEmoji(cat) {
    const map = {
        'Sembako': '🌾',
        'Minuman': '🥤',
        'Makanan Ringan': '🍿',
        'Mie Instan': '🍜',
        'Kebutuhan Rumah': '🧴',
        'Lainnya': '📦'
    };
    return map[cat] || '📦';
}

function imgFallback(el) {
    el.style.display = 'none';
}

function safeAttr(value) {
    return String(value).replace(/"/g, '&quot;');
}

function productPhotoHtml(item, extraClass = '') {
    const emoji = getCategoryEmoji(item.category);
    const src = safeAttr(resolveImage(item.image));
    const photo = src
        ? `<img src="${src}" alt="" loading="lazy" onerror="imgFallback(this)">`
        : '';
    return `<div class="product-photo ${extraClass}">${photo}<span class="thumb-emoji">${emoji}</span></div>`;
}

function compressImage(file, maxSize = IMG_MAX_SIZE, quality = IMG_QUALITY) {
    return new Promise((resolve, reject) => {
        if (!file || !file.type.startsWith('image/')) {
            reject(new Error('File harus berupa gambar'));
            return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Gagal membaca file'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('Gambar tidak bisa diproses'));
            img.onload = () => {
                const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(img.width * scale));
                canvas.height = Math.max(1, Math.round(img.height * scale));
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

function renderPhotoPreview() {
    const wrap = document.getElementById('photoPreview');
    const photo = pendingImage
        ? `<img src="${safeAttr(pendingImage)}" alt="Preview foto produk" onerror="imgFallback(this)">`
        : '';
    wrap.innerHTML = `${photo}<span class="thumb-emoji">📷</span>`;
}

async function handlePhotoPick(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
        pendingImage = await compressImage(file);
        document.getElementById('productImageUrl').value = '';
        renderPhotoPreview();
        showToast('Foto siap disimpan');
    } catch (err) {
        showToast(err.message || 'Gagal memproses foto', 'error');
    }
}

function usePhotoUrl() {
    const url = document.getElementById('productImageUrl').value.trim();
    if (url) {
        pendingImage = url;
        renderPhotoPreview();
    }
}

function clearPendingImage() {
    pendingImage = '';
    document.getElementById('productImageUrl').value = '';
    renderPhotoPreview();
}
