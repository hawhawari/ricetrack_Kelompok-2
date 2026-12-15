'use strict';

/*
 * MODE TIRUAN untuk mencoba tampilan tanpa Docker.
 * Chaincode yang sama dijalankan di atas ledger tiruan di memori.
 * Data hilang saat server dimatikan, dan hasilnya BUKAN bukti pengujian di Fabric.
 */

const RiceTrackContract = require('../../chaincode/lib/riceTrack');
const { LedgerTiruan } = require('../../chaincode/test/stubTiruan');
const PENGGUNA = require('./pengguna');

function buatPenghubungTiruan() {
    const ledger = new LedgerTiruan({ waktuNyata: true });
    const kontrak = new RiceTrackContract();

    function identitas(idPengguna) {
        const p = PENGGUNA.find((u) => u.id === idPengguna);
        if (!p || !p.org) {
            throw new Error(`Pengguna tidak punya identitas jaringan: ${idPengguna}`);
        }
        return { msp: `Org${p.org}MSP`, atribut: { 'ricetrack.peran': p.peran, 'ricetrack.akun': p.id } };
    }

    return {
        mode: 'tiruan',
        async kirim(idPengguna, fungsi, args) {
            return ledger.jalankan(kontrak, identitas(idPengguna), fungsi, ...args);
        },
        async baca(idPengguna, fungsi, args) {
            return ledger.jalankan(kontrak, identitas(idPengguna), fungsi, ...args);
        },
        tutup() {},
    };
}

module.exports = { buatPenghubungTiruan };
