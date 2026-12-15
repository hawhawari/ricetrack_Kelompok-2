'use strict';

const express = require('express');
const path = require('node:path');
const QRCode = require('qrcode');

const sesi = require('./lib/sesi');
const offchain = require('./lib/offchain');
const { buatPenghubung, pesanError } = require('./lib/fabric');
const { buatPenghubungTiruan } = require('./lib/tiruan');

const MODE = (process.env.RICETRACK_MODE === 'tiruan' || process.argv.includes('--tiruan')) ? 'tiruan' : 'fabric';
const PORT = Number(process.env.PORT || 3000);
const BASE_URL = (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const CHANNEL = process.env.CHANNEL || 'ricetrack-channel';
const CHAINCODE = process.env.CC_NAME || 'ricetrack';
// Konsumen bukan anggota jaringan: halaman konsumen dan laporannya memakai gateway milik Pengawas.
const GATEWAY_PENGAWAS = 'pengawas';

const FUNGSI_TRANSAKSI = [
    'BuatBatchGabah', 'TerimaBatchGabah', 'CatatLotBeras', 'KirimPackLot', 'TerimaPackLot',
    'AjukanKeluhan', 'IsiHasilInvestigasi', 'PerintahTarikLot', 'TutupAudit',
];
const PENGGUNA = require('./lib/pengguna');
const namaAkun = (id) => (PENGGUNA.find((u) => u.id === id) || { nama: id }).nama;
const BATAS_DETIK = 48 * 3600;

const cc = MODE === 'tiruan'
    ? buatPenghubungTiruan()
    : buatPenghubung({ fabricSamples: process.env.FABRIC_SAMPLES, channel: CHANNEL, chaincode: CHAINCODE });

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const json = (teks) => JSON.parse(teks || 'null');
const pembaca = (req) => { const u = sesi.penggunaDari(req); return u && u.org ? u.id : GATEWAY_PENGAWAS; };
const ms = (iso) => (iso ? Date.parse(iso) : null);
const urutId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function tangani(fn) {
    return async (req, res) => {
        try {
            res.json({ ok: true, data: await fn(req) });
        } catch (e) {
            const pesan = MODE === 'tiruan' ? e.message : pesanError(e);
            const kode = (pesan.match(/^\[(AB-\d+)\]/) || [])[1] || null;
            res.status(kode ? 422 : 400).json({ ok: false, pesan, kode });
        }
    };
}

app.get('/api/info', (req, res) => {
    res.json({ mode: MODE, channel: CHANNEL, chaincode: CHAINCODE, baseUrl: BASE_URL });
});

// ------------------------------------------------------------------ login
app.post('/api/login', (req, res) => {
    const { username, password } = req.body || {};
    const hasil = sesi.masuk(username, password);
    if (!hasil) {
        res.status(401).json({ ok: false, pesan: 'Username atau kata sandi salah.', kode: 'LOGIN' });
        return;
    }
    sesi.setCookie(res, hasil.token, Math.floor(sesi.UMUR_MS / 1000));
    res.json({ ok: true, data: hasil.pengguna });
});

app.post('/api/logout', (req, res) => {
    sesi.keluar(req);
    sesi.setCookie(res, '', 0);
    res.json({ ok: true, data: null });
});

app.get('/api/saya', (req, res) => {
    const u = sesi.penggunaDari(req);
    res.json({ ok: true, data: u ? sesi.publik(u) : null });
});

// ------------------------------------------------------------------ data untuk tampilan
/*
 * Satu kueri Snapshot ke chaincode, lalu diubah ke bentuk yang dipakai tampilan.
 * Sebelum membaca, server memeriksa lot WARNING yang sudah lewat 2 hari; bila ada,
 * transaksi PeriksaBatasWaktu dikirim atas nama Pengawas agar lot naik ke ALERT.
 * Uraian keluhan (off-chain) hanya dikirim ke Unit Produksi, Pengawas, dan pelapornya sendiri.
 */
async function bacaSnapshot(req) {
    return json(await cc.baca(pembaca(req), 'Snapshot', []));
}
app.get('/api/state', tangani(async (req) => {
    let s = await bacaSnapshot(req);
    const kini = Date.now() / 1000;
    if (s.lot.some((l) => l.status === 'WARNING' && kini - l.warningSejakDetik >= BATAS_DETIK)) {
        await cc.kirim(GATEWAY_PENGAWAS, 'PeriksaBatasWaktu', []);
        s = await bacaSnapshot(req);
    }
    const u = sesi.penggunaDari(req);
    const packPerLot = {};
    s.pack.sort(urutId).forEach((p) => {
        (packPerLot[p.lotId] = packPerLot[p.lotId] || []).push({ status: p.status, lokasi: p.lokasi, menuju: p.menuju, dikeluhkan: p.dikeluhkan });
    });
    return {
        gabah: s.batch.sort(urutId).map((b) => ({
            id: b.id, petani: b.petani, panen: ms(`${b.tanggalPanen}T00:00:00`), kg: b.beratKg, status: b.status, lot: b.lotTujuan,
        })),
        lot: s.lot.sort(urutId).map((l) => ({
            id: l.id, asal: l.batchGabahAsal, kg: l.beratKg, ukuran: l.ukuranPackKg, giling: ms(`${l.tanggalGiling}T00:00:00`),
            jumlahPack: l.jumlahPack, pack: packPerLot[l.id] || [], status: l.status, alasan: l.alasanStatus,
            warningSejak: ms(l.warningSejak), hasil: l.hasilInvestigasi, audit: l.hasilAudit, kSelesai: l.kSaatDiselesaikan,
        })),
        keluhan: s.keluhan.map((k) => {
            const boleh = u && (['PRODUKSI', 'PENGAWAS'].includes(u.peran) || u.id === k.pelapor);
            const o = boleh ? offchain.ambil(k.serial) : null;
            return {
                serial: k.serial, lot: k.lotId, kategori: k.kategori === 'KEAMANAN' ? 'Keamanan' : 'Mutu',
                uraian: o ? o.uraian : '', pelapor: k.jenisPelapor === 'KONSUMEN' ? 'Konsumen' : namaAkun(k.pelapor),
                pelaporId: k.pelapor, toko: k.lokasiPack, waktu: ms(k.waktu),
                buktiCocok: o ? offchain.hashBukti(k.serial, k.kategori, o.uraian) === k.hashBukti : null,
            };
        }),
        blok: s.log.sort(urutId).map((b, i) => ({
            no: i + 1, fungsi: b.transaksi, oleh: b.akun, ringkas: b.ringkas, waktu: ms(b.waktu), txId: b.txId, hash: b.txId.slice(0, 12),
        })),
    };
}));

// ------------------------------------------------------------------ kueri lain
app.get('/api/aset/:id', tangani(async (req) => json(await cc.baca(pembaca(req), 'BacaAset', [req.params.id]))));
app.get('/api/aset/:id/riwayat',
    tangani(async (req) => json(await cc.baca(pembaca(req), 'RiwayatAset', [req.params.id]))));
app.get('/api/lacak/:serial', tangani(async (req) => json(await cc.baca(GATEWAY_PENGAWAS, 'LacakPack', [req.params.serial]))));

// Pengaduan konsumen: uraian & kontak disimpan off-chain, ledger hanya menerima hash.
app.post('/api/pengaduan', tangani(async (req) => {
    const { serial, kategori, uraian, kontak } = req.body || {};
    const s = String(serial || '').trim();
    const kat = String(kategori || '').trim().toUpperCase();
    const teks = String(uraian || '').trim().slice(0, 1000);
    if (!teks) {
        throw new Error('Uraian keluhan wajib diisi.');
    }
    const hash = offchain.hashBukti(s, kat, teks);
    const hasil = json(await cc.kirim(GATEWAY_PENGAWAS, 'AjukanKeluhan', [s, kat, hash]));
    offchain.simpan(s, { uraian: teks, kontak: String(kontak || '').trim().slice(0, 100), waktu: hasil.keluhan.waktu });
    return { serial: s, diterimaPada: hasil.keluhan.waktu };
}));

// ------------------------------------------------------------------ transaksi (perlu login)
// Transaksi selalu dikirim atas nama pengguna yang sedang masuk (dari sesi, bukan dari browser).
app.post('/api/transaksi', sesi.wajibMasuk, tangani(async (req) => {
    const { fungsi, args, uraian } = req.body || {};
    if (!req.pengguna.org) {
        throw new Error('Akun ini tidak mengirim transaksi langsung.');
    }
    if (!FUNGSI_TRANSAKSI.includes(fungsi)) {
        throw new Error(`Fungsi tidak dikenal: ${fungsi}`);
    }
    if (!Array.isArray(args)) {
        throw new Error('args harus berupa array');
    }
    let a = args.map((x) => String(x));
    // Keluhan dari retail/distributor: uraian disimpan off-chain, ledger menerima hash-nya.
    if (fungsi === 'AjukanKeluhan' && uraian) {
        const teks = String(uraian).trim().slice(0, 1000);
        a = [a[0], a[1], offchain.hashBukti(a[0], String(a[1]).toUpperCase(), teks)];
        const hasil = json(await cc.kirim(req.pengguna.id, fungsi, a));
        offchain.simpan(a[0], { uraian: teks, kontak: '', waktu: hasil.keluhan.waktu });
        return hasil;
    }
    return json(await cc.kirim(req.pengguna.id, fungsi, a));
}));

// QR Code berisi tautan ke halaman lacak dengan serial pack; data tetap diambil dari ledger saat dipindai.
app.get('/api/qr/:id', async (req, res) => {
    try {
        const url = `${BASE_URL}/?lacak=${encodeURIComponent(req.params.id)}`;
        const png = await QRCode.toBuffer(url, { errorCorrectionLevel: 'M', margin: 2, width: 320 });
        res.type('png').send(png);
    } catch (e) {
        res.status(400).send(e.message);
    }
});

const server = app.listen(PORT, '0.0.0.0', async () => {
    console.log(`RiceTrack berjalan di ${BASE_URL} (mode ${MODE}, channel ${CHANNEL}, chaincode ${CHAINCODE})`);
    if (MODE === 'tiruan') {
        console.log('PERINGATAN: mode tiruan tidak memakai blockchain. Jangan dipakai sebagai bukti pengujian.');
        if (!process.argv.includes('--kosong')) {
            await require('./lib/contoh').isiContoh(cc);
            console.log('Data contoh dimuat (4 lot). Jalankan dengan --kosong untuk mulai dari ledger kosong.');
        }
    }
});

process.on('SIGINT', () => {
    cc.tutup();
    server.close(() => process.exit(0));
});
