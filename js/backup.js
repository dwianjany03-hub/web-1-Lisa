// Backup, restore, ekspor CSV/Excel, dan setelan
// (Bagian dari Anjani Market, dimuat berurutan oleh index.html)

// ===== BACKUP / RESTORE =====
const BACKUP_VERSION = 1;
const DATA_KEYS = [
    'anjani_products',
    'anjani_stock_history',
    'anjani_transactions',
    'anjani_customers',
    'anjani_customer_payments',
    'anjani_orders'
];
let pendingRestore = null;

function buildBackup() {
    const data = {};
    DATA_KEYS.forEach(key => {
        const rows = DB.get(key, []);
        data[key] = key === 'anjani_products'
            ? rows.map(p => Object.assign({}, p, { image: p.image ? resolveImage(p.image) : '' }))
            : rows;
    });
    return { app: 'Anjani Market', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data };
}

function validateBackup(raw) {
    if (!raw || typeof raw !== 'object' || !raw.data || typeof raw.data !== 'object') return null;
    const data = raw.data;
    let known = 0;
    for (let i = 0; i < DATA_KEYS.length; i++) {
        const key = DATA_KEYS[i];
        if (Object.prototype.hasOwnProperty.call(data, key)) {
            if (!Array.isArray(data[key])) return null;
            known++;
        }
    }
    if (!known) return null;
    const count = key => (Array.isArray(data[key]) ? data[key].length : 0);
    return {
        products: count('anjani_products'),
        stock: count('anjani_stock_history'),
        transactions: count('anjani_transactions'),
        customers: count('anjani_customers'),
        payments: count('anjani_customer_payments'),
        orders: count('anjani_orders')
    };
}

function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function dateStamp() {
    return new Date().toISOString().slice(0, 10);
}

function exportBackup() {
    const json = JSON.stringify(buildBackup());
    downloadFile('anjani-market-backup-' + dateStamp() + '.json', json, 'application/json;charset=utf-8');
    showToast('Backup berhasil diunduh 💾');
}

function csvCell(value) {
    return '"' + String(value == null ? '' : value).replace(/"/g, '""') + '"';
}

function transactionsToCsv(rows) {
    const header = ['Tanggal', 'Metode', 'Pelanggan', 'Item', 'Subtotal', 'Diskon', 'Total', 'Dibayar', 'Kembalian', 'Utang'];
    const lines = [header.map(csvCell).join(',')];
    rows.forEach(t => {
        lines.push([
            new Date(t.date).toLocaleString('id-ID'),
            t.method === 'utang' ? 'Utang' : 'Tunai',
            getCustomerName(t.customerId),
            (t.items || []).map(i => i.name + ' x' + i.qty).join('; '),
            t.subtotal, t.discount, t.total, t.paid, t.change, t.debt
        ].map(csvCell).join(','));
    });
    return '\uFEFF' + lines.join('\r\n');
}

function exportTransactionsCsv() {
    downloadFile('anjani-transaksi-' + dateStamp() + '.csv', transactionsToCsv(transactions), 'text/csv;charset=utf-8');
    showToast('CSV transaksi diunduh 📄');
}

function exportExcel() {
    if (typeof XLSX === 'undefined') {
        showToast('Modul Excel belum termuat, muat ulang halaman', 'error');
        return;
    }
    try {
        const wb = XLSX.utils.book_new();

        const txRows = transactions.map(t => ({
            'Tanggal': new Date(t.date).toLocaleString('id-ID'),
            'Metode': t.method === 'utang' ? 'Utang' : 'Tunai',
            'Pelanggan': getCustomerName(t.customerId),
            'Item': (t.items || []).map(i => `${i.name} x${i.qty}`).join('; '),
            'Subtotal': t.subtotal,
            'Diskon': t.discount,
            'Total': t.total,
            'Dibayar': t.paid,
            'Kembalian': t.change,
            'Utang': t.debt
        }));
        const wsTx = XLSX.utils.json_to_sheet(txRows);
        wsTx['!cols'] = [
            { wch: 18 }, { wch: 8 }, { wch: 18 }, { wch: 40 },
            { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 12 },
            { wch: 12 }, { wch: 10 }
        ];
        XLSX.utils.book_append_sheet(wb, wsTx, 'Transaksi');

        const prodRows = products.map(p => ({
            'Produk': p.name,
            'Kategori': p.category,
            'Harga Beli': p.buyPrice,
            'Harga Jual': p.sellPrice,
            'Stok': p.stock,
            'Stok Minimum': p.minStock,
            'Laba/pcs': p.sellPrice - p.buyPrice
        }));
        const wsProd = XLSX.utils.json_to_sheet(prodRows);
        wsProd['!cols'] = [{ wch: 28 }, { wch: 18 }, { wch: 12 }, { wch: 12 }, { wch: 8 }, { wch: 12 }, { wch: 12 }];
        XLSX.utils.book_append_sheet(wb, wsProd, 'Produk');

        const custRows = customers.map(c => ({
            'Nama': c.name,
            'No. HP': c.phone,
            'Sisa Utang': getCustomerDebt(c.id),
            'Jumlah Transaksi': transactions.filter(t => t.customerId === c.id).length,
            'Total Belanja': transactions.filter(t => t.customerId === c.id).reduce((s, t) => s + t.total, 0)
        }));
        const wsCust = XLSX.utils.json_to_sheet(custRows);
        wsCust['!cols'] = [{ wch: 24 }, { wch: 16 }, { wch: 14 }, { wch: 16 }, { wch: 16 }];
        XLSX.utils.book_append_sheet(wb, wsCust, 'Pelanggan');

        const all = calcProfitReport(filterByPeriod(transactions, 'semua'));
        const sumRows = [
            { 'Ringkasan': 'Total Transaksi', 'Nilai': transactions.length },
            { 'Ringkasan': 'Omzet', 'Nilai': all.revenue },
            { 'Ringkasan': 'Modal (HPP)', 'Nilai': all.cost },
            { 'Ringkasan': 'Laba Bersih', 'Nilai': all.net },
            { 'Ringkasan': 'Margin', 'Nilai': all.margin.toFixed(1) + '%' },
            { 'Ringkasan': 'Barang Terjual', 'Nilai': all.qty }
        ];
        const wsSum = XLSX.utils.json_to_sheet(sumRows);
        wsSum['!cols'] = [{ wch: 22 }, { wch: 18 }];
        XLSX.utils.book_append_sheet(wb, wsSum, 'Ringkasan');

        XLSX.writeFile(wb, 'anjani-market-' + dateStamp() + '.xlsx');
        showToast('File Excel diunduh 📊');
    } catch (err) {
        console.log('Export Excel error:', err);
        showToast('Gagal membuat file Excel', 'error');
    }
}

function handleBackupFile(e) {
    const input = e && e.target;
    const file = input && input.files && input.files[0];
    if (input) input.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => showToast('Gagal membaca file', 'error');
    reader.onload = () => {
        let raw;
        try {
            raw = JSON.parse(reader.result);
        } catch (err) {
            showToast('File bukan JSON yang valid', 'error');
            return;
        }
        const counts = validateBackup(raw);
        if (!counts) {
            showToast('Format file backup tidak dikenali', 'error');
            return;
        }
        pendingRestore = raw;
        renderRestorePreview(raw, counts);
    };
    reader.readAsText(file);
}

function renderRestorePreview(raw, counts) {
    const box = document.getElementById('restorePreview');
    if (!box) return;
    box.classList.remove('hidden');
    box.innerHTML =
        '<div class="restore-title">File siap dipulihkan</div>' +
        '<div class="restore-meta">' + esc(raw.app || 'Anjani Market') + ' • ' +
        (raw.exportedAt ? esc(formatDate(raw.exportedAt)) : 'tanggal tidak diketahui') + '</div>' +
        '<ul class="restore-counts">' +
        '<li><span>Produk</span><b>' + counts.products + '</b></li>' +
        '<li><span>Transaksi</span><b>' + counts.transactions + '</b></li>' +
        '<li><span>Pelanggan</span><b>' + counts.customers + '</b></li>' +
        '<li><span>Riwayat stok</span><b>' + counts.stock + '</b></li>' +
        '<li><span>Pembayaran utang</span><b>' + counts.payments + '</b></li>' +
        '</ul>' +
        '<div class="settings-actions">' +
        '<button type="button" class="btn btn-danger" onclick="confirmRestore()">⚠️ Timpa Data Sekarang</button>' +
        '<button type="button" class="btn btn-secondary" onclick="cancelRestore()">Batal</button>' +
        '</div>';
}

function cancelRestore() {
    pendingRestore = null;
    const box = document.getElementById('restorePreview');
    if (box) {
        box.classList.add('hidden');
        box.innerHTML = '';
    }
}

async function confirmRestore() {
    if (!pendingRestore) return;
    if (!window.confirm('Seluruh data saat ini akan diganti dengan isi backup. Lanjutkan?')) return;
    const raw = pendingRestore;
    cancelRestore();
    await applyRestore(raw);
}

async function applyRestore(raw) {
    if (!validateBackup(raw)) {
        showToast('File backup tidak valid', 'error');
        return false;
    }
    const data = raw.data;
    products = asList(data.anjani_products);
    stockHistory = asList(data.anjani_stock_history);
    transactions = asList(data.anjani_transactions);
    customers = asList(data.anjani_customers);
    customerPayments = asList(data.anjani_customer_payments);
    orders = asList(data.anjani_orders);
    sanitizeCollections();
    for (let i = 0; i < DATA_KEYS.length; i++) {
        if (DB.set(DATA_KEYS[i], collectionByKey(DATA_KEYS[i])) === false) {
            showToast('Gagal menyimpan: penyimpanan penuh', 'error');
            return false;
        }
    }
    resetSaleForm();
    cart = [];
    renderCart();
    await migrateInlineImages();
    releaseUnusedImages();
    refreshActivePage();
    renderSaleCustomerOptions();
    showToast('Data dipulihkan dari backup ✅');
    return true;
}

function renderSettings() {
    if (typeof loadPayInfoForm === 'function') loadPayInfoForm();
    const box = document.getElementById('storageInfo');
    if (!box) return;
    let bytes = 0;
    DATA_KEYS.forEach(key => {
        try { bytes += (localStorage.getItem(key) || '').length; } catch (err) { /* ignore */ }
    });
    const items = [
        ['Produk', products.length],
        ['Foto tersimpan', products.filter(p => p.image).length],
        ['Riwayat stok', stockHistory.length],
        ['Transaksi', transactions.length],
        ['Pelanggan', customers.length],
        ['Utang tercatat', customerPayments.length],
        ['Pesanan', orders.length],
        ['Perkiraan data', (bytes / 1024).toFixed(1) + ' KB'],
        ['Versi backup', 'v' + BACKUP_VERSION]
    ];
    box.innerHTML = items.map(item =>
        '<div class="storage-item"><div class="k">' + esc(item[0]) + '</div><div class="v">' + esc(item[1]) + '</div></div>'
    ).join('');
}
