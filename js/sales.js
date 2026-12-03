// Kasir / penjualan
// (Bagian dari Anjani Market, dimuat berurutan oleh index.html)

// ===== SALES =====
function renderSalesProducts() {
    renderSaleCustomerOptions();
    const search = document.getElementById('searchSales').value.toLowerCase();
    const filtered = products.filter(p => 
        p.name.toLowerCase().includes(search) && p.stock > 0
    );
    
    const list = document.getElementById('salesProductList');
    if (filtered.length === 0) {
        list.innerHTML = '<p class="empty-state">Tidak ada produk tersedia</p>';
        return;
    }
    
    list.innerHTML = filtered.map(p => `
        <div class="sales-product-item" onclick="addToCart(${parseInt(p.id) || 0})">
            ${productPhotoHtml(p, 'product-photo-sm')}
            <div class="name">${esc(p.name)}</div>
            <div class="price">${formatRupiah(p.sellPrice)}</div>
            <div class="stock-badge">Stok: ${parseInt(p.stock) || 0}</div>
        </div>
    `).join('');
}

document.getElementById('searchSales').addEventListener('input', renderSalesProducts);

['saleDiscount', 'saleDiscountType', 'salePaid'].forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener('input', renderCart);
    el.addEventListener('change', renderCart);
});

function addToCart(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    if (!(Number(product.stock) > 0)) return;

    const existing = cart.find(c => c.productId === productId);
    if (existing) {
        if (existing.qty >= product.stock) {
            showToast('Stok tidak mencukupi!', 'error');
            return;
        }
        existing.qty++;
    } else {
        cart.push({
            productId: product.id,
            name: product.name,
            price: product.sellPrice,
            buyPrice: product.buyPrice,
            image: product.image || '',
            category: product.category,
            qty: 1
        });
    }
    renderCart();
}

function updateCartQty(productId, delta) {
    const item = cart.find(c => c.productId === productId);
    if (!item) return;

    const product = products.find(p => p.id === productId);
    if (!product) {
        cart = cart.filter(c => c.productId !== productId);
        renderCart();
        showToast('Produk sudah tidak ada, item dikeluarkan dari keranjang', 'error');
        return;
    }

    const newQty = item.qty + delta;

    if (newQty <= 0) {
        cart = cart.filter(c => c.productId !== productId);
    } else if (newQty > product.stock) {
        showToast('Stok tidak mencukupi!', 'error');
        return;
    } else {
        item.qty = newQty;
    }
    renderCart();
}

function renderCart() {
    const list = document.getElementById('cartList');
    const totals = getCartTotals();

    if (cart.length === 0) {
        list.innerHTML = '<p class="empty-state">Keranjang kosong</p>';
    } else {
        list.innerHTML = cart.map(item => `
            <div class="cart-item">
                ${productPhotoHtml(item, 'product-photo-xs')}
                <div class="cart-item-info">
                    <div class="name">${esc(item.name)}</div>
                    <div class="price">${formatRupiah(item.price)} × ${item.qty}</div>
                </div>
                <div class="cart-item-qty">
                    <button class="qty-btn" onclick="updateCartQty(${item.productId}, -1)">−</button>
                    <span class="qty-value">${item.qty}</span>
                    <button class="qty-btn" onclick="updateCartQty(${item.productId}, 1)">+</button>
                </div>
                <div class="cart-item-total">${formatRupiah(item.price * item.qty)}</div>
            </div>
        `).join('');
    }

    document.getElementById('cartSubtotal').textContent = formatRupiah(totals.subtotal);
    document.getElementById('cartDiscount').textContent = '- ' + formatRupiah(totals.discount);
    document.getElementById('cartTotal').textContent = formatRupiah(totals.total);
    document.getElementById('discountRow').classList.toggle('hidden', totals.discount <= 0);

    const change = totals.paid - totals.total;
    const changeRow = document.getElementById('changeRow');
    if (totals.total > 0 && totals.paid >= totals.total) {
        changeRow.classList.remove('hidden');
        document.getElementById('cartChange').textContent = formatRupiah(change);
    } else {
        changeRow.classList.add('hidden');
    }

    const owed = totals.total - totals.paid;
    const debtRow = document.getElementById('debtRow');
    if (totals.total > 0 && totals.paid > 0 && owed > 0) {
        debtRow.classList.remove('hidden');
        document.getElementById('cartDebt').textContent = formatRupiah(owed);
    } else {
        debtRow.classList.add('hidden');
    }
}

function resetSaleForm() {
    cart = [];
    document.getElementById('saleDiscount').value = 0;
    document.getElementById('saleDiscountType').value = 'rp';
    document.getElementById('salePaid').value = '';
    document.getElementById('saleCustomer').value = '';
    renderCart();
}

function clearCart() {
    if (cart.length === 0) return;
    if (!confirm('Batalkan transaksi?')) return;
    resetSaleForm();
}

function processSale(method = 'tunai') {
    if (cart.length === 0) {
        showToast('Keranjang kosong!', 'error');
        return;
    }

    const totals = getCartTotals();
    const customerId = parseInt(document.getElementById('saleCustomer').value) || null;
    let paid = totals.paid;
    let change = 0;

    if (method === 'tunai') {
        if (paid < totals.total) {
            showToast('Uang diterima kurang dari total!', 'error');
            document.getElementById('salePaid').focus();
            return;
        }
        change = paid - totals.total;
        paid = totals.total;
    } else {
        if (!customerId) {
            showToast('Pilih pelanggan dulu untuk transaksi utang', 'error');
            return;
        }
        paid = Math.max(0, Math.min(paid, totals.total));
        if (paid >= totals.total) {
            showToast('Sudah lunas, pakai tombol Bayar Tunai', 'error');
            return;
        }
    }

    const invalidItem = cart.find(item => {
        const p = products.find(x => x.id === item.productId);
        return !p || !(Number(item.qty) > 0) || !(Number(item.price) >= 0);
    });
    if (invalidItem) {
        showToast(`Item "${invalidItem.name || 'tidak dikenal'}" tidak valid, hapus dari keranjang`, 'error');
        return;
    }

    const oversold = cart.find(item => {
        const p = products.find(x => x.id === item.productId);
        return p && item.qty > p.stock;
    });
    if (oversold) {
        showToast(`Stok ${oversold.name} tidak mencukupi!`, 'error');
        return;
    }

    cart.forEach(item => {
        const product = products.find(p => p.id === item.productId);
        if (product) product.stock -= item.qty;
    });

    transactions.unshift({
        id: Date.now(),
        items: [...cart],
        subtotal: totals.subtotal,
        discount: totals.discount,
        total: totals.total,
        paid,
        change,
        debt: totals.total - paid,
        customerId,
        method,
        date: new Date().toISOString()
    });

    DB.set('anjani_products', products);
    DB.set('anjani_transactions', transactions);

    if (method === 'utang') {
        showToast(`Utang ${getCustomerName(customerId)} menjadi ${formatRupiah(getCustomerDebt(customerId))} 💳`);
    } else {
        showToast(`Transaksi ${formatRupiah(totals.total)} berhasil! 💰`);
    }

    resetSaleForm();
    renderSalesProducts();
}
