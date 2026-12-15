/*
 * RiceTrack: ketertelusuran beras per pack ber-QR, laporan keluhan, dan alert dua tingkat.
 * Rantai pasok: Petani (A-D) -> Unit Produksi -> Distributor (A, B) -> Retail (A1-A3, B1-B3) -> Konsumen,
 * diawasi Pengawas Pangan. Laporan keluhan dari distributor, retail, dan konsumen masuk ke Unit Produksi.
 * Kerangka kelas Contract dan pola iterasi riwayat mengikuti fabric-samples
 * (asset-transfer-basic dan asset-transfer-ledger-queries, lisensi Apache-2.0).
 */

'use strict';

const { Contract } = require('fabric-contract-api');

// ---------------------------------------------------------------- akun pelaku
const PERAN = { PETANI: 'PETANI', PRODUKSI: 'PRODUKSI', DISTRIBUTOR: 'DISTRIBUTOR', RETAIL: 'RETAIL', PENGAWAS: 'PENGAWAS' };

/*
 * Daftar akun pelaku. Identitas Fabric membawa atribut "ricetrack.peran" dan "ricetrack.akun"
 * (diterbitkan Fabric CA, lihat skrip/2-daftar-pengguna.sh). Chaincode memeriksa keduanya.
 * Konsumen tidak punya akun di jaringan: laporannya dikirim lewat gateway milik Pengawas.
 */
const AKUN = {
    petani_a: { peran: PERAN.PETANI, nama: 'Petani A', kode: 'A', lokasi: 'Kp. Lebak Biru' },
    petani_b: { peran: PERAN.PETANI, nama: 'Petani B', kode: 'B', lokasi: 'Kp. Karasak' },
    petani_c: { peran: PERAN.PETANI, nama: 'Petani C', kode: 'C', lokasi: 'Kp. Cigugur' },
    petani_d: { peran: PERAN.PETANI, nama: 'Petani D', kode: 'D', lokasi: 'Kp. Babakan' },
    produksi: { peran: PERAN.PRODUKSI, nama: 'Unit Produksi' },
    distributor_a: { peran: PERAN.DISTRIBUTOR, nama: 'Distributor A' },
    distributor_b: { peran: PERAN.DISTRIBUTOR, nama: 'Distributor B' },
    retail_a1: { peran: PERAN.RETAIL, nama: 'Retail A1', distributor: 'distributor_a' },
    retail_a2: { peran: PERAN.RETAIL, nama: 'Retail A2', distributor: 'distributor_a' },
    retail_a3: { peran: PERAN.RETAIL, nama: 'Retail A3', distributor: 'distributor_a' },
    retail_b1: { peran: PERAN.RETAIL, nama: 'Retail B1', distributor: 'distributor_b' },
    retail_b2: { peran: PERAN.RETAIL, nama: 'Retail B2', distributor: 'distributor_b' },
    retail_b3: { peran: PERAN.RETAIL, nama: 'Retail B3', distributor: 'distributor_b' },
    pengawas: { peran: PERAN.PENGAWAS, nama: 'Pengawas Pangan' },
};

/*
 * Peran yang boleh dipegang identitas dari tiap organisasi (MSP ID).
 * Fabric test network hanya punya Org1 dan Org2:
 *   Org1 = petani, distributor, pengawas; Org2 = unit produksi, retail.
 * Setiap serah terima (petani -> produksi -> distributor -> retail) melibatkan dua organisasi berbeda,
 * dan Pengawas tidak satu organisasi dengan Unit Produksi (pihak yang dikeluhkan).
 */
const PERAN_PER_MSP = {
    PetaniMSP: [PERAN.PETANI], ProduksiMSP: [PERAN.PRODUKSI], DistributorMSP: [PERAN.DISTRIBUTOR],
    RetailMSP: [PERAN.RETAIL], PengawasMSP: [PERAN.PENGAWAS],
    Org1MSP: [PERAN.PETANI, PERAN.DISTRIBUTOR, PERAN.PENGAWAS],
    Org2MSP: [PERAN.PRODUKSI, PERAN.RETAIL],
};

const STATUS_BATCH = { DIPANEN: 'DIPANEN', DITERIMA: 'DITERIMA', DIOLAH: 'DIOLAH' };
const STATUS_PACK = { DIKEMAS: 'DIKEMAS', DIKIRIM: 'DIKIRIM', DI_DISTRIBUTOR: 'DI_DISTRIBUTOR', DI_RETAIL: 'DI_RETAIL', DITARIK: 'DITARIK' };
const STATUS_LOT = { NORMAL: 'NORMAL', WARNING: 'WARNING', ALERT: 'ALERT', DITARIK: 'DITARIK' };

// Aturan status lot (keputusan kelompok). 1 keluhan = 1 pack berbeda.
const ATURAN = {
    WARNING_MULAI: 1,          // 1-4 pack dilaporkan -> WARNING ke Unit Produksi
    ALERT_MULAI: 5,            // 5 pack atau lebih -> ALERT ke Pengawas Pangan
    BATAS_DETIK: 48 * 3600,    // WARNING harus diperiksa Unit Produksi dalam 2 hari
};
const KATEGORI = ['MUTU', 'KEAMANAN'];
const UKURAN_PACK = [5, 10];
const MAKS_PACK_PER_LOT = 1000;

// ---------------------------------------------------------------- utilitas
function jsonDeterministik(nilai) {
    if (Array.isArray(nilai)) {
        return `[${nilai.map(jsonDeterministik).join(',')}]`;
    }
    if (nilai && typeof nilai === 'object') {
        return `{${Object.keys(nilai).sort().map((k) => `${JSON.stringify(k)}:${jsonDeterministik(nilai[k])}`).join(',')}}`;
    }
    return JSON.stringify(nilai);
}

function tolak(kode, pesan) {
    throw new Error(`[${kode}] ${pesan}`);
}

function wajibIsi(nama, nilai) {
    if (nilai === undefined || nilai === null || String(nilai).trim() === '') {
        tolak('AB-3', `${nama} wajib diisi`);
    }
    return String(nilai).trim();
}

function angkaPositif(nama, nilai, kode = 'AB-3') {
    const teks = String(nilai === undefined || nilai === null ? '' : nilai).trim();
    const angka = Number(teks);
    if (teks === '' || !Number.isFinite(angka) || angka <= 0) {
        tolak(kode, `${nama} harus berupa angka lebih dari nol`);
    }
    return angka;
}

function nomorUrut(nama, nilai) {
    const teks = wajibIsi(nama, nilai);
    if (!/^\d{1,3}$/.test(teks) || Number(teks) < 1) {
        tolak('AB-3', `${nama} harus berupa angka urut, misalnya 05`);
    }
    return Number(teks);
}

function tanggalValid(nama, nilai) {
    const teks = wajibIsi(nama, nilai);
    const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(teks);
    const t = cocok ? new Date(`${teks}T00:00:00Z`) : null;
    if (!cocok || Number.isNaN(t.getTime()) || t.toISOString().slice(0, 10) !== teks) {
        tolak('AB-3', `${nama} harus berformat YYYY-MM-DD dan bertanggal valid`);
    }
    return teks;
}

function daftarJson(nama, teks) {
    let daftar;
    try {
        daftar = JSON.parse(teks);
    } catch (e) {
        tolak('AB-3', `${nama} harus berupa array JSON, misalnya ["GBH-A01"]`);
    }
    if (!Array.isArray(daftar) || daftar.length === 0) {
        tolak('AB-3', `${nama} tidak boleh kosong`);
    }
    daftar = daftar.map((d) => wajibIsi(`isi ${nama}`, d));
    if (new Set(daftar).size !== daftar.length) {
        tolak('AB-3', `${nama} memuat ID yang sama lebih dari sekali`);
    }
    return daftar;
}

const dua = (n) => String(n).padStart(2, '0');
const serialPack = (lotId, i) => `${lotId}-${String(i).padStart(4, '0')}`;
const idKeluhan = (serial) => `KLH-${serial}`;
const idUrut = (awalan) => `URUT-${awalan}`;

// ---------------------------------------------------------------- kontrak
class RiceTrackContract extends Contract {

    constructor() {
        super('RiceTrackContract');
    }

    // ===================== 1. batch gabah =====================

    /*
     * BuatBatchGabah: petani mencatat panen. Kode batch = GBH-<huruf petani><nomor urut>, misalnya GBH-A03.
     * Nomor harus tepat satu setelah nomor terakhir petani itu (AB-9), tidak boleh dobel atau melompat.
     */
    async BuatBatchGabah(ctx, nomor, tanggalPanen, beratKg) {
        const p = this._wajibPeran(ctx, PERAN.PETANI);
        const awalan = `GBH-${AKUN[p.akun].kode}`;
        const id = await this._pakaiNomor(ctx, awalan, nomorUrut('nomor', nomor));
        const batch = {
            docType: 'batch',
            id,
            petani: p.akun,
            lokasiAsal: AKUN[p.akun].lokasi,
            tanggalPanen: tanggalValid('tanggalPanen', tanggalPanen),
            beratKg: angkaPositif('beratKg', beratKg),
            status: STATUS_BATCH.DIPANEN,
            lotTujuan: '',
            diperbaruiPada: this._waktuTx(ctx),
        };
        await this._simpan(ctx, batch);
        await this._log(ctx, p, 'Catat panen', `${id} · ${batch.beratKg} kg`);
        return jsonDeterministik(batch);
    }

    // TerimaBatchGabah: Unit Produksi menerima batch; berat boleh susut, tidak boleh bertambah (AB-5).
    async TerimaBatchGabah(ctx, batchId, beratDiterimaKg) {
        const p = this._wajibPeran(ctx, PERAN.PRODUKSI);
        const b = await this._ambilJenis(ctx, wajibIsi('batchId', batchId), 'batch');
        const berat = angkaPositif('beratDiterimaKg', beratDiterimaKg, 'AB-5');
        this._wajibStatus(b, STATUS_BATCH.DIPANEN);
        if (berat > b.beratKg) {
            tolak('AB-5', `berat diterima ${berat} kg melebihi berat tercatat ${b.beratKg} kg`);
        }
        b.beratKg = berat;
        b.status = STATUS_BATCH.DITERIMA;
        b.diperbaruiPada = this._waktuTx(ctx);
        await this._simpan(ctx, b);
        await this._log(ctx, p, 'Terima gabah', `${b.id} · ${berat} kg dari ${AKUN[b.petani].nama}`);
        return jsonDeterministik(b);
    }

    // ===================== 2. lot beras dan pack =====================

    /*
     * CatatLotBeras: Unit Produksi menggiling batch gabah menjadi lot beras, lalu menerbitkan serial
     * setiap pack (LOT-05-0001, -0002, ...). Kode lot = LOT-<nomor urut> (AB-9). Isi QR = serial pack.
     */
    async CatatLotBeras(ctx, nomor, daftarBatchGabah, beratBerasKg, tanggalGiling, ukuranPackKg) {
        const p = this._wajibPeran(ctx, PERAN.PRODUKSI);
        const no = nomorUrut('nomor', nomor);
        const daftar = daftarJson('daftarBatchGabah', daftarBatchGabah);
        const berat = angkaPositif('beratBerasKg', beratBerasKg);
        const tanggal = tanggalValid('tanggalGiling', tanggalGiling);
        const ukuran = Number(String(ukuranPackKg).trim());
        if (!UKURAN_PACK.includes(ukuran)) {
            tolak('AB-3', `ukuranPackKg harus ${UKURAN_PACK.join(' atau ')}`);
        }
        const gabah = [];
        for (const bid of daftar) {
            const b = await this._ambilJenis(ctx, bid, 'batch', 'AB-6');
            this._wajibStatus(b, STATUS_BATCH.DITERIMA);
            gabah.push(b);
        }
        const total = gabah.reduce((s, b) => s + b.beratKg, 0);
        if (berat > total) {
            tolak('AB-6', `berat beras ${berat} kg melebihi total gabah ${total} kg`);
        }
        const jumlahPack = Math.floor(berat / ukuran);
        if (jumlahPack < 1) {
            tolak('AB-6', `berat beras ${berat} kg kurang dari satu pack ${ukuran} kg`);
        }
        if (jumlahPack > MAKS_PACK_PER_LOT) {
            tolak('AB-6', `jumlah pack ${jumlahPack} melebihi batas ${MAKS_PACK_PER_LOT} pack per lot`);
        }
        const id = await this._pakaiNomor(ctx, 'LOT-', no);
        const waktu = this._waktuTx(ctx);
        for (const b of gabah) {
            b.status = STATUS_BATCH.DIOLAH;
            b.lotTujuan = id;
            b.diperbaruiPada = waktu;
            await this._simpan(ctx, b);
        }
        const lot = {
            docType: 'lot',
            id,
            batchGabahAsal: daftar,
            beratKg: berat,
            tanggalGiling: tanggal,
            ukuranPackKg: ukuran,
            jumlahPack,
            jumlahKeluhan: 0,
            kSaatDiselesaikan: 0,
            status: STATUS_LOT.NORMAL,
            alasanStatus: '',
            warningSejak: '',
            warningSejakDetik: 0,
            hasilInvestigasi: '',
            hasilAudit: '',
            diperbaruiPada: waktu,
        };
        await this._simpan(ctx, lot);
        for (let i = 1; i <= jumlahPack; i++) {
            await this._simpan(ctx, {
                docType: 'pack', id: serialPack(id, i), lotId: id, ukuranKg: ukuran,
                status: STATUS_PACK.DIKEMAS, lokasi: 'produksi', menuju: '', dikeluhkan: false, diperbaruiPada: waktu,
            });
        }
        await this._log(ctx, p, 'Produksi & kemas', `${id} · ${jumlahPack} pack ${ukuran} kg`);
        return jsonDeterministik(lot);
    }

    /*
     * KirimPackLot: mengirim sejumlah pack dari satu lot ke akun tujuan.
     * - Unit Produksi -> distributor_a / distributor_b
     * - Distributor   -> retail binaannya sendiri (A1-A3 untuk Distributor A, B1-B3 untuk Distributor B)
     */
    async KirimPackLot(ctx, lotId, jumlah, tujuan) {
        const p = this._peranPemanggil(ctx);
        const lot = await this._ambilJenis(ctx, wajibIsi('lotId', lotId), 'lot');
        const n = angkaPositif('jumlah', jumlah);
        const ke = wajibIsi('tujuan', tujuan);
        if (!Number.isInteger(n)) {
            tolak('AB-3', 'jumlah harus bilangan bulat');
        }
        if (lot.status === STATUS_LOT.DITARIK) {
            tolak('AB-7', `lot ${lot.id} sudah ditarik`);
        }
        let statusAsal;
        if (p.peran === PERAN.PRODUKSI) {
            statusAsal = STATUS_PACK.DIKEMAS;
            if (!AKUN[ke] || AKUN[ke].peran !== PERAN.DISTRIBUTOR) {
                tolak('AB-4', `Unit Produksi hanya mengirim ke distributor, bukan ke ${ke}`);
            }
        } else if (p.peran === PERAN.DISTRIBUTOR) {
            statusAsal = STATUS_PACK.DI_DISTRIBUTOR;
            if (!AKUN[ke] || AKUN[ke].peran !== PERAN.RETAIL || AKUN[ke].distributor !== p.akun) {
                tolak('AB-4', `${AKUN[p.akun].nama} hanya mengirim ke retail binaannya, bukan ke ${ke}`);
            }
        } else {
            tolak('AB-1', `peran ${p.peran} tidak boleh mengirim pack`);
        }
        const dipilih = [];
        for (let i = 1; i <= lot.jumlahPack && dipilih.length < n; i++) {
            const pack = await this._ambil(ctx, serialPack(lot.id, i));
            if (pack.status === statusAsal && pack.lokasi === p.akun) {
                dipilih.push(pack);
            }
        }
        if (dipilih.length < n) {
            tolak('AB-5', `${AKUN[p.akun].nama} hanya memegang ${dipilih.length} pack ${lot.id} yang siap dikirim, diminta ${n}`);
        }
        const waktu = this._waktuTx(ctx);
        for (const pack of dipilih) {
            pack.status = STATUS_PACK.DIKIRIM;
            pack.menuju = ke;
            pack.diperbaruiPada = waktu;
            await this._simpan(ctx, pack);
        }
        await this._log(ctx, p, 'Kirim pack', `${n} pack ${lot.id} ke ${AKUN[ke].nama}`);
        return jsonDeterministik({ lotId: lot.id, jumlah: n, tujuan: ke });
    }

    // TerimaPackLot: distributor/retail menerima semua pack lot yang dikirim kepadanya.
    async TerimaPackLot(ctx, lotId) {
        const p = this._peranPemanggil(ctx);
        if (![PERAN.DISTRIBUTOR, PERAN.RETAIL].includes(p.peran)) {
            tolak('AB-1', `peran ${p.peran} tidak menerima pack`);
        }
        const lot = await this._ambilJenis(ctx, wajibIsi('lotId', lotId), 'lot');
        if (lot.status === STATUS_LOT.DITARIK) {
            tolak('AB-7', `lot ${lot.id} sudah ditarik`);
        }
        const statusBaru = p.peran === PERAN.DISTRIBUTOR ? STATUS_PACK.DI_DISTRIBUTOR : STATUS_PACK.DI_RETAIL;
        const waktu = this._waktuTx(ctx);
        let n = 0;
        for (let i = 1; i <= lot.jumlahPack; i++) {
            const pack = await this._ambil(ctx, serialPack(lot.id, i));
            if (pack.status === STATUS_PACK.DIKIRIM && pack.menuju === p.akun) {
                pack.status = statusBaru;
                pack.lokasi = p.akun;
                pack.menuju = '';
                pack.diperbaruiPada = waktu;
                await this._simpan(ctx, pack);
                n++;
            }
        }
        if (!n) {
            tolak('AB-4', `tidak ada pack ${lot.id} yang sedang dikirim ke ${AKUN[p.akun].nama}`);
        }
        await this._log(ctx, p, 'Terima pack', `${n} pack ${lot.id}`);
        return jsonDeterministik({ lotId: lot.id, jumlah: n, status: statusBaru });
    }

    // ===================== 3. laporan keluhan dan alert =====================

    /*
     * AjukanKeluhan: laporan masalah satu pack, diteruskan ke Unit Produksi.
     * - RETAIL      : pack yang ada di tokonya (dibuka untuk dijual eceran)
     * - DISTRIBUTOR : pack yang ada di gudangnya
     * - PENGAWAS    : gateway halaman konsumen, untuk pack yang sudah dijual di retail
     * Satu pack hanya boleh satu laporan (AB-8). hashBukti = SHA-256 uraian yang disimpan off-chain.
     */
    async AjukanKeluhan(ctx, serial, kategori, hashBukti) {
        const p = this._peranPemanggil(ctx);
        const kat = wajibIsi('kategori', kategori).toUpperCase();
        if (!KATEGORI.includes(kat)) {
            tolak('AB-3', `kategori harus ${KATEGORI.join(' atau ')}`);
        }
        const pack = await this._ambilJenis(ctx, wajibIsi('serial', serial), 'pack', 'AB-8');
        const lot = await this._ambilJenis(ctx, pack.lotId, 'lot');
        if (lot.status === STATUS_LOT.DITARIK || pack.status === STATUS_PACK.DITARIK) {
            tolak('AB-7', `lot ${lot.id} sudah ditarik; laporan tidak diproses lagi`);
        }
        let jenis;
        if (p.peran === PERAN.PENGAWAS) {
            jenis = 'KONSUMEN';
            if (pack.status !== STATUS_PACK.DI_RETAIL) {
                tolak('AB-8', `pack ${pack.id} belum dijual di retail`);
            }
        } else if (p.peran === PERAN.RETAIL || p.peran === PERAN.DISTRIBUTOR) {
            jenis = p.peran;
            const st = p.peran === PERAN.RETAIL ? STATUS_PACK.DI_RETAIL : STATUS_PACK.DI_DISTRIBUTOR;
            if (pack.status !== st || pack.lokasi !== p.akun) {
                tolak('AB-1', `pack ${pack.id} tidak berada di ${AKUN[p.akun].nama}`);
            }
        } else {
            tolak('AB-1', `laporan hanya dari konsumen, retail, atau distributor; pemanggil berperan ${p.peran}`);
        }
        if (pack.dikeluhkan) {
            tolak('AB-8', `pack ${pack.id} sudah pernah dilaporkan; satu pack hanya satu laporan`);
        }
        const waktu = this._waktuTx(ctx);
        const keluhan = {
            docType: 'keluhan', id: idKeluhan(pack.id), serial: pack.id, lotId: lot.id, kategori: kat,
            jenisPelapor: jenis, pelapor: jenis === 'KONSUMEN' ? '' : p.akun, lokasiPack: pack.lokasi,
            hashBukti: String(hashBukti || '').trim(), waktu,
        };
        pack.dikeluhkan = true;
        pack.diperbaruiPada = waktu;
        lot.jumlahKeluhan += 1;
        const lama = lot.status;
        this._evaluasiLot(ctx, lot, kat === 'KEAMANAN');
        lot.diperbaruiPada = waktu;
        await this._simpan(ctx, keluhan);
        await this._simpan(ctx, pack);
        await this._simpan(ctx, lot);
        await this._log(ctx, p, 'Laporan keluhan', `${pack.id} dari ${jenis === 'KONSUMEN' ? 'konsumen' : AKUN[p.akun].nama}`
            + (lot.status !== lama ? ` · ${lot.id} menjadi ${lot.status}` : ''));
        return jsonDeterministik({ keluhan, lot });
    }

    // IsiHasilInvestigasi: Unit Produksi menjawab WARNING. hasil = SELESAI atau MINTA_TARIK.
    async IsiHasilInvestigasi(ctx, lotId, hasil, catatan) {
        const p = this._wajibPeran(ctx, PERAN.PRODUKSI);
        const lot = await this._ambilJenis(ctx, wajibIsi('lotId', lotId), 'lot');
        const h = wajibIsi('hasil', hasil).toUpperCase();
        const teks = wajibIsi('catatan', catatan);
        if (!['SELESAI', 'MINTA_TARIK'].includes(h)) {
            tolak('AB-3', 'hasil harus SELESAI atau MINTA_TARIK');
        }
        this._wajibStatusLot(lot, STATUS_LOT.WARNING);
        lot.hasilInvestigasi = teks;
        if (h === 'SELESAI') {
            lot.status = STATUS_LOT.NORMAL;
            lot.alasanStatus = 'Sudah diperiksa Unit Produksi: aman';
            lot.kSaatDiselesaikan = lot.jumlahKeluhan;
        } else {
            lot.status = STATUS_LOT.ALERT;
            lot.alasanStatus = 'Unit Produksi meminta penarikan';
        }
        lot.warningSejak = '';
        lot.warningSejakDetik = 0;
        lot.diperbaruiPada = this._waktuTx(ctx);
        await this._simpan(ctx, lot);
        await this._log(ctx, p, 'Hasil pemeriksaan', `${lot.id} · ${h === 'SELESAI' ? 'aman' : 'minta ditarik'}`);
        return jsonDeterministik(lot);
    }

    // PeriksaBatasWaktu: dijalankan aplikasi Pengawas secara berkala. WARNING lewat 2 hari naik ke ALERT.
    async PeriksaBatasWaktu(ctx) {
        const p = this._wajibPeran(ctx, PERAN.PENGAWAS);
        const sekarang = this._detikTx(ctx);
        const naik = [];
        for (const lot of await this._semua(ctx, 'lot')) {
            if (lot.status === STATUS_LOT.WARNING && sekarang - lot.warningSejakDetik >= ATURAN.BATAS_DETIK) {
                lot.status = STATUS_LOT.ALERT;
                lot.alasanStatus = 'Tidak diperiksa Unit Produksi dalam 2 hari';
                lot.diperbaruiPada = this._waktuTx(ctx);
                await this._simpan(ctx, lot);
                naik.push(lot.id);
            }
        }
        if (naik.length) {
            await this._log(ctx, p, 'Cek batas 2 hari', `${naik.join(', ')} menjadi ALERT`);
        }
        return jsonDeterministik({ naikKeAlert: naik });
    }

    // PerintahTarikLot: Pengawas menarik lot ALERT beserta semua pack-nya.
    async PerintahTarikLot(ctx, lotId, alasan) {
        const p = this._wajibPeran(ctx, PERAN.PENGAWAS);
        const lot = await this._ambilJenis(ctx, wajibIsi('lotId', lotId), 'lot');
        const teks = wajibIsi('alasan', alasan);
        if (lot.status === STATUS_LOT.DITARIK) {
            tolak('AB-7', `lot ${lot.id} sudah ditarik`);
        }
        this._wajibStatus(lot, STATUS_LOT.ALERT);
        const waktu = this._waktuTx(ctx);
        for (let i = 1; i <= lot.jumlahPack; i++) {
            const pack = await this._ambil(ctx, serialPack(lot.id, i));
            pack.status = STATUS_PACK.DITARIK;
            pack.diperbaruiPada = waktu;
            await this._simpan(ctx, pack);
        }
        lot.status = STATUS_LOT.DITARIK;
        lot.alasanStatus = teks;
        lot.hasilAudit = `Ditarik: ${teks}`;
        lot.diperbaruiPada = waktu;
        await this._simpan(ctx, lot);
        await this._log(ctx, p, 'Tarik lot', `${lot.id} · ${lot.jumlahPack} pack ditarik`);
        return jsonDeterministik(lot);
    }

    // TutupAudit: Pengawas menyatakan ALERT tidak terbukti; lot kembali NORMAL.
    async TutupAudit(ctx, lotId, catatan) {
        const p = this._wajibPeran(ctx, PERAN.PENGAWAS);
        const lot = await this._ambilJenis(ctx, wajibIsi('lotId', lotId), 'lot');
        const teks = wajibIsi('catatan', catatan);
        this._wajibStatusLot(lot, STATUS_LOT.ALERT);
        lot.status = STATUS_LOT.NORMAL;
        lot.alasanStatus = 'Audit Pengawas: tidak terbukti';
        lot.hasilAudit = `Tidak terbukti: ${teks}`;
        lot.kSaatDiselesaikan = lot.jumlahKeluhan;
        lot.diperbaruiPada = this._waktuTx(ctx);
        await this._simpan(ctx, lot);
        await this._log(ctx, p, 'Tutup audit', `${lot.id} dinyatakan aman`);
        return jsonDeterministik(lot);
    }

    // ===================== 4. kueri =====================

    async BacaAset(ctx, id) {
        return jsonDeterministik(await this._ambil(ctx, wajibIsi('id', id)));
    }

    async RiwayatAset(ctx, id) {
        const kunci = wajibIsi('id', id);
        await this._ambil(ctx, kunci);
        const iterator = await ctx.stub.getHistoryForKey(kunci);
        const hasil = [];
        try {
            let res = await iterator.next();
            while (!res.done) {
                const v = res.value;
                hasil.push({
                    txId: v.txId,
                    waktu: this._detikKeISO((v.timestamp || {}).seconds),
                    data: v.value && v.value.length ? JSON.parse(v.value.toString('utf8')) : null,
                });
                res = await iterator.next();
            }
        } finally {
            await iterator.close();
        }
        return jsonDeterministik(hasil);
    }

    // LacakPack: halaman konsumen. Pack -> lot -> batch gabah asal.
    async LacakPack(ctx, serial) {
        const pack = await this._ambilJenis(ctx, wajibIsi('serial', serial), 'pack');
        const lot = await this._ambilJenis(ctx, pack.lotId, 'lot');
        const asal = [];
        for (const id of lot.batchGabahAsal) {
            asal.push(await this._ambil(ctx, id));
        }
        return jsonDeterministik({ pack, lot, batchGabahAsal: asal });
    }

    // Snapshot: seluruh data untuk tampilan aplikasi dalam satu kueri.
    async Snapshot(ctx) {
        const hasil = { batch: [], lot: [], pack: [], keluhan: [], log: [] };
        const iterator = await ctx.stub.getStateByRange('', '');
        try {
            let res = await iterator.next();
            while (!res.done) {
                try {
                    const d = JSON.parse(res.value.value.toString('utf8'));
                    if (hasil[d.docType]) {
                        hasil[d.docType].push(d);
                    }
                } catch (e) {
                    // abaikan nilai yang bukan JSON
                }
                res = await iterator.next();
            }
        } finally {
            await iterator.close();
        }
        return jsonDeterministik(hasil);
    }

    // ===================== pembantu (bukan transaksi) =====================

    _evaluasiLot(ctx, lot, keamanan) {
        if (lot.status === STATUS_LOT.ALERT || lot.status === STATUS_LOT.DITARIK) {
            return;
        }
        const k = lot.jumlahKeluhan;
        if (k >= ATURAN.ALERT_MULAI) {
            lot.status = STATUS_LOT.ALERT;
            lot.alasanStatus = `Sudah ${k} pack dilaporkan bermasalah`;
            lot.warningSejak = '';
            lot.warningSejakDetik = 0;
            return;
        }
        if (lot.status === STATUS_LOT.WARNING) {
            // laporan tambahan selama WARNING: perbarui alasan, batas 2 hari tetap dihitung dari awal WARNING
            const adaKeamanan = keamanan || lot.alasanStatus.includes('keamanan');
            lot.alasanStatus = `Sudah ${k} pack dilaporkan bermasalah${adaKeamanan ? ' (ada kategori keamanan)' : ''}`;
            return;
        }
        if (lot.status === STATUS_LOT.NORMAL && ((k >= ATURAN.WARNING_MULAI && k > lot.kSaatDiselesaikan) || keamanan)) {
            lot.status = STATUS_LOT.WARNING;
            lot.alasanStatus = keamanan ? 'Ada laporan kategori keamanan' : `Sudah ${k} pack dilaporkan bermasalah`;
            lot.warningSejak = this._waktuTx(ctx);
            lot.warningSejakDetik = this._detikTx(ctx);
        }
    }

    // Nomor urut kode (GBH-A.., LOT-..): harus tepat nomor terakhir + 1 (AB-9).
    async _pakaiNomor(ctx, awalan, nomor) {
        const data = await ctx.stub.getState(idUrut(awalan));
        const terakhir = data && data.length ? JSON.parse(data.toString('utf8')).terakhir : 0;
        const kode = `${awalan}${dua(nomor)}`;
        if (nomor <= terakhir) {
            tolak('AB-9', `${kode} sudah terdaftar. Kode sebelumnya: ${awalan}${dua(terakhir)}`);
        }
        if (nomor !== terakhir + 1) {
            tolak('AB-9', `nomor tidak boleh melompat. Kode sebelumnya: ${terakhir ? `${awalan}${dua(terakhir)}` : 'belum ada'}`);
        }
        await this._simpan(ctx, { docType: 'urut', id: idUrut(awalan), terakhir: nomor });
        return kode;
    }

    // Catatan riwayat transaksi untuk tampilan Pengawas (kunci diurutkan menurut waktu).
    async _log(ctx, p, transaksi, ringkas) {
        const txId = ctx.stub.getTxID();
        await this._simpan(ctx, {
            docType: 'log', id: `LOG-${String(this._detikTx(ctx)).padStart(12, '0')}-${txId.slice(0, 16)}`,
            txId, transaksi, akun: p.akun, ringkas, waktu: this._waktuTx(ctx),
        });
        ctx.stub.setEvent(transaksi.replace(/[^A-Za-z]/g, ''), Buffer.from(jsonDeterministik({ akun: p.akun, ringkas })));
    }

    // AB-1: peran dan akun pemanggil diambil dari sertifikat, bukan dari parameter.
    _peranPemanggil(ctx) {
        const msp = ctx.clientIdentity.getMSPID();
        const peran = String(ctx.clientIdentity.getAttributeValue('ricetrack.peran') || '').trim().toUpperCase();
        const akun = String(ctx.clientIdentity.getAttributeValue('ricetrack.akun') || '').trim().toLowerCase();
        if (!(PERAN_PER_MSP[msp] || []).includes(peran)) {
            tolak('AB-1', `peran ${peran || 'kosong'} tidak diizinkan untuk organisasi ${msp}`);
        }
        if (!AKUN[akun] || AKUN[akun].peran !== peran) {
            tolak('AB-1', `akun ${akun || 'kosong'} tidak terdaftar sebagai ${peran}`);
        }
        return { msp, peran, akun };
    }

    _wajibPeran(ctx, peran) {
        const p = this._peranPemanggil(ctx);
        if (p.peran !== peran) {
            tolak('AB-1', `fungsi ini hanya untuk ${peran}; pemanggil berperan ${p.peran}`);
        }
        return p;
    }

    _wajibStatus(aset, statusAsal) {
        if (aset.status !== statusAsal) {
            tolak('AB-4', `status ${aset.id} adalah ${aset.status}, sedangkan transaksi ini mensyaratkan ${statusAsal}`);
        }
    }

    _wajibStatusLot(lot, statusAsal) {
        if (lot.status === STATUS_LOT.DITARIK) {
            tolak('AB-7', `lot ${lot.id} sudah ditarik`);
        }
        this._wajibStatus(lot, statusAsal);
    }

    async _ambil(ctx, id) {
        const data = await ctx.stub.getState(id);
        if (!data || data.length === 0) {
            throw new Error(`aset ${id} tidak ditemukan`);
        }
        return JSON.parse(data.toString('utf8'));
    }

    async _ambilJenis(ctx, id, docType, kode = null) {
        const data = await ctx.stub.getState(id);
        if (!data || data.length === 0) {
            if (kode) {
                tolak(kode, `${docType} ${id} tidak ditemukan`);
            }
            throw new Error(`${docType} ${id} tidak ditemukan`);
        }
        const aset = JSON.parse(data.toString('utf8'));
        if (aset.docType !== docType) {
            tolak(kode || 'AB-3', `${id} bukan ${docType}`);
        }
        return aset;
    }

    async _semua(ctx, docType) {
        const iterator = await ctx.stub.getStateByRange('', '');
        const hasil = [];
        try {
            let res = await iterator.next();
            while (!res.done) {
                try {
                    const d = JSON.parse(res.value.value.toString('utf8'));
                    if (d.docType === docType) {
                        hasil.push(d);
                    }
                } catch (e) {
                    // abaikan
                }
                res = await iterator.next();
            }
        } finally {
            await iterator.close();
        }
        return hasil;
    }

    async _simpan(ctx, aset) {
        await ctx.stub.putState(aset.id, Buffer.from(jsonDeterministik(aset)));
    }

    // Waktu diambil dari timestamp transaksi (sama di semua peer), bukan jam lokal.
    _detikTx(ctx) {
        const s = ctx.stub.getTxTimestamp().seconds;
        if (typeof s === 'object') {
            return typeof s.toNumber === 'function' ? s.toNumber() : Number(s.low);
        }
        return Number(s);
    }

    _waktuTx(ctx) {
        return this._detikKeISO(this._detikTx(ctx));
    }

    _detikKeISO(detik) {
        if (detik === undefined || detik === null) {
            return '';
        }
        const n = typeof detik === 'object' ? (typeof detik.toNumber === 'function' ? detik.toNumber() : Number(detik.low)) : Number(detik);
        return new Date(n * 1000).toISOString();
    }
}

module.exports = RiceTrackContract;
module.exports.AKUN = AKUN;
module.exports.PERAN = PERAN;
module.exports.ATURAN = ATURAN;
module.exports.STATUS_PACK = STATUS_PACK;
module.exports.STATUS_LOT = STATUS_LOT;
