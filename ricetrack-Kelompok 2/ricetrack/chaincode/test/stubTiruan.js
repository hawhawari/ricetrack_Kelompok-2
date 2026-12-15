'use strict';

/*
 * Stub tiruan untuk uji unit tanpa jaringan Fabric.
 * Meniru perilaku yang dipakai chaincode: getState membaca data yang sudah
 * di-commit, tulisan baru berlaku hanya bila transaksi berhasil, satu event
 * per transaksi, dan riwayat per kunci.
 * Hasil uji unit ini BUKAN pengganti pengujian di Fabric test network.
 */
class LedgerTiruan {
    constructor(opsi = {}) {
        this.waktuNyata = Boolean(opsi.waktuNyata);
        this.state = new Map();
        this.riwayat = new Map();
        this.nomorTx = 0;
        this.detik = 1765180800; // 2025-12-08T08:00:00Z, hanya penanda waktu uji
        this.eventTerakhir = null;
    }

    async jalankan(kontrak, identitas, fungsi, ...args) {
        this.nomorTx += 1;
        this.detik = this.waktuNyata ? Math.max(this.detik + 1, Math.floor(Date.now() / 1000)) : this.detik + 60;
        const txId = `tx${String(this.nomorTx).padStart(3, '0')}`;
        const tulisan = new Map();
        let event = null;
        const ledger = this;
        const detik = this.detik;

        const stub = {
            async getState(key) {
                return ledger.state.get(key) || Buffer.alloc(0);
            },
            async putState(key, value) {
                tulisan.set(key, Buffer.from(value));
            },
            setEvent(name, payload) {
                event = { name, payload: JSON.parse(Buffer.from(payload).toString('utf8')) };
            },
            getTxID() {
                return txId;
            },
            getTxTimestamp() {
                return { seconds: { low: detik, high: 0 }, nanos: 0 };
            },
            async getStateByRange(startKey, endKey) {
                const kunci = [...ledger.state.keys()].sort()
                    .filter((k) => (!startKey || k >= startKey) && (!endKey || k < endKey));
                let i = 0;
                return {
                    async next() {
                        if (i >= kunci.length) {
                            return { done: true };
                        }
                        const key = kunci[i++];
                        return { done: false, value: { key, value: ledger.state.get(key) } };
                    },
                    async close() {},
                };
            },
            async getHistoryForKey(key) {
                const daftar = (ledger.riwayat.get(key) || []).slice();
                let i = 0;
                return {
                    async next() {
                        if (i >= daftar.length) {
                            return { done: true };
                        }
                        return { done: false, value: daftar[i++] };
                    },
                    async close() {},
                };
            },
        };
        const clientIdentity = {
            getMSPID: () => identitas.msp,
            getAttributeValue: (nama) => (identitas.atribut && nama in identitas.atribut ? identitas.atribut[nama] : null),
        };

        const hasil = await kontrak[fungsi]({ stub, clientIdentity }, ...args);
        // hanya sampai di sini bila tidak ada error: commit tulisan
        for (const [key, value] of tulisan) {
            this.state.set(key, value);
            const r = this.riwayat.get(key) || [];
            r.push({ txId, timestamp: { seconds: { low: detik, high: 0 }, nanos: 0 }, isDelete: false, value });
            this.riwayat.set(key, r);
        }
        this.eventTerakhir = event;
        return hasil;
    }

    // Memajukan jam ledger tiruan, dipakai untuk menguji batas waktu 2 hari.
    majukanWaktu(detik) {
        this.detik += detik;
    }

    baca(key) {
        const v = this.state.get(key);
        return v ? JSON.parse(v.toString('utf8')) : null;
    }
}

module.exports = { LedgerTiruan };
