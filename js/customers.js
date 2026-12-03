// Pelanggan, utang, dan tombol WhatsApp admin
// (Bagian dari Anjani Market, dimuat berurutan oleh index.html)

// ===== CUSTOMERS =====
function renderCustomers() {
    const list = document.getElementById('customerList');
    if (customers.length === 0) {
        list.innerHTML = '<p class="empty-state">Belum ada data pelanggan</p>';
        return;
    }

    list.innerHTML = customers.map(c => {
        const custTx = transactions.filter(t => t.customerId === c.id);
        const totalSpent = custTx.reduce((sum, t) => sum + t.total, 0);
        const debt = getCustomerDebt(c.id);
        return `
            <div class="customer-card">
                <h4>👤 ${esc(c.name)}</h4>
                <div class="phone">📱 ${esc(c.phone)}</div>
                <div class="stats">
                    ${custTx.length} transaksi • ${formatRupiah(totalSpent)}
                </div>
                ${debt > 0 ? `<div class="debt-badge">🧾 Utang: ${formatRupiah(debt)}</div>` : ''}
                <div class="customer-actions">
                    ${debt > 0 ? `<button class="btn btn-success btn-sm" onclick="openPaymentModal(${parseInt(c.id) || 0})">💰 Bayar Utang</button>` : ''}
                    <button class="btn btn-secondary btn-sm" onclick="openCustomerHistory(${parseInt(c.id) || 0})">📋 Riwayat</button>
                    <button class="btn btn-secondary btn-sm" onclick="openCustomerEdit(${parseInt(c.id) || 0})">✏️ Edit</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteCustomer(${parseInt(c.id) || 0})">🗑️ Hapus</button>
                </div>
            </div>
        `;
    }).join('');
}

function openPaymentModal(id) {
    const c = customers.find(x => x.id === id);
    if (!c) return;
    const debt = getCustomerDebt(id);
    if (debt <= 0) {
        showToast('Pelanggan ini tidak punya utang 👍');
        return;
    }
    document.getElementById('paymentCustomerId').value = id;
    document.getElementById('paymentCustomerName').value = c.name;
    document.getElementById('paymentDebtInfo').innerHTML =
        `Sisa utang saat ini: <strong>${formatRupiah(debt)}</strong>`;
    document.getElementById('paymentAmount').value = '';
    document.getElementById('paymentAmount').max = debt;
    document.getElementById('paymentNote').value = '';
    document.getElementById('paymentModal').classList.remove('hidden');
}

function closePaymentModal() {
    document.getElementById('paymentModal').classList.add('hidden');
}

function saveCustomerPayment(e) {
    e.preventDefault();
    const id = parseInt(document.getElementById('paymentCustomerId').value);
    const amount = parseInt(document.getElementById('paymentAmount').value) || 0;
    const note = document.getElementById('paymentNote').value.trim();
    const debt = getCustomerDebt(id);

    if (amount <= 0) {
        showToast('Jumlah bayar tidak valid', 'error');
        return;
    }
    if (amount > debt) {
        showToast(`Melebihi sisa utang (${formatRupiah(debt)})`, 'error');
        return;
    }

    customerPayments.unshift({
        id: Date.now(),
        customerId: id,
        amount,
        note,
        date: new Date().toISOString()
    });
    DB.set('anjani_customer_payments', customerPayments);
    closePaymentModal();
    renderCustomers();
    renderSaleCustomerOptions();
    showToast(`Pembayaran ${formatRupiah(amount)} tersimpan. Sisa utang ${formatRupiah(getCustomerDebt(id))} 💰`);
}

function openCustomerHistory(id) {
    const c = customers.find(x => x.id === id);
    if (!c) return;

    const custTx = transactions.filter(t => t.customerId === id);
    const payments = customerPayments.filter(p => p.customerId === id);
    const totalSpent = custTx.reduce((sum, t) => sum + t.total, 0);
    const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);

    document.getElementById('customerHistoryHead').innerHTML = `
        <div class="history-name">👤 ${esc(c.name)}</div>
        <div class="history-meta">📱 ${esc(c.phone)}</div>
        <div class="history-meta">${custTx.length} transaksi • belanja ${formatRupiah(totalSpent)}</div>
        <div class="history-meta">Sudah dibayar: ${formatRupiah(totalPaid)}</div>
        <div class="debt-badge">🧾 Sisa utang: ${formatRupiah(getCustomerDebt(id))}</div>
    `;

    const items = [
        ...custTx.map(t => ({
            date: t.date,
            kind: 'trx',
            title: t.items.map(i => `${esc(i.name)} ×${i.qty}`).join(', '),
            amount: t.total,
            badge: (t.method === 'utang' ? 'Utang' : 'Tunai') + (t.discount > 0 ? ` • diskon ${formatRupiah(t.discount)}` : '')
        })),
        ...payments.map(p => ({
            date: p.date,
            kind: 'pay',
            title: p.note ? esc(p.note) : 'Pembayaran utang',
            amount: p.amount,
            badge: 'Dibayar'
        }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date));

    const list = document.getElementById('customerHistoryList');
    list.innerHTML = items.length === 0
        ? '<p class="empty-state">Belum ada aktivitas</p>'
        : items.map(i => `
            <div class="history-item ${i.kind}">
                <div class="history-info">
                    <div class="history-title">${i.title}</div>
                    <div class="history-date">${formatDate(i.date)} • <span class="history-badge ${i.kind}">${i.badge}</span></div>
                </div>
                <div class="history-amount ${i.kind === 'pay' ? 'amount-in' : ''}">
                    ${i.kind === 'pay' ? '-' : ''}${formatRupiah(i.amount)}
                </div>
            </div>
        `).join('');

    document.getElementById('customerHistoryModal').classList.remove('hidden');
}

function closeCustomerHistory() {
    document.getElementById('customerHistoryModal').classList.add('hidden');
}

function openCustomerModal() {
    editingCustomerId = null;
    document.getElementById('customerModalTitle').textContent = 'Tambah Pelanggan';
    document.getElementById('customerName').value = '';
    document.getElementById('customerPhone').value = '';
    document.getElementById('customerPass').value = '';
    document.getElementById('customerPassHint').textContent = 'Jika diisi, pelanggan bisa masuk memakai nomor HP + kata sandi ini untuk melihat utang dan riwayat belanjanya.';
    document.getElementById('customerModal').classList.remove('hidden');
}

function closeCustomerModal() {
    editingCustomerId = null;
    document.getElementById('customerModalTitle').textContent = 'Tambah Pelanggan';
    document.getElementById('customerModal').classList.add('hidden');
}

let editingCustomerId = null;

function openCustomerEdit(id) {
    const c = customers.find(x => x.id === id);
    if (!c) return;
    editingCustomerId = id;
    document.getElementById('customerModalTitle').textContent = 'Edit Pelanggan';
    document.getElementById('customerName').value = c.name;
    document.getElementById('customerPhone').value = c.phone;
    document.getElementById('customerPass').value = '';
    document.getElementById('customerPassHint').textContent = c.hash
        ? 'Akun login aktif. Kosongkan jika tidak ingin mengganti kata sandi.'
        : 'Jika diisi, pelanggan bisa masuk memakai nomor HP + kata sandi ini untuk melihat utang dan riwayat belanjanya.';
    document.getElementById('customerModal').classList.remove('hidden');
}

// Nomor HP dibandingkan hanya dari angkanya, 0812... dan +62812... dianggap sama
function normPhone(v) {
    let d = String(v || '').replace(/\D/g, '');
    if (d.indexOf('62') === 0) d = '0' + d.slice(2);
    return d;
}

async function saveCustomer(e) {
    e.preventDefault();
    const name = document.getElementById('customerName').value.trim();
    const phone = document.getElementById('customerPhone').value.trim();
    const pass = document.getElementById('customerPass').value;
    if (!name) { showToast('Nama pelanggan wajib diisi', 'error'); return; }
    let cred = null; // { salt, hash } bila admin mengisi kata sandi
    if (pass) {
        if (pass.length < 4) { showToast('Kata sandi pelanggan minimal 4 karakter', 'error'); return; }
        if (!normPhone(phone)) { showToast('Nomor HP wajib diisi agar pelanggan bisa login', 'error'); return; }
        const dupe = customers.find(x => x.hash && x.id !== editingCustomerId && normPhone(x.phone) === normPhone(phone));
        if (dupe) { showToast('Nomor HP ini sudah dipakai akun pelanggan lain', 'error'); return; }
        const salt = randomSalt();
        cred = { salt, hash: await hashPassword(salt, pass) };
    }
    if (editingCustomerId !== null) {
        const c = customers.find(x => x.id === editingCustomerId);
        if (c) { c.name = name; c.phone = phone; if (cred) { c.salt = cred.salt; c.hash = cred.hash; } }
        DB.set('anjani_customers', customers);
        closeCustomerModal();
        renderCustomers();
        renderSaleCustomerOptions();
        showToast('Data pelanggan diperbarui');
        return;
    }
    const newId = Date.now();
    customers.push(Object.assign({ id: newId, name, phone }, cred || {}));
    DB.set('anjani_customers', customers);
    closeCustomerModal();
    renderCustomers();
    renderSaleCustomerOptions();
    const sel = document.getElementById('saleCustomer');
    if (sel) sel.value = String(newId);
    showToast('Pelanggan ditambahkan');
    document.getElementById('customerName').value = '';
    document.getElementById('customerPhone').value = '';
    document.getElementById('customerPass').value = '';
}

function deleteCustomer(id) {
    if (!confirm('Hapus pelanggan ini?')) return;
    const hasDebt = getCustomerDebt(id) > 0;
    if (hasDebt && !confirm('Pelanggan ini masih punya utang, tetap hapus? Riwayat utangnya ikut hilang.')) return;
    customers = customers.filter(c => c.id !== id);
    customerPayments = customerPayments.filter(p => p.customerId !== id);
    orders = orders.filter(o => o.customerId !== id);
    DB.set('anjani_orders', orders);
    DB.set('anjani_customers', customers);
    DB.set('anjani_customer_payments', customerPayments);
    renderCustomers();
    renderSaleCustomerOptions();
}

// ===== WHATSAPP ADMIN =====
const WA_NUMBER = '6282328513831'; // 082328513831 -> format internasional

function waLink(text) {
    const msg = (text || 'Halo kak, saya mau tanya-tanya dulu boleh?').trim();
    return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg);
}

function openWhatsApp(text) {
    window.open(waLink(text), '_blank', 'noopener,noreferrer');
}

function toggleWaPanel(force) {
    const panel = document.getElementById('waPanel');
    const fab = document.getElementById('waFab');
    if (!panel || !fab) return;
    const open = typeof force === 'boolean' ? force : panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !open);
    fab.classList.toggle('is-open', open);
    fab.setAttribute('aria-expanded', String(open));
    if (open) {
        const input = document.getElementById('waCustomText');
        if (input) input.value = '';
    }
}

function sendWaCustom(e) {
    e.preventDefault();
    const input = document.getElementById('waCustomText');
    const text = input ? input.value.trim() : '';
    if (!text) {
        showToast('Tulis pertanyaan dulu ya', 'error');
        if (input) input.focus();
        return;
    }
    openWhatsApp(text);
    input.value = '';
    toggleWaPanel(false);
}

document.querySelectorAll('[data-wa-msg]').forEach(el => {
    el.setAttribute('href', waLink(el.dataset.waMsg));
    el.addEventListener('click', () => toggleWaPanel(false));
});

const waFabEl = document.getElementById('waFab');
if (waFabEl) waFabEl.addEventListener('click', () => toggleWaPanel());

document.addEventListener('click', (e) => {
    const panel = document.getElementById('waPanel');
    const fab = document.getElementById('waFab');
    if (!panel || panel.classList.contains('hidden')) return;
    if (panel.contains(e.target) || (fab && fab.contains(e.target))) return;
    toggleWaPanel(false);
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') toggleWaPanel(false);
});
