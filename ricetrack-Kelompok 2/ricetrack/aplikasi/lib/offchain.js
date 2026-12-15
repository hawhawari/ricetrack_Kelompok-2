'use strict';

/*
 * Penyimpanan off-chain milik Pengawas (Tabel 3.3 laporan).
 * Uraian keluhan dan kontak konsumen disimpan di berkas JSON lokal, bukan di ledger.
 * Ledger hanya menerima hash SHA-256 dari uraian, sehingga keasliannya bisa dicek
 * tanpa menyimpan data pribadi secara permanen.
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const FOLDER = path.join(__dirname, '..', 'data-offchain');
const BERKAS = path.join(FOLDER, 'keluhan.json');

function bacaSemua() {
    try {
        return JSON.parse(fs.readFileSync(BERKAS, 'utf8'));
    } catch (e) {
        return {};
    }
}

function hashBukti(serial, kategori, uraian) {
    return crypto.createHash('sha256').update(JSON.stringify({ serial, kategori, uraian })).digest('hex');
}

function simpan(serial, data) {
    fs.mkdirSync(FOLDER, { recursive: true });
    const semua = bacaSemua();
    semua[serial] = data;
    fs.writeFileSync(BERKAS, JSON.stringify(semua, null, 2));
}

function ambil(serial) {
    return bacaSemua()[serial] || null;
}

module.exports = { hashBukti, simpan, ambil };
