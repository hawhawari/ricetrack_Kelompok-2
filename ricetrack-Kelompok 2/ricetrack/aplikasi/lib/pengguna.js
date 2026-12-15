'use strict';

// Akun aplikasi web. Setiap akun (kecuali konsumen) dipetakan ke identitas Fabric dengan nama yang sama,
// dibuat oleh skrip/2-daftar-pengguna.sh. Org1 = petani, distributor, pengawas; Org2 = Unit Produksi, retail.
// Konsumen tidak punya identitas di jaringan: aksinya dikirim lewat identitas pengawas.
// Kata sandi 12345 hanya untuk prototipe; ganti sebelum dipakai sungguhan.
const SANDI = '12345';

const akun = (id, peran, org, nama, ket, lain = {}) => ({ id, peran, org, nama, ket, label: nama, sandi: SANDI, ...lain });

module.exports = [
    akun('petani_a', 'PETANI', 1, 'Petani A', 'Pak Dadang · Kp. Lebak Biru'),
    akun('petani_b', 'PETANI', 1, 'Petani B', 'Pak Hendra · Kp. Karasak'),
    akun('petani_c', 'PETANI', 1, 'Petani C', 'Pak Ujang · Kp. Cigugur'),
    akun('petani_d', 'PETANI', 1, 'Petani D', 'Pak Asep · Kp. Babakan'),
    akun('produksi', 'PRODUKSI', 2, 'Unit Produksi', 'RMU Ciheulang'),
    akun('distributor_a', 'DISTRIBUTOR', 1, 'Distributor A', 'Wilayah Ciparay'),
    akun('distributor_b', 'DISTRIBUTOR', 1, 'Distributor B', 'Wilayah Majalaya'),
    akun('retail_a1', 'RETAIL', 2, 'Retail A1', 'Toko Berkah'),
    akun('retail_a2', 'RETAIL', 2, 'Retail A2', 'Toko Sumber Rezeki'),
    akun('retail_a3', 'RETAIL', 2, 'Retail A3', 'Warung Bu Imas'),
    akun('retail_b1', 'RETAIL', 2, 'Retail B1', 'Toko Sejahtera'),
    akun('retail_b2', 'RETAIL', 2, 'Retail B2', 'Toko Barokah'),
    akun('retail_b3', 'RETAIL', 2, 'Retail B3', 'Minimarket Majalaya'),
    akun('pengawas', 'PENGAWAS', 1, 'Pengawas Pangan', 'Dinas Pangan Kab. Bandung'),
    akun('konsumen', 'KONSUMEN', null, 'Konsumen', 'Rina', { gateway: 'pengawas' }),
];
