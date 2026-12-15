'use strict';

/*
 * Data contoh untuk MODE TIRUAN, supaya tampilan langsung berisi saat dicoba tanpa Docker.
 * Semua data dibuat lewat transaksi chaincode yang sama dengan yang dipakai aplikasi.
 * Di Fabric test network, data dibuat oleh skrip/3-uji-skenario.sh atau langsung dari aplikasi.
 */

const offchain = require('./offchain');

async function isiContoh(cc) {
    const t = (akun, fungsi, ...args) => cc.kirim(akun, fungsi, args.map(String));
    const hari = (n) => { const d = new Date(Date.now() - n * 86400000); return d.toISOString().slice(0, 10); };
    const s = (lot, i) => `${lot}-${String(i).padStart(4, '0')}`;
    const lapor = async (akun, serial, kategori, uraian) => {
        const hash = offchain.hashBukti(serial, kategori, uraian);
        await t(akun, 'AjukanKeluhan', serial, kategori, hash);
        offchain.simpan(serial, { uraian, kontak: '', waktu: new Date().toISOString() });
    };

    // Panen dan penerimaan gabah
    await t('petani_a', 'BuatBatchGabah', 1, hari(20), 1500);
    await t('petani_b', 'BuatBatchGabah', 1, hari(19), 1200);
    await t('petani_c', 'BuatBatchGabah', 1, hari(26), 1300);
    await t('petani_d', 'BuatBatchGabah', 1, hari(10), 1400);
    for (const g of ['GBH-A01', 'GBH-B01', 'GBH-C01', 'GBH-D01']) {
        const kg = { 'GBH-A01': 1500, 'GBH-B01': 1200, 'GBH-C01': 1300, 'GBH-D01': 1400 }[g];
        await t('produksi', 'TerimaBatchGabah', g, kg);
    }
    await t('petani_a', 'BuatBatchGabah', 2, hari(3), 900);
    await t('produksi', 'TerimaBatchGabah', 'GBH-A02', 900);
    await t('petani_c', 'BuatBatchGabah', 2, hari(1), 1100);

    // Penggilingan dan pengemasan
    await t('produksi', 'CatatLotBeras', 1, '["GBH-A01"]', 1000, hari(18), 5);
    await t('produksi', 'CatatLotBeras', 2, '["GBH-B01"]', 750, hari(17), 10);
    await t('produksi', 'CatatLotBeras', 3, '["GBH-C01"]', 750, hari(24), 5);
    await t('produksi', 'CatatLotBeras', 4, '["GBH-D01"]', 900, hari(8), 5);

    // Distribusi
    const kirim = async (dari, lot, n, ke) => { await t(dari, 'KirimPackLot', lot, n, ke); };
    const terima = (akun, lot) => t(akun, 'TerimaPackLot', lot);
    await kirim('produksi', 'LOT-01', 120, 'distributor_a'); await terima('distributor_a', 'LOT-01');
    await kirim('produksi', 'LOT-01', 80, 'distributor_b'); await terima('distributor_b', 'LOT-01');
    await kirim('distributor_a', 'LOT-01', 60, 'retail_a1'); await terima('retail_a1', 'LOT-01');
    await kirim('distributor_a', 'LOT-01', 60, 'retail_a2'); await terima('retail_a2', 'LOT-01');
    await kirim('distributor_b', 'LOT-01', 40, 'retail_b1'); await terima('retail_b1', 'LOT-01');

    await kirim('produksi', 'LOT-02', 25, 'distributor_a'); await terima('distributor_a', 'LOT-02');
    await kirim('produksi', 'LOT-02', 50, 'distributor_b'); await terima('distributor_b', 'LOT-02');
    await kirim('distributor_a', 'LOT-02', 25, 'retail_a3'); await terima('retail_a3', 'LOT-02');
    await kirim('distributor_b', 'LOT-02', 20, 'retail_b2'); await terima('retail_b2', 'LOT-02');
    await kirim('distributor_b', 'LOT-02', 20, 'retail_b3'); await terima('retail_b3', 'LOT-02');

    await kirim('produksi', 'LOT-03', 75, 'distributor_a'); await terima('distributor_a', 'LOT-03');
    await kirim('produksi', 'LOT-03', 75, 'distributor_b'); await terima('distributor_b', 'LOT-03');
    await kirim('distributor_a', 'LOT-03', 75, 'retail_a1'); await terima('retail_a1', 'LOT-03');
    await kirim('distributor_b', 'LOT-03', 75, 'retail_b1'); await terima('retail_b1', 'LOT-03');

    await kirim('produksi', 'LOT-04', 60, 'distributor_a'); await terima('distributor_a', 'LOT-04');
    await kirim('produksi', 'LOT-04', 40, 'distributor_a');

    // LOT-03: 5 pack dilaporkan -> ALERT -> ditarik Pengawas
    await lapor('pengawas', s('LOT-03', 5), 'MUTU', 'Banyak kutu saat dibuka');
    await lapor('retail_b1', s('LOT-03', 81), 'MUTU', 'Bau apek saat kemasan dibuka');
    await lapor('pengawas', s('LOT-03', 38), 'MUTU', 'Kutu dan beras kusam');
    await lapor('pengawas', s('LOT-03', 91), 'MUTU', 'Beras berbau apek');
    await lapor('pengawas', s('LOT-03', 16), 'MUTU', 'Ada kutu di dalam pack');
    await t('pengawas', 'PerintahTarikLot', 'LOT-03', 'Kutu dan bau apek terbukti pada sampel audit');

    // LOT-01: 1 laporan -> WARNING -> Unit Produksi menyatakan aman
    await lapor('pengawas', s('LOT-01', 13), 'MUTU', 'Beras patah cukup banyak');
    await t('produksi', 'IsiHasilInvestigasi', 'LOT-01', 'SELESAI', 'Sampel normal, beras patah masih dalam batas mutu');

    // LOT-02: 4 laporan dari konsumen, retail, dan distributor -> WARNING, menunggu Unit Produksi
    await lapor('pengawas', s('LOT-02', 4), 'MUTU', 'Ada kutu kecil');
    await lapor('retail_b2', s('LOT-02', 31), 'MUTU', 'Bau apek setelah dimasak');
    await lapor('pengawas', s('LOT-02', 26), 'MUTU', 'Beras banyak yang patah');
    await lapor('distributor_b', s('LOT-02', 75), 'MUTU', 'Kemasan sobek dan beras lembap');
}

module.exports = { isiContoh };
