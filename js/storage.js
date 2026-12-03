// Penyimpanan data (localStorage, IndexedDB) dan state aplikasi
// (Bagian dari Anjani Market, dimuat berurutan oleh index.html)

// ===== DATA STORAGE (localStorage) =====
const DB = {
    // Ambil data dari localStorage. Jika data rusak / bukan JSON valid,
    // kembalikan nilai default agar aplikasi tidak crash.
    get(key, def = []) {
        try {
            return JSON.parse(localStorage.getItem(key)) || def;
        } catch (err) {
            console.warn(`Data "${key}" rusak, memakai nilai default.`, err);
            return def;
        }
    },
    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (err) {
            showToast('Penyimpanan penuh! Foto produk terlalu banyak/besar.', 'error');
            return false;
        }
    }
};

// ===== IMAGE STORE (IndexedDB) =====
// Foto produk disimpan di IndexedDB, localStorage hanya menyimpan referensi "idb:<key>"
const ImageStore = (() => {
    const DB_NAME = 'anjani_images';
    const STORE = 'images';
    const cache = new Map();
    let dbP = null;

    function open() {
        if (dbP) return dbP;
        dbP = new Promise((resolve, reject) => {
            if (!('indexedDB' in window)) { reject(new Error('IndexedDB tidak tersedia')); return; }
            const req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        }).catch(err => {
            console.log('IndexedDB error:', err);
            return null;
        });
        return dbP;
    }

    async function set(key, value) {
        cache.set(key, value);
        const db = await open();
        if (!db) return false;
        try {
            await new Promise((resolve, reject) => {
                const t = db.transaction(STORE, 'readwrite');
                t.objectStore(STORE).put(value, key);
                t.oncomplete = () => resolve(true);
                t.onerror = () => reject(t.error);
                t.onabort = () => reject(t.error);
            });
            return true;
        } catch (err) {
            console.log('IndexedDB write error:', err);
            return false;
        }
    }

    async function remove(key) {
        cache.delete(key);
        const db = await open();
        if (!db) return;
        try {
            await new Promise((resolve, reject) => {
                const t = db.transaction(STORE, 'readwrite');
                t.objectStore(STORE).delete(key);
                t.oncomplete = () => resolve(true);
                t.onerror = () => reject(t.error);
                t.onabort = () => reject(t.error);
            });
        } catch (err) {
            console.log('IndexedDB delete error:', err);
        }
    }

    async function loadAll() {
        const db = await open();
        if (!db) return;
        try {
            await new Promise((resolve, reject) => {
                const t = db.transaction(STORE, 'readonly');
                const cur = t.objectStore(STORE).openCursor();
                cur.onsuccess = () => {
                    const c = cur.result;
                    if (c) {
                        cache.set(String(c.key), c.value);
                        c.continue();
                    }
                };
                t.oncomplete = () => resolve(true);
                t.onerror = () => reject(t.error);
            });
            console.log('[ImageStore] Loaded', cache.size, 'images');
        } catch (err) {
            console.log('IndexedDB read error:', err);
            showToast('Gagal memuat foto dari penyimpanan', 'error');
        }
    }

    async function allKeys() {
        const db = await open();
        if (!db) return [];
        try {
            return await new Promise((resolve, reject) => {
                const t = db.transaction(STORE, 'readonly');
                const r = t.objectStore(STORE).getAllKeys();
                t.oncomplete = () => resolve(r.result || []);
                t.onerror = () => reject(t.error);
            });
        } catch (err) {
            return [];
        }
    }

    return {
        init: loadAll,
        get: key => (key && cache.has(key)) ? cache.get(key) : '',
        set,
        remove,
        allKeys,
        makeKey: () => 'img_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
        gc: async (used) => {
            const keys = await allKeys();
            for (const key of keys) {
                if (!used.has(String(key))) await remove(String(key));
            }
        }
    };
})();

function resolveImage(ref) {
    if (!ref || typeof ref !== 'string') return '';
    if (ref.indexOf('idb:') === 0) return ImageStore.get(ref.slice(4));
    return ref;
}

function releaseUnusedImages() {
    const used = new Set();
    products.forEach(p => {
        if (p.image && typeof p.image === 'string' && p.image.indexOf('idb:') === 0) {
            used.add(p.image.slice(4));
        }
    });
    ImageStore.gc(used);
}

// Pindahkan foto lama (base64 di localStorage) ke IndexedDB
async function migrateInlineImages() {
    let changed = false;
    for (const p of products) {
        if (p.image && typeof p.image === 'string' && p.image.indexOf('data:') === 0) {
            const key = ImageStore.makeKey();
            if (await ImageStore.set(key, p.image)) {
                p.image = 'idb:' + key;
                changed = true;
            }
        }
    }
    if (changed) DB.set('anjani_products', products);
}

// ===== STATE =====
let products = DB.get('anjani_products');
let stockHistory = DB.get('anjani_stock_history');
let transactions = DB.get('anjani_transactions');
let customers = DB.get('anjani_customers');
let customerPayments = DB.get('anjani_customer_payments');
let orders = DB.get('anjani_orders');
let cart = [];
let currentReportPeriod = 'harian';
let pendingImage = '';
let editingImageRef = '';

const IMG_MAX_SIZE = 480;
const IMG_QUALITY = 0.75;

// Seed pelanggan contoh saat pertama kali dibuka
if (localStorage.getItem('anjani_customers') === null) {
    customers = [
        { id: 1001, name: 'Bu Sari', phone: '081234567890' },
        { id: 1002, name: 'Pak Budi', phone: '089876543210' }
    ];
    DB.set('anjani_customers', customers);
}

// Seed data jika kosong (contoh produk sembako)
if (products.length === 0) {
    products = [
        { id: 1, name: 'Beras Premium 5kg', category: 'Sembako', buyPrice: 60000, sellPrice: 70000, stock: 15, minStock: 5, image: 'assets/produk/beras-premium-5kg.jpg' },
        { id: 2, name: 'Minyak Goreng 2L', category: 'Sembako', buyPrice: 28000, sellPrice: 33000, stock: 20, minStock: 5, image: 'assets/produk/minyak-goreng-2l.jpg' },
        { id: 3, name: 'Gula Pasir 1kg', category: 'Sembako', buyPrice: 13000, sellPrice: 15000, stock: 25, minStock: 5, image: 'assets/produk/gula-pasir-1kg.jpg' },
        { id: 4, name: 'Indomie Goreng', category: 'Mie Instan', buyPrice: 2800, sellPrice: 3500, stock: 3, minStock: 10, image: 'assets/produk/indomie-goreng.jpg' },
        { id: 5, name: 'Teh Botol Sosro', category: 'Minuman', buyPrice: 3000, sellPrice: 4000, stock: 30, minStock: 10, image: 'assets/produk/teh-botol-sosro.jpg' },
        { id: 6, name: 'Sabun Mandi Lifebuoy', category: 'Kebutuhan Rumah', buyPrice: 3500, sellPrice: 5000, stock: 18, minStock: 5, image: 'assets/produk/sabun-mandi-lifebuoy.jpg' },
        { id: 7, name: 'Chitato Sapi Panggang', category: 'Makanan Ringan', buyPrice: 8000, sellPrice: 10000, stock: 12, minStock: 5, image: 'assets/produk/chitato-sapi-panggang.jpg' },
        { id: 8, name: 'Kopi Kapal Api', category: 'Minuman', buyPrice: 1500, sellPrice: 2000, stock: 50, minStock: 10, image: 'assets/produk/kopi-kapal-api.jpg' }
    ];
    DB.set('anjani_products', products);
}

// Lengkapi foto bawaan untuk produk contoh yang belum punya foto
// (untuk browser yang sudah menyimpan data contoh versi lama tanpa foto).
const DEFAULT_PRODUCT_IMAGES = {
    1: 'assets/produk/beras-premium-5kg.jpg',
    2: 'assets/produk/minyak-goreng-2l.jpg',
    3: 'assets/produk/gula-pasir-1kg.jpg',
    4: 'assets/produk/indomie-goreng.jpg',
    5: 'assets/produk/teh-botol-sosro.jpg',
    6: 'assets/produk/sabun-mandi-lifebuoy.jpg',
    7: 'assets/produk/chitato-sapi-panggang.jpg',
    8: 'assets/produk/kopi-kapal-api.jpg',
};
(function fillDefaultImages() {
    let changed = false;
    products.forEach(p => {
        if (!p.image && DEFAULT_PRODUCT_IMAGES[p.id]) {
            p.image = DEFAULT_PRODUCT_IMAGES[p.id];
            changed = true;
        }
    });
    if (changed) DB.set('anjani_products', products);
})();
