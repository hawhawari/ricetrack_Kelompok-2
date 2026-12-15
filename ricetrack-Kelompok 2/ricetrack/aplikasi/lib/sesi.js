'use strict';

// Login sederhana berbasis sesi: kata sandi dicek di server, lalu browser menerima
// cookie "sesi" (HttpOnly) berisi token acak. Server memakai token itu untuk tahu
// identitas Fabric mana yang dipakai, sehingga browser tidak bisa memilih peran sendiri.

const crypto = require('node:crypto');
const PENGGUNA = require('./pengguna');

const NAMA_COOKIE = 'sesi';
const UMUR_MS = 8 * 60 * 60 * 1000; // sesi berlaku 8 jam
const SESI = new Map(); // token -> { id, kadaluarsa }

const hash = (teks) => crypto.createHash('sha256').update(String(teks)).digest();
const samaAman = (a, b) => crypto.timingSafeEqual(hash(a), hash(b));

// Data pengguna yang aman dikirim ke browser (tanpa kata sandi)
const publik = (u) => ({ id: u.id, nama: u.nama, ket: u.ket, peran: u.peran, org: u.org });

function bacaCookie(req) {
    const isi = req.headers.cookie || '';
    for (const bagian of isi.split(';')) {
        const [k, ...v] = bagian.trim().split('=');
        if (k === NAMA_COOKIE) return decodeURIComponent(v.join('='));
    }
    return null;
}

function setCookie(res, token, umurDetik) {
    res.setHeader('Set-Cookie',
        `${NAMA_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${umurDetik}`);
}

function masuk(id, sandi) {
    const u = PENGGUNA.find((p) => p.id === String(id || '').trim());
    // Selalu bandingkan sandi (meski akun tidak ada) agar waktu respons tidak membocorkan nama akun
    const cocok = samaAman(sandi || '', u ? u.sandi : 'tidak-ada');
    if (!u || !cocok) return null;
    const token = crypto.randomBytes(32).toString('hex');
    SESI.set(token, { id: u.id, kadaluarsa: Date.now() + UMUR_MS });
    return { token, pengguna: publik(u) };
}

function penggunaDari(req) {
    const token = bacaCookie(req);
    const s = token && SESI.get(token);
    if (!s) return null;
    if (s.kadaluarsa < Date.now()) {
        SESI.delete(token);
        return null;
    }
    return PENGGUNA.find((p) => p.id === s.id) || null;
}

function keluar(req) {
    const token = bacaCookie(req);
    if (token) SESI.delete(token);
}

// Middleware: tolak permintaan tanpa sesi yang sah
function wajibMasuk(req, res, next) {
    const u = penggunaDari(req);
    if (!u) {
        res.status(401).json({ ok: false, pesan: 'Silakan masuk terlebih dahulu.', kode: 'LOGIN' });
        return;
    }
    req.pengguna = u;
    next();
}

module.exports = { masuk, keluar, penggunaDari, wajibMasuk, setCookie, publik, UMUR_MS };
