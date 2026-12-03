// ===== LOGIN ADMIN =====
// Catatan: aplikasi ini web statis (tanpa server), jadi login hanya pengaman
// ringan di sisi browser untuk membatasi akses ke tampilan toko, bukan keamanan tingkat server.
// Kata sandi tidak disimpan polos, melainkan di-hash (SHA-256 + salt) di localStorage.
const AUTH_KEY = 'anjani_admin';
const SESSION_KEY = 'anjani_session';
const DEFAULT_ADMIN = { user: 'admin', pass: 'admin123' };
const MAX_ATTEMPTS = 5;
const LOCK_SECONDS = 30;
let loginRole = 'admin';
let failedAttempts = 0;
let lockUntil = 0;

function randomSalt() {
    const arr = new Uint8Array(12);
    (window.crypto || window.msCrypto).getRandomValues(arr);
    return Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(salt, password) {
    const text = salt + ':' + password;
    if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
    }
    // Cadangan sederhana bila crypto.subtle tidak tersedia (mis. HTTP non-localhost)
    let h = 5381;
    for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
    return 'x' + h.toString(16);
}

function getAdmin() {
    try { return JSON.parse(localStorage.getItem(AUTH_KEY)); } catch (err) { return null; }
}
function saveAdmin(rec) {
    try { localStorage.setItem(AUTH_KEY, JSON.stringify(rec)); return true; } catch (err) { return false; }
}

async function ensureAdmin() {
    let rec = getAdmin();
    if (!rec || !rec.hash || !rec.salt) {
        const salt = randomSalt();
        rec = { user: DEFAULT_ADMIN.user, salt, hash: await hashPassword(salt, DEFAULT_ADMIN.pass), isDefault: true };
        saveAdmin(rec);
    }
    return rec;
}

function getSession() {
    try { return sessionStorage.getItem(SESSION_KEY) || ''; } catch (err) { return ''; }
}
// true bila yang sedang login adalah admin
function isLoggedIn() { return getSession() === '1'; }
// id pelanggan bila yang login adalah pelanggan, selain itu null
function getCustomerSession() {
    const v = getSession();
    return v.indexOf('c:') === 0 ? parseInt(v.slice(2)) || null : null;
}

function setLoginRole(role) {
    loginRole = role === 'customer' ? 'customer' : 'admin';
    const isCust = loginRole === 'customer';
    document.getElementById('tabAdmin').classList.toggle('active', !isCust);
    document.getElementById('tabCustomer').classList.toggle('active', isCust);
    document.getElementById('tabAdmin').setAttribute('aria-selected', String(!isCust));
    document.getElementById('tabCustomer').setAttribute('aria-selected', String(isCust));
    document.getElementById('loginSub').textContent = isCust
        ? 'Masuk untuk melihat utang dan riwayat belanja Anda'
        : 'Masuk sebagai admin untuk mengelola toko';
    document.getElementById('loginUserLabel').textContent = isCust ? 'Nomor HP' : 'Username';
    document.getElementById('loginUser').type = isCust ? 'tel' : 'text';
    document.getElementById('loginUser').value = '';
    document.getElementById('loginPass').value = '';
    document.getElementById('loginError').textContent = '';
    const rec = getAdmin();
    document.getElementById('loginHint').classList.toggle('hidden', isCust || !(rec && rec.isDefault));
    document.getElementById('loginHintCustomer').classList.toggle('hidden', !isCust);
}

function showLogin(message) {
    document.getElementById('loginScreen').classList.remove('hidden');
    document.getElementById('btnLogout').classList.add('hidden');
    document.getElementById('customerPortal').classList.add('hidden');
    document.body.classList.remove('role-customer');
    const err = document.getElementById('loginError');
    err.textContent = message || '';
    const rec = getAdmin();
    document.getElementById('loginHint').classList.toggle('hidden', loginRole === 'customer' || !(rec && rec.isDefault));
    document.getElementById('loginHintCustomer').classList.toggle('hidden', loginRole !== 'customer');
    setTimeout(() => document.getElementById('loginPass').focus(), 50);
}

function hideLogin() {
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('customerPortal').classList.add('hidden');
    document.body.classList.remove('role-customer');
    document.getElementById('btnLogout').classList.remove('hidden');
    document.getElementById('loginPass').value = '';
}

async function handleLogin(e) {
    e.preventDefault();
    const err = document.getElementById('loginError');
    const now = Date.now();
    if (now < lockUntil) {
        err.textContent = 'Terlalu banyak percobaan. Coba lagi dalam ' + Math.ceil((lockUntil - now) / 1000) + ' detik.';
        return;
    }
    const user = document.getElementById('loginUser').value.trim();
    const pass = document.getElementById('loginPass').value;
    let ok = false, rec = null, cust = null;
    if (loginRole === 'customer') {
        cust = customers.find(c => c.hash && normPhone(c.phone) === normPhone(user)) || null;
        ok = !!cust && await hashPassword(cust.salt, pass) === cust.hash;
    } else {
        rec = await ensureAdmin();
        ok = user === rec.user && await hashPassword(rec.salt, pass) === rec.hash;
    }
    if (ok && cust) {
        failedAttempts = 0;
        try { sessionStorage.setItem(SESSION_KEY, 'c:' + cust.id); } catch (er) { /* abaikan */ }
        showCustomerPortal(cust.id);
        return;
    }
    if (ok) {
        failedAttempts = 0;
        try { sessionStorage.setItem(SESSION_KEY, '1'); } catch (er) { /* abaikan */ }
        hideLogin();
        showToast('Selamat datang, ' + rec.user + '!');
        if (rec.isDefault) showToast('Kata sandi masih bawaan. Ganti di menu Setelan.', 'error');
        return;
    }
    failedAttempts++;
    document.getElementById('loginPass').value = '';
    if (failedAttempts >= MAX_ATTEMPTS) {
        failedAttempts = 0;
        lockUntil = Date.now() + LOCK_SECONDS * 1000;
        err.textContent = 'Terlalu banyak percobaan. Tunggu ' + LOCK_SECONDS + ' detik.';
    } else {
        err.textContent = (loginRole === 'customer' ? 'Nomor HP atau kata sandi salah. Sisa percobaan: ' : 'Username atau kata sandi salah. Sisa percobaan: ') + (MAX_ATTEMPTS - failedAttempts);
    }
}

// ----- Portal pelanggan: hanya lihat data milik sendiri -----
function showCustomerPortal(id) {
    const c = customers.find(x => x.id === id);
    if (!c) { logout(); return; }
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('btnLogout').classList.add('hidden');
    document.body.classList.add('role-customer');
    document.getElementById('customerPortal').classList.remove('hidden');
    document.getElementById('portalName').textContent = 'Halo, ' + c.name + '!';
    const debt = getCustomerDebt(id);
    const debtEl = document.getElementById('portalDebt');
    debtEl.textContent = debt > 0 ? formatRupiah(debt) : 'Lunas 🎉';
    debtEl.classList.toggle('lunas', debt === 0);
    const myTx = transactions.filter(t => t.customerId === id);
    const spent = myTx.reduce((sum, t) => sum + t.total, 0);
    document.getElementById('portalSummary').textContent = myTx.length + ' transaksi • total belanja ' + formatRupiah(spent);
    const items = [
        ...myTx.map(t => ({
            date: t.date, kind: 'trx', amount: t.total,
            title: (t.items || []).map(i => esc(i.name) + ' ×' + i.qty).join(', '),
            badge: t.method === 'utang' ? 'Utang' : 'Tunai'
        })),
        ...customerPayments.filter(p => p.customerId === id).map(p => ({
            date: p.date, kind: 'pay', amount: p.amount,
            title: p.note ? esc(p.note) : 'Pembayaran utang', badge: 'Dibayar'
        }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date));
    document.getElementById('portalHistory').innerHTML = items.length === 0
        ? '<p class="empty-state">Belum ada aktivitas</p>'
        : items.map(i => `
            <div class="history-item ${i.kind}">
                <div class="history-info">
                    <div class="history-title">${i.title}</div>
                    <div class="history-date">${formatDate(i.date)} • <span class="history-badge ${i.kind}">${i.badge}</span></div>
                </div>
                <div class="history-amount ${i.kind === 'pay' ? 'amount-in' : ''}">${i.kind === 'pay' ? '-' : ''}${formatRupiah(i.amount)}</div>
            </div>`).join('');
    document.getElementById('portalSearch').value = '';
    portalCart = {};
    renderPortalCatalog();
    renderPortalOrder();
    renderPortalMyOrders();
}

function renderPortalCatalog() {
    const q = document.getElementById('portalSearch').value.trim().toLowerCase();
    const list = products.filter(p => !q || p.name.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q));
    document.getElementById('portalCatalog').innerHTML = list.length === 0
        ? '<p class="empty-state">Produk tidak ditemukan</p>'
        : list.map(p => {
            const src = resolveImage(p.image);
            return `<div class="portal-item">
                ${src ? `<img src="${esc(src)}" alt="${esc(p.name)}" loading="lazy">` : ''}
                <b>${esc(p.name)}</b>
                <div>${formatRupiah(p.sellPrice)}</div>
                <div class="${p.stock > 0 ? 'ok' : 'out'}">${p.stock > 0 ? 'Tersedia' : 'Stok habis'}</div>
                ${p.stock > 0 ? `<div class="qty-ctl">
                    <button type="button" aria-label="Kurangi ${esc(p.name)}" onclick="portalQty(${Number(p.id) || 0}, -1)">−</button>
                    <span>${portalCart[p.id] || 0}</span>
                    <button type="button" aria-label="Tambah ${esc(p.name)}" onclick="portalQty(${Number(p.id) || 0}, 1)">+</button>
                </div>` : ''}
            </div>`;
        }).join('');
}

function logout() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (err) { /* abaikan */ }
    setLoginRole('admin');
    showLogin('Anda sudah keluar.');
}

async function changeAdminPassword(e) {
    e.preventDefault();
    const oldPass = document.getElementById('oldPass').value;
    const newUser = document.getElementById('newUser').value.trim();
    const newPass = document.getElementById('newPass').value;
    const newPass2 = document.getElementById('newPass2').value;
    const rec = await ensureAdmin();
    if (await hashPassword(rec.salt, oldPass) !== rec.hash) { showToast('Kata sandi lama salah', 'error'); return; }
    if (!newUser) { showToast('Username tidak boleh kosong', 'error'); return; }
    if (newPass.length < 6) { showToast('Kata sandi baru minimal 6 karakter', 'error'); return; }
    if (newPass !== newPass2) { showToast('Konfirmasi kata sandi tidak sama', 'error'); return; }
    const salt = randomSalt();
    saveAdmin({ user: newUser, salt, hash: await hashPassword(salt, newPass), isDefault: false });
    e.target.reset();
    showToast('Akun admin diperbarui');
}

(async function initAuth() {
    await ensureAdmin();
    const cid = getCustomerSession();
    if (isLoggedIn()) hideLogin();
    else if (cid && customers.some(c => c.id === cid && c.hash)) showCustomerPortal(cid);
    else showLogin();
})();
