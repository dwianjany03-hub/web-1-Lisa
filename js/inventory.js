// Dashboard, produk, dan manajemen stok
// (Bagian dari Anjani Market, dimuat berurutan oleh index.html)

// ===== DASHBOARD =====
function renderDashboard() {
    const today = new Date().toDateString();
    const todayTransactions = transactions.filter(t => new Date(t.date).toDateString() === today);
    const totalStock = products.reduce((sum, p) => sum + p.stock, 0);
    const todayRevenue = todayTransactions.reduce((sum, t) => sum + t.total, 0);

    document.getElementById('statProduk').textContent = products.length;
    document.getElementById('statStok').textContent = totalStock;
    document.getElementById('statPenjualan').textContent = todayTransactions.length;
    document.getElementById('statPendapatan').textContent = formatRupiah(todayRevenue);

    // Low stock
    const lowStock = products.filter(p => p.stock <= p.minStock);
    const lowStockList = document.getElementById('lowStockList');
    if (lowStock.length === 0) {
        lowStockList.innerHTML = '<p class="empty-state">Semua stok aman 👍</p>';
    } else {
        lowStockList.innerHTML = lowStock.map(p => `
            <div class="low-stock-item">
                ${productPhotoHtml(p, 'product-photo-xs')}
                <div>
                    <div class="name">${esc(p.name)}</div>
                    <div style="font-size:11px;color:var(--text-light)">Stok minimum: ${parseInt(p.minStock) || 0}</div>
                </div>
                <div class="stock">⚠️ Sisa: ${p.stock}</div>
            </div>
        `).join('');
    }
}

// ===== PRODUCTS =====
function renderProducts() {
    const search = document.getElementById('searchProduct').value.toLowerCase();
    const filtered = products.filter(p => {
        const name = String(p.name || '').toLowerCase();
        const cat = String(p.category || '').toLowerCase();
        return name.includes(search) || cat.includes(search);
    });
    
    const list = document.getElementById('productList');
    if (filtered.length === 0) {
        list.innerHTML = '<p class="empty-state">Tidak ada produk ditemukan</p>';
        return;
    }
    
    list.innerHTML = filtered.map(p => {
        let stockClass = 'stock-ok';
        let stockLabel = `Stok: ${p.stock}`;
        if (p.stock === 0) {
            stockClass = 'stock-out';
            stockLabel = 'Habis!';
        } else if (p.stock <= p.minStock) {
            stockClass = 'stock-low';
            stockLabel = `⚠️ Hampir habis: ${p.stock}`;
        }
        
        return `
            <div class="product-card">
                ${productPhotoHtml(p)}
                <h4>${esc(p.name)}</h4>
                <span class="product-category">${esc(p.category)}</span>
                <div class="product-info">
                    <span class="label">Harga Beli:</span>
                    <span class="value">${formatRupiah(p.buyPrice)}</span>
                </div>
                <div class="product-info">
                    <span class="label">Harga Jual:</span>
                    <span class="value">${formatRupiah(p.sellPrice)}</span>
                </div>
                <span class="product-stock ${stockClass}">${stockLabel}</span>
                <div class="product-actions">
                    <button class="btn btn-primary btn-sm" onclick="editProduct(${parseInt(p.id) || 0})">✏️ Edit</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteProduct(${parseInt(p.id) || 0})">🗑️ Hapus</button>
                </div>
            </div>
        `;
    }).join('');
}

document.getElementById('searchProduct').addEventListener('input', renderProducts);

function openProductModal(product = null) {
    document.getElementById('productModal').classList.remove('hidden');
    document.getElementById('productForm').reset();
    document.getElementById('productId').value = '';
    document.getElementById('productModalTitle').textContent = 'Tambah Produk';

    editingImageRef = (product && product.image && product.image.indexOf('idb:') === 0) ? product.image : '';
    pendingImage = product ? resolveImage(product.image) : '';
    document.getElementById('productImageUrl').value =
        (pendingImage && !pendingImage.startsWith('data:')) ? pendingImage : '';
    renderPhotoPreview();

    if (product) {
        document.getElementById('productModalTitle').textContent = 'Edit Produk';
        document.getElementById('productId').value = product.id;
        document.getElementById('productName').value = product.name;
        document.getElementById('productCategory').value = product.category;
        document.getElementById('productBuyPrice').value = product.buyPrice;
        document.getElementById('productSellPrice').value = product.sellPrice;
        document.getElementById('productStock').value = product.stock;
        document.getElementById('productMinStock').value = product.minStock;
    }
}

function closeProductModal() {
    document.getElementById('productModal').classList.add('hidden');
}

async function commitPendingImage() {
    if (!pendingImage) return '';
    if (editingImageRef && pendingImage === ImageStore.get(editingImageRef.slice(4))) {
        return editingImageRef;
    }
    if (pendingImage.indexOf('data:') !== 0) return pendingImage;

    const key = ImageStore.makeKey();
    const ok = await ImageStore.set(key, pendingImage);
    return ok ? 'idb:' + key : pendingImage;
}

async function saveProduct(e) {
    e.preventDefault();
    const id = document.getElementById('productId').value;
    const name = document.getElementById('productName').value.trim();
    const category = document.getElementById('productCategory').value.trim();
    const buyPrice = parseInt(document.getElementById('productBuyPrice').value);
    const sellPrice = parseInt(document.getElementById('productSellPrice').value);
    const stock = parseInt(document.getElementById('productStock').value);
    const minStockRaw = parseInt(document.getElementById('productMinStock').value);

    if (!name) {
        showToast('Nama produk wajib diisi', 'error');
        return false;
    }
    if (!category) {
        showToast('Kategori wajib dipilih', 'error');
        return false;
    }
    if (!Number.isFinite(buyPrice) || buyPrice < 0 || !Number.isFinite(sellPrice) || sellPrice < 0) {
        showToast('Harga beli/jual tidak valid', 'error');
        return false;
    }
    if (!Number.isFinite(stock) || stock < 0) {
        showToast('Stok tidak valid', 'error');
        return false;
    }

    const data = {
        name,
        category,
        buyPrice,
        sellPrice,
        stock,
        minStock: Number.isFinite(minStockRaw) && minStockRaw >= 0 ? minStockRaw : 5,
        image: await commitPendingImage()
    };

    if (id) {
        const idx = products.findIndex(p => String(p.id) === String(id));
        if (idx === -1) {
            showToast('Produk tidak ditemukan', 'error');
            return false;
        }
        products[idx] = { ...products[idx], ...data };
        showToast('Produk berhasil diupdate');
    } else {
        data.id = Date.now();
        products.push(data);
        showToast('Produk berhasil ditambahkan');
    }

    DB.set('anjani_products', products);
    releaseUnusedImages();
    closeProductModal();
    renderProducts();
    return true;
}

function editProduct(id) {
    const product = products.find(p => p.id === id);
    if (product) openProductModal(product);
}

function deleteProduct(id) {
    if (!confirm('Yakin ingin menghapus produk ini?')) return;
    products = products.filter(p => p.id !== id);
    const before = cart.length;
    cart = cart.filter(c => c.productId !== id);
    if (cart.length !== before) renderCart();
    DB.set('anjani_products', products);
    releaseUnusedImages();
    renderProducts();
    showToast('Produk dihapus', 'success');
}

// ===== STOCK MANAGEMENT =====
function openStockModal(type) {
    document.getElementById('stockModal').classList.remove('hidden');
    document.getElementById('stockType').value = type;
    document.getElementById('stockModalTitle').textContent = type === 'masuk' ? '📥 Stok Masuk' : '📤 Stok Keluar';
    
    const select = document.getElementById('stockProduct');
    select.innerHTML = '<option value="">Pilih Produk</option>' + 
        products.map(p => `<option value="${parseInt(p.id) || 0}">${esc(p.name)} (Stok: ${parseInt(p.stock) || 0})</option>`).join('');
    
    document.getElementById('stockAmount').value = '';
    document.getElementById('stockNote').value = '';
}

function closeStockModal() {
    document.getElementById('stockModal').classList.add('hidden');
}

function saveStockChange(e) {
    e.preventDefault();
    const type = document.getElementById('stockType').value;
    const productId = parseInt(document.getElementById('stockProduct').value);
    const amount = parseInt(document.getElementById('stockAmount').value);
    const note = document.getElementById('stockNote').value;

    if (type !== 'masuk' && type !== 'keluar') {
        showToast('Jenis perubahan stok tidak valid', 'error');
        return false;
    }
    const product = products.find(p => p.id === productId);
    if (!product) {
        showToast('Pilih produk dulu', 'error');
        return false;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
        showToast('Jumlah harus lebih dari 0', 'error');
        return false;
    }
    if (type === 'keluar' && amount > product.stock) {
        showToast('Stok tidak mencukupi!', 'error');
        return false;
    }

    if (type === 'masuk') {
        product.stock += amount;
    } else {
        product.stock -= amount;
    }
    
    stockHistory.unshift({
        id: Date.now(),
        productId: product.id,
        productName: product.name,
        type,
        amount,
        note,
        date: new Date().toISOString()
    });
    
    DB.set('anjani_products', products);
    DB.set('anjani_stock_history', stockHistory);
    closeStockModal();
    renderStockHistory();
    showToast(`Stok ${type} berhasil dicatat`);
    return true;
}

function renderStockHistory() {
    const list = document.getElementById('stockHistory');
    if (stockHistory.length === 0) {
        list.innerHTML = '<p class="empty-state">Belum ada riwayat perubahan stok</p>';
        return;
    }
    
    list.innerHTML = stockHistory.slice(0, 50).map(h => {
        const prod = products.find(x => x.id === h.productId) || { name: h.productName };
        const type = h.type === 'masuk' ? 'masuk' : 'keluar';
        const amount = parseInt(h.amount) || 0;
        return `
        <div class="stock-history-item ${type}">
            ${productPhotoHtml(prod, 'product-photo-xs')}
            <div class="info">
                <div class="name">${esc(h.productName)}</div>
                <div class="meta">${formatDate(h.date)}${h.note ? ' • ' + esc(h.note) : ''}</div>
            </div>
            <div class="amount ${type === 'masuk' ? 'amount-in' : 'amount-out'}">
                ${type === 'masuk' ? '+' : '-'}${amount}
            </div>
        </div>
    `;
    }).join('');
}
