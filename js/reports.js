// Laporan penjualan dan laba, batal transaksi, struk
// (Bagian dari Anjani Market, dimuat berurutan oleh index.html)

// ===== REPORTS =====
document.querySelectorAll('.report-tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.report-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        currentReportPeriod = tab.dataset.period;
        renderReport();
    });
});

function filterByPeriod(list, period) {
    const now = new Date();
    if (period === 'semua') return list.slice();
    if (period === 'mingguan') {
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        return list.filter(t => new Date(t.date) >= weekAgo);
    }
    if (period === 'bulanan') {
        return list.filter(t => {
            const d = new Date(t.date);
            return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        });
    }
    return list.filter(t => new Date(t.date).toDateString() === now.toDateString());
}

function itemCost(item) {
    let buy = item.buyPrice;
    if (buy == null || isNaN(buy)) {
        const p = products.find(x => x.id === item.productId) || products.find(x => x.name === item.name);
        buy = p ? p.buyPrice : 0;
    }
    return (Number(buy) || 0) * (Number(item.qty) || 0);
}

function transactionCost(t) {
    return (t.items || []).reduce((sum, item) => sum + itemCost(item), 0);
}

function calcProfitReport(rows) {
    const revenue = rows.reduce((sum, t) => sum + (Number(t.total) || 0), 0);
    const cost = rows.reduce((sum, t) => sum + transactionCost(t), 0);
    const net = revenue - cost;
    const qty = rows.reduce((sum, t) =>
        sum + (t.items || []).reduce((s, i) => s + (Number(i.qty) || 0), 0), 0);
    return {
        revenue,
        cost,
        net,
        margin: revenue > 0 ? (net / revenue) * 100 : 0,
        count: rows.length,
        avg: rows.length ? revenue / rows.length : 0,
        qty
    };
}

const REPORT_PERIOD_LABEL = {
    harian: 'Harian',
    mingguan: 'Mingguan',
    bulanan: 'Bulanan',
    semua: 'Semua'
};

function renderProfitReport(rows) {
    const r = calcProfitReport(rows);
    const set = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };
    set('profitPeriod', REPORT_PERIOD_LABEL[currentReportPeriod] || 'Harian');
    set('profitRevenue', formatRupiah(r.revenue));
    set('profitCost', formatRupiah(r.cost));
    set('profitNet', (r.net < 0 ? '- ' : '') + formatRupiah(Math.abs(r.net)));
    set('profitMargin', (r.margin >= 0 ? '' : '-') + Math.abs(r.margin).toFixed(1) + '%');
    set('profitAvg', formatRupiah(Math.round(r.avg)));
    set('profitQty', r.qty + ' barang');
    const row = document.getElementById('profitTotalRow');
    if (row) row.classList.toggle('is-loss', r.net < 0);
}

function renderReport() {
    const filtered = filterByPeriod(transactions, currentReportPeriod);

    const totalRevenue = filtered.reduce((sum, t) => sum + t.total, 0);
    document.getElementById('reportRevenue').textContent = formatRupiah(totalRevenue);
    document.getElementById('reportTransactions').textContent = filtered.length;
    document.getElementById('reportDebt').textContent = formatRupiah(getTotalDebt());
    renderProfitReport(filtered);
    
    // Best sellers
    const productSales = {};
    filtered.forEach(t => {
        t.items.forEach(item => {
            if (!productSales[item.productId]) {
                productSales[item.productId] = { name: item.name, qty: 0, revenue: 0 };
            }
            productSales[item.productId].qty += item.qty;
            productSales[item.productId].revenue += item.price * item.qty;
        });
    });
    
    const bestSellers = Object.values(productSales).sort((a, b) => b.qty - a.qty).slice(0, 5);
    const bestList = document.getElementById('bestSellers');
    if (bestSellers.length === 0) {
        bestList.innerHTML = '<p class="empty-state">Belum ada penjualan</p>';
    } else {
        bestList.innerHTML = bestSellers.map((p, i) => {
            const prod = products.find(x => x.name === p.name) || { name: p.name };
            return `
            <div class="best-seller-item">
                <div class="rank">${i + 1}</div>
                ${productPhotoHtml(prod, 'product-photo-xs')}
                <div class="info">
                    <div class="name">${esc(p.name)}</div>
                    <div class="sold">Terjual: ${p.qty} • ${formatRupiah(p.revenue)}</div>
                </div>
            </div>
        `;
        }).join('');
    }
    
    // Transaction history
    const txList = document.getElementById('transactionHistory');
    if (filtered.length === 0) {
        txList.innerHTML = '<p class="empty-state">Belum ada transaksi</p>';
    } else {
        txList.innerHTML = filtered.slice(0, reportTxLimit).map(t => `
            <div class="transaction-item ${t.method === 'utang' ? 'tx-debt' : ''}">
                <div class="header">
                    <span class="date">${formatDate(t.date)}</span>
                    <span class="total">${formatRupiah(t.total)}</span>
                </div>
                <div class="items">${t.items.map(i => `${esc(i.name)} ×${i.qty}`).join(', ')}</div>
                <div class="tx-tags">
                    <span class="tx-tag">${esc(getCustomerName(t.customerId))}</span>
                    <span class="tx-tag">${t.method === 'utang' ? '🧾 Utang' : '💵 Tunai'}</span>
                    ${t.discount > 0 ? `<span class="tx-tag tag-discount">🏷️ Diskon ${formatRupiah(t.discount)}</span>` : ''}
                </div>
                <div class="customer-actions">
                    <button class="btn btn-secondary btn-sm" onclick="printReceipt(${Number(t.id) || 0})">🖨️ Struk</button>
                    <button class="btn btn-danger btn-sm" onclick="voidTransaction(${Number(t.id) || 0})">↩️ Batalkan</button>
                </div>
            </div>
        `).join('') + (filtered.length > reportTxLimit
            ? `<button class="btn btn-secondary btn-full" onclick="showMoreTransactions()">Tampilkan lebih banyak (${filtered.length - reportTxLimit} lagi)</button>`
            : '');
    }
}

let reportTxLimit = 20;
function showMoreTransactions() {
    reportTxLimit += 20;
    renderReport();
}

// Batalkan transaksi: stok dikembalikan, transaksi dihapus dari laporan & utang
function voidTransaction(id) {
    const t = transactions.find(x => x.id === id);
    if (!t) return;
    if (!confirm('Batalkan transaksi ini? Stok barang akan dikembalikan.')) return;
    (t.items || []).forEach(item => {
        const p = products.find(x => x.id === item.productId);
        if (p) p.stock += Number(item.qty) || 0;
    });
    transactions = transactions.filter(x => x.id !== id);
    DB.set('anjani_products', products);
    DB.set('anjani_transactions', transactions);
    renderReport();
    renderProducts();
    renderCustomers();
    renderSaleCustomerOptions();
    showToast('Transaksi dibatalkan, stok dikembalikan');
}

// Cetak struk sederhana lewat jendela print browser
function printReceipt(id) {
    const t = transactions.find(x => x.id === id);
    if (!t) return;
    const rows = (t.items || []).map(i =>
        `<tr><td>${esc(i.name)} x${i.qty}</td><td style="text-align:right">${formatRupiah(i.price * i.qty)}</td></tr>`).join('');
    const w = window.open('', '_blank', 'width=360,height=600');
    if (!w) { showToast('Pop-up diblokir browser', 'error'); return; }
    w.document.write(`<html><head><title>Struk</title><style>body{font:13px monospace;padding:12px}table{width:100%}hr{border:0;border-top:1px dashed #000}</style></head><body>
        <h3 style="text-align:center;margin:0">Anjani Market</h3>
        <div style="text-align:center">${esc(formatDate(t.date))}</div><hr>
        <table>${rows}</table><hr>
        <table>
        <tr><td>Subtotal</td><td style="text-align:right">${formatRupiah(t.subtotal)}</td></tr>
        <tr><td>Diskon</td><td style="text-align:right">${formatRupiah(t.discount || 0)}</td></tr>
        <tr><td><b>Total</b></td><td style="text-align:right"><b>${formatRupiah(t.total)}</b></td></tr>
        <tr><td>Dibayar</td><td style="text-align:right">${formatRupiah(t.paid)}</td></tr>
        ${t.method === 'utang' ? `<tr><td>Sisa utang</td><td style="text-align:right">${formatRupiah(t.debt)}</td></tr>` : `<tr><td>Kembali</td><td style="text-align:right">${formatRupiah(t.change || 0)}</td></tr>`}
        </table><hr><div style="text-align:center">Terima kasih!</div></body></html>`);
    w.document.close();
    w.focus();
    w.print();
}
