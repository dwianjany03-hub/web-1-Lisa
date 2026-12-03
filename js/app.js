// PWA install, service worker, dan inisialisasi aplikasi
// (Bagian dari Anjani Market, dimuat berurutan oleh index.html)

// ===== PWA INSTALL =====
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    document.getElementById('btnInstall').classList.remove('hidden');
});

document.getElementById('btnInstall').addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
        document.getElementById('btnInstall').classList.add('hidden');
    }
    deferredPrompt = null;
});

// ===== SERVICE WORKER + UPDATE =====
let swRefreshing = false;

// Reload HANYA dipasang ketika pengguna menekan tombol "Muat ulang",
// supaya pengambilalihan SW pertama kali (clients.claim) tidak pernah
// me-reload halaman di tengah transaksi.
function armReloadOnControllerChange() {
    if (swRefreshing) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (swRefreshing) return;
        swRefreshing = true;
        window.location.reload();
    }, { once: true });
}

function notifyAppUpdate(worker) {
    if (document.getElementById('btnReloadApp')) return;
    const toast = document.getElementById('toast');
    toast.innerHTML = '🔄 Versi baru tersedia <button type="button" class="toast-action" id="btnReloadApp">Muat ulang</button>';
    toast.className = 'toast update';
    document.getElementById('btnReloadApp').addEventListener('click', () => {
        armReloadOnControllerChange();
        worker.postMessage({ type: 'SKIP_WAITING' });
        toast.classList.add('hidden');
    });
}

if ('serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
        try {
            const reg = await navigator.serviceWorker.register('sw.js');
            if (reg.waiting && navigator.serviceWorker.controller) notifyAppUpdate(reg.waiting);
            reg.addEventListener('updatefound', () => {
                const installing = reg.installing;
                if (!installing) return;
                installing.addEventListener('statechange', () => {
                    if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                        notifyAppUpdate(installing);
                    }
                });
            });
        } catch (err) {
            console.log('SW error:', err);
        }
    });
}

// ===== INIT =====
document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    document.querySelectorAll('.modal:not(.hidden)').forEach(m => m.classList.add('hidden'));
});

(async function init() {
    await ImageStore.init();
    sanitizeCollections();
    await migrateInlineImages();
    renderDashboard();
})();
