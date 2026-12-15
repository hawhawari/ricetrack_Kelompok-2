'use strict';

const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const RiceTrackContract = require('../lib/riceTrack');
const { LedgerTiruan } = require('./stubTiruan');

// Pemetaan test network: Org1 = petani, distributor, pengawas; Org2 = produksi, retail.
const id = (msp, peran, akun) => ({ msp, atribut: { 'ricetrack.peran': peran, 'ricetrack.akun': akun } });
const PETANI_A = id('Org1MSP', 'petani', 'petani_a');
const PETANI_B = id('Org1MSP', 'petani', 'petani_b');
const PRODUKSI = id('Org2MSP', 'produksi', 'produksi');
const DIST_A = id('Org1MSP', 'distributor', 'distributor_a');
const DIST_B = id('Org1MSP', 'distributor', 'distributor_b');
const RETAIL_A1 = id('Org2MSP', 'retail', 'retail_a1');
const RETAIL_A2 = id('Org2MSP', 'retail', 'retail_a2');
const RETAIL_B1 = id('Org2MSP', 'retail', 'retail_b1');
const PENGAWAS = id('Org1MSP', 'pengawas', 'pengawas');

let L;
let k;
const jalan = (who, fn, ...a) => L.jalankan(k, who, fn, ...a);
const ditolak = (promise, kode) => assert.rejects(promise, (e) => e.message.startsWith(`[${kode}]`));
const baca = (key) => L.baca(key);
const serial = (lotId, i) => `${lotId}-${String(i).padStart(4, '0')}`;

// LOT-01 berisi 20 pack 5 kg, 10 pack di Retail A1 dan 10 pack di gudang Distributor A
async function siapkanLot() {
    await jalan(PETANI_A, 'BuatBatchGabah', '1', '2026-12-01', '200');
    await jalan(PRODUKSI, 'TerimaBatchGabah', 'GBH-A01', '200');
    await jalan(PRODUKSI, 'CatatLotBeras', '1', '["GBH-A01"]', '100', '2026-12-02', '5');
    await jalan(PRODUKSI, 'KirimPackLot', 'LOT-01', '20', 'distributor_a');
    await jalan(DIST_A, 'TerimaPackLot', 'LOT-01');
    await jalan(DIST_A, 'KirimPackLot', 'LOT-01', '10', 'retail_a1');
    await jalan(RETAIL_A1, 'TerimaPackLot', 'LOT-01');
}

beforeEach(() => {
    L = new LedgerTiruan();
    k = new RiceTrackContract();
});

describe('Kode berurutan', () => {
    test('kode batch mengikuti huruf petani dan nomor urut', async () => {
        await jalan(PETANI_A, 'BuatBatchGabah', '1', '2026-12-01', '500');
        await jalan(PETANI_B, 'BuatBatchGabah', '1', '2026-12-01', '400');
        assert.equal(baca('GBH-A01').petani, 'petani_a');
        assert.equal(baca('GBH-A01').lokasiAsal, 'Kp. Lebak Biru');
        assert.equal(baca('GBH-B01').petani, 'petani_b');
    });

    test('nomor tidak boleh melompat (AB-9)', async () => {
        await jalan(PETANI_A, 'BuatBatchGabah', '1', '2026-12-01', '500');
        await ditolak(jalan(PETANI_A, 'BuatBatchGabah', '3', '2026-12-01', '500'), 'AB-9');
    });

    test('kode yang sudah terdaftar ditolak (AB-9)', async () => {
        await jalan(PETANI_A, 'BuatBatchGabah', '1', '2026-12-01', '500');
        await ditolak(jalan(PETANI_A, 'BuatBatchGabah', '1', '2026-12-01', '500'), 'AB-9');
    });

    test('kode lot juga berurutan', async () => {
        await siapkanLot();
        await jalan(PETANI_A, 'BuatBatchGabah', '2', '2026-12-01', '100');
        await jalan(PRODUKSI, 'TerimaBatchGabah', 'GBH-A02', '100');
        await ditolak(jalan(PRODUKSI, 'CatatLotBeras', '3', '["GBH-A02"]', '50', '2026-12-02', '5'), 'AB-9');
        await jalan(PRODUKSI, 'CatatLotBeras', '2', '["GBH-A02"]', '50', '2026-12-02', '10');
        assert.equal(baca('LOT-02').jumlahPack, 5);
    });
});

describe('Hak akses dan alur barang', () => {
    test('identitas tanpa atribut akun ditolak (AB-1)', async () => {
        const tanpaAkun = { msp: 'Org1MSP', atribut: { 'ricetrack.peran': 'petani' } };
        await ditolak(jalan(tanpaAkun, 'BuatBatchGabah', '1', '2026-12-01', '500'), 'AB-1');
    });

    test('peran tidak cocok dengan organisasi ditolak (AB-1)', async () => {
        const palsu = id('Org2MSP', 'petani', 'petani_a');
        await ditolak(jalan(palsu, 'BuatBatchGabah', '1', '2026-12-01', '500'), 'AB-1');
    });

    test('berat diterima tidak boleh lebih dari tercatat (AB-5)', async () => {
        await jalan(PETANI_A, 'BuatBatchGabah', '1', '2026-12-01', '500');
        await ditolak(jalan(PRODUKSI, 'TerimaBatchGabah', 'GBH-A01', '600'), 'AB-5');
    });

    test('pack terbit sesuai berat dan ukuran', async () => {
        await siapkanLot();
        const lot = baca('LOT-01');
        assert.equal(lot.jumlahPack, 20);
        assert.equal(baca(serial('LOT-01', 1)).lokasi, 'retail_a1');
        assert.equal(baca(serial('LOT-01', 20)).lokasi, 'distributor_a');
        assert.equal(baca('GBH-A01').status, 'DIOLAH');
    });

    test('distributor hanya mengirim ke retail binaannya (AB-4)', async () => {
        await siapkanLot();
        await ditolak(jalan(DIST_A, 'KirimPackLot', 'LOT-01', '2', 'retail_b1'), 'AB-4');
    });

    test('pack hanya bisa diterima akun tujuan (AB-4)', async () => {
        await siapkanLot();
        await jalan(DIST_A, 'KirimPackLot', 'LOT-01', '2', 'retail_a2');
        await ditolak(jalan(RETAIL_B1, 'TerimaPackLot', 'LOT-01'), 'AB-4');
        await ditolak(jalan(DIST_B, 'TerimaPackLot', 'LOT-01'), 'AB-4');
        await jalan(RETAIL_A2, 'TerimaPackLot', 'LOT-01');
        assert.equal(baca(serial('LOT-01', 11)).lokasi, 'retail_a2');
    });

    test('tidak bisa mengirim melebihi stok (AB-5)', async () => {
        await siapkanLot();
        await ditolak(jalan(DIST_A, 'KirimPackLot', 'LOT-01', '11', 'retail_a1'), 'AB-5');
    });

    test('Unit Produksi hanya mengirim ke distributor (AB-4)', async () => {
        await jalan(PETANI_A, 'BuatBatchGabah', '1', '2026-12-01', '200');
        await jalan(PRODUKSI, 'TerimaBatchGabah', 'GBH-A01', '200');
        await jalan(PRODUKSI, 'CatatLotBeras', '1', '["GBH-A01"]', '100', '2026-12-02', '5');
        await ditolak(jalan(PRODUKSI, 'KirimPackLot', 'LOT-01', '5', 'retail_a1'), 'AB-4');
    });
});

describe('Laporan keluhan dan status lot', () => {
    test('1 pack dilaporkan langsung WARNING', async () => {
        await siapkanLot();
        await jalan(PENGAWAS, 'AjukanKeluhan', serial('LOT-01', 1), 'mutu', 'h1');
        const lot = baca('LOT-01');
        assert.equal(lot.status, 'WARNING');
        assert.equal(lot.jumlahKeluhan, 1);
        assert.equal(baca(`KLH-${serial('LOT-01', 1)}`).jenisPelapor, 'KONSUMEN');
    });

    test('retail dan distributor hanya melapor pack di tempatnya', async () => {
        await siapkanLot();
        await ditolak(jalan(RETAIL_A1, 'AjukanKeluhan', serial('LOT-01', 15), 'MUTU', ''), 'AB-1');
        await ditolak(jalan(DIST_A, 'AjukanKeluhan', serial('LOT-01', 1), 'MUTU', ''), 'AB-1');
        await jalan(RETAIL_A1, 'AjukanKeluhan', serial('LOT-01', 1), 'MUTU', '');
        await jalan(DIST_A, 'AjukanKeluhan', serial('LOT-01', 15), 'MUTU', '');
        assert.equal(baca(`KLH-${serial('LOT-01', 15)}`).pelapor, 'distributor_a');
    });

    test('satu pack hanya satu laporan (AB-8)', async () => {
        await siapkanLot();
        await jalan(PENGAWAS, 'AjukanKeluhan', serial('LOT-01', 1), 'MUTU', '');
        await ditolak(jalan(RETAIL_A1, 'AjukanKeluhan', serial('LOT-01', 1), 'MUTU', ''), 'AB-8');
    });

    test('konsumen hanya melapor pack yang sudah di retail (AB-8)', async () => {
        await siapkanLot();
        await ditolak(jalan(PENGAWAS, 'AjukanKeluhan', serial('LOT-01', 15), 'MUTU', ''), 'AB-8');
    });

    test('5 pack dilaporkan menjadi ALERT', async () => {
        await siapkanLot();
        for (let i = 1; i <= 4; i++) {
            await jalan(PENGAWAS, 'AjukanKeluhan', serial('LOT-01', i), 'MUTU', '');
        }
        assert.equal(baca('LOT-01').status, 'WARNING');
        assert.equal(baca('LOT-01').alasanStatus, 'Sudah 4 pack dilaporkan bermasalah');
        await jalan(PENGAWAS, 'AjukanKeluhan', serial('LOT-01', 5), 'MUTU', '');
        assert.equal(baca('LOT-01').status, 'ALERT');
    });

    test('Unit Produksi menyatakan aman: kembali NORMAL, laporan baru memicu WARNING lagi', async () => {
        await siapkanLot();
        await jalan(PENGAWAS, 'AjukanKeluhan', serial('LOT-01', 1), 'MUTU', '');
        await jalan(PRODUKSI, 'IsiHasilInvestigasi', 'LOT-01', 'SELESAI', 'Kadar air normal');
        assert.equal(baca('LOT-01').status, 'NORMAL');
        await jalan(PENGAWAS, 'AjukanKeluhan', serial('LOT-01', 2), 'MUTU', '');
        assert.equal(baca('LOT-01').status, 'WARNING');
    });

    test('Unit Produksi minta tarik: menjadi ALERT', async () => {
        await siapkanLot();
        await jalan(PENGAWAS, 'AjukanKeluhan', serial('LOT-01', 1), 'KEAMANAN', '');
        await jalan(PRODUKSI, 'IsiHasilInvestigasi', 'LOT-01', 'MINTA_TARIK', 'Ditemukan kutu');
        assert.equal(baca('LOT-01').status, 'ALERT');
    });

    test('WARNING lewat 2 hari naik ke ALERT', async () => {
        await siapkanLot();
        await jalan(PENGAWAS, 'AjukanKeluhan', serial('LOT-01', 1), 'MUTU', '');
        L.majukanWaktu(47 * 3600);
        await jalan(PENGAWAS, 'PeriksaBatasWaktu');
        assert.equal(baca('LOT-01').status, 'WARNING');
        L.majukanWaktu(3600);
        await jalan(PENGAWAS, 'PeriksaBatasWaktu');
        assert.equal(baca('LOT-01').status, 'ALERT');
    });

    test('Pengawas menarik lot: semua pack DITARIK, laporan baru ditolak (AB-7)', async () => {
        await siapkanLot();
        for (let i = 1; i <= 5; i++) {
            await jalan(PENGAWAS, 'AjukanKeluhan', serial('LOT-01', i), 'MUTU', '');
        }
        await jalan(PENGAWAS, 'PerintahTarikLot', 'LOT-01', 'Beras apek');
        assert.equal(baca('LOT-01').status, 'DITARIK');
        assert.equal(baca(serial('LOT-01', 20)).status, 'DITARIK');
        await ditolak(jalan(PENGAWAS, 'AjukanKeluhan', serial('LOT-01', 6), 'MUTU', ''), 'AB-7');
    });

    test('Pengawas menyatakan aman: NORMAL lagi', async () => {
        await siapkanLot();
        for (let i = 1; i <= 5; i++) {
            await jalan(PENGAWAS, 'AjukanKeluhan', serial('LOT-01', i), 'MUTU', '');
        }
        await jalan(PENGAWAS, 'TutupAudit', 'LOT-01', 'Uji lab normal');
        assert.equal(baca('LOT-01').status, 'NORMAL');
    });

    test('hanya Pengawas yang boleh menarik lot (AB-1)', async () => {
        await siapkanLot();
        await ditolak(jalan(PRODUKSI, 'PerintahTarikLot', 'LOT-01', 'x'), 'AB-1');
    });
});

describe('Kueri', () => {
    test('LacakPack menampilkan asal gabah', async () => {
        await siapkanLot();
        const hasil = JSON.parse(await jalan(PENGAWAS, 'LacakPack', serial('LOT-01', 1)));
        assert.equal(hasil.batchGabahAsal[0].id, 'GBH-A01');
        assert.equal(hasil.lot.id, 'LOT-01');
    });

    test('Snapshot memuat semua jenis data dan riwayat transaksi', async () => {
        await siapkanLot();
        const s = JSON.parse(await jalan(PENGAWAS, 'Snapshot'));
        assert.equal(s.batch.length, 1);
        assert.equal(s.lot.length, 1);
        assert.equal(s.pack.length, 20);
        assert.equal(s.log.length, 7);
        assert.equal(s.log[0].transaksi, 'Catat panen');
    });
});
