// ===== LOGIN ADMIN =====
// Catatan: aplikasi ini web statis (tanpa server), jadi login hanya pengaman
// ringan di sisi browser untuk membatasi akses ke tampilan toko, bukan keamanan tingkat server.
// Kata sandi tidak disimpan polos, melainkan di-hash (SHA-256 + salt) di localStorage.
const AUTH_KEY = 'anjani_admin';
const SESSION_KEY = 'anjani_session';
const DEFAULT_ADMIN = { user: 'admin', pass: 'admin123' };
const MAX_ATTEMPTS = 5;
const LOCK_SECONDS = 30;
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

function isLoggedIn() {
    try { return sessionStorage.getItem(SESSION_KEY) === '1'; } catch (err) { return false; }
}

function showLogin(message) {
    document.getElementById('loginScreen').classList.remove('hidden');
    document.getElementById('btnLogout').classList.add('hidden');
    const err = document.getElementById('loginError');
    err.textContent = message || '';
    const rec = getAdmin();
    document.getElementById('loginHint').classList.toggle('hidden', !(rec && rec.isDefault));
    setTimeout(() => document.getElementById('loginPass').focus(), 50);
}

function hideLogin() {
    document.getElementById('loginScreen').classList.add('hidden');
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
    const rec = await ensureAdmin();
    const hash = await hashPassword(rec.salt, pass);
    if (user === rec.user && hash === rec.hash) {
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
        err.textContent = 'Username atau kata sandi salah. Sisa percobaan: ' + (MAX_ATTEMPTS - failedAttempts);
    }
}

function logout() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (err) { /* abaikan */ }
    document.getElementById('loginUser').value = '';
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
    if (isLoggedIn()) hideLogin(); else showLogin();
})();
