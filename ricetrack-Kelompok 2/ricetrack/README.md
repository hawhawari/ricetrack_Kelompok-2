# RiceTrack: ketertelusuran beras per pack ber-QR dengan laporan keluhan dan alert dua tingkat

Chaincode Hyperledger Fabric (JavaScript) dan aplikasi web untuk Tugas Besar Sistem Logistik Berbasis Blockchain
(studi kasus Desa Ciheulang, Kec. Ciparay, Kab. Bandung).

- Rantai pasok: **Petani A–D → Unit Produksi (RMU Ciheulang) → Distributor A/B → Retail A1–A3 / B1–B3 → Konsumen**,
  diawasi **Pengawas Pangan** (Dinas Pangan Kab. Bandung).
- Beras dijual per **pack 5 kg atau 10 kg**; setiap pack punya serial dan QR unik yang terhubung ke lot dan batch gabah asal.
- Laporan masalah datang dari **konsumen, retail, atau distributor** dan semuanya masuk ke **Unit Produksi**.
  Satu laporan = satu pack, dan satu pack hanya bisa dilaporkan sekali.
- Status lot: **Aman** (0 pack dilaporkan) → **Warning** (1–4 pack, diperiksa Unit Produksi maksimal 2 hari)
  → **Alert** (5 pack atau lebih, diaudit Pengawas Pangan) → **Ditarik** dari peredaran.

## Isi repositori

| Folder / berkas | Isi |
|---|---|
| `chaincode/lib/riceTrack.js` | Kontrak `RiceTrackContract` (JavaScript, fabric-contract-api) |
| `chaincode/test/` | 25 uji unit dengan stub tiruan (tanpa jaringan), termasuk batas 2 hari |
| `skrip/1-jalankan-jaringan.sh` | Menyalakan test network dengan CA dan memasang chaincode |
| `skrip/2-daftar-pengguna.sh` | Mendaftarkan 14 identitas pelaku (atribut `ricetrack.peran` dan `ricetrack.akun`) |
| `skrip/3-uji-skenario.sh` | Menjalankan skenario S1–S15 dan menyimpan log di `hasil-uji/` |
| `aplikasi/` | Aplikasi web (Express + Fabric Gateway): login per peran, dasbor, label QR, lacak pack, laporan keluhan, audit |
| `alat-qr/buat-qr.js` | Membuat QR Code serial pack dari terminal |

## Akun pelaku

Semua akun memakai kata sandi `12345` (hanya untuk prototipe).

| Username | Nama | Organisasi Fabric |
|---|---|---|
| `petani_a` … `petani_d` | Petani A (Kp. Lebak Biru), B (Kp. Karasak), C (Kp. Cigugur), D (Kp. Babakan) | Org1 |
| `produksi` | Unit Produksi · RMU Ciheulang | Org2 |
| `distributor_a`, `distributor_b` | Distributor A (Ciparay), Distributor B (Majalaya) | Org1 |
| `retail_a1` … `retail_a3` | Retail binaan Distributor A | Org2 |
| `retail_b1` … `retail_b3` | Retail binaan Distributor B | Org2 |
| `pengawas` | Pengawas Pangan · Dinas Pangan Kab. Bandung | Org1 |
| `konsumen` | Konsumen (tidak punya identitas jaringan; laporan dikirim lewat gateway Pengawas) | – |

Setiap identitas Fabric membawa dua atribut sertifikat dari Fabric CA: `ricetrack.peran` (PETANI, PRODUKSI, ...) dan
`ricetrack.akun` (petani_a, retail_b2, ...). Chaincode membaca keduanya dari sertifikat, sehingga browser tidak bisa
mengaku sebagai akun lain.

Fabric test network hanya punya dua organisasi peer. Pemetaannya: Org1 = petani, distributor, pengawas; Org2 = Unit
Produksi, retail. Dengan begitu setiap serah terima melibatkan dua organisasi berbeda, dan Pengawas tidak satu
organisasi dengan Unit Produksi. Untuk jaringan lima organisasi, pakai MSP ID pada konstanta `PERAN_PER_MSP`.

## Aset di ledger

| Aset (`docType`) | Kunci | Isi utama |
|---|---|---|
| `batch` | `GBH-<huruf petani><nomor>`, mis. `GBH-A03` | petani, lokasi sawah, tanggal panen, berat, status DIPANEN → DITERIMA → DIOLAH |
| `lot` | `LOT-<nomor>`, mis. `LOT-05` | batch asal, berat, ukuran & jumlah pack, jumlah keluhan, status NORMAL/WARNING/ALERT/DITARIK |
| `pack` | `<lot>-0001`, `-0002`, … | status DIKEMAS → DIKIRIM → DI_DISTRIBUTOR → DIKIRIM → DI_RETAIL (atau DITARIK), lokasi, tujuan |
| `keluhan` | `KLH-<serial>` | serial, lot, kategori MUTU/KEAMANAN, jenis pelapor, akun pelapor, lokasi pack, hash bukti |
| `log` | `LOG-<waktu>-<txId>` | riwayat transaksi untuk halaman Pengawas |
| `urut` | `URUT-GBH-A`, `URUT-LOT-` | nomor terakhir agar kode tidak dobel atau melompat |

Uraian keluhan **tidak** disimpan di ledger. Aplikasi menyimpannya di `aplikasi/data-offchain/keluhan.json`
dan hanya mengirim hash SHA-256-nya ke chaincode.

## Fungsi chaincode

| Fungsi | Pemanggil | Keterangan |
|---|---|---|
| `BuatBatchGabah(nomor, tanggalPanen, beratKg)` | PETANI | kode `GBH-<huruf>NN` dari akun petani; lokasi sawah tetap per petani |
| `TerimaBatchGabah(batchId, beratDiterimaKg)` | PRODUKSI | berat boleh susut, tidak boleh bertambah |
| `CatatLotBeras(nomor, daftarBatchGabah, beratBerasKg, tanggalGiling, ukuranPackKg)` | PRODUKSI | lot `LOT-NN` + serial setiap pack |
| `KirimPackLot(lotId, jumlah, tujuan)` | PRODUKSI → distributor; DISTRIBUTOR → retail binaannya | |
| `TerimaPackLot(lotId)` | DISTRIBUTOR, RETAIL | hanya pack yang dikirim ke akun tersebut |
| `AjukanKeluhan(serial, kategori, hashBukti)` | RETAIL, DISTRIBUTOR (pack di tempatnya), PENGAWAS (gateway konsumen) | lalu status lot dihitung ulang |
| `IsiHasilInvestigasi(lotId, hasil, catatan)` | PRODUKSI | WARNING → NORMAL (`SELESAI`) atau ALERT (`MINTA_TARIK`) |
| `PeriksaBatasWaktu()` | PENGAWAS | WARNING yang lewat 2 hari naik ke ALERT (dipanggil otomatis oleh server) |
| `PerintahTarikLot(lotId, alasan)` | PENGAWAS | ALERT → DITARIK, semua pack ditarik |
| `TutupAudit(lotId, catatan)` | PENGAWAS | ALERT → NORMAL bila tidak terbukti |
| `BacaAset`, `RiwayatAset`, `LacakPack`, `Snapshot` | semua | kueri |

## Aturan status lot

| Status | Kapan | Siapa yang bertindak |
|---|---|---|
| Aman | belum ada pack dilaporkan (atau sudah dinyatakan aman) | – |
| Warning | 1–4 pack dilaporkan, atau ada 1 laporan kategori keamanan | Unit Produksi memeriksa sampel, maksimal 2 hari |
| Alert | 5 pack atau lebih, Unit Produksi minta tarik, atau Warning tidak diperiksa dalam 2 hari | Pengawas Pangan mengaudit |
| Ditarik | Pengawas memerintahkan penarikan | semua pack lot ditarik dari peredaran |

Setelah lot dinyatakan aman, Warning baru muncul lagi hanya bila ada laporan tambahan.

## Aturan bisnis dan kode penolakan

| Kode | Aturan |
|---|---|
| AB-1 | Peran dan akun pemanggil (dari sertifikat) harus sesuai fungsi; pelapor hanya untuk pack di tempatnya |
| AB-3 | Input wajib lengkap dan valid (angka > 0, tanggal valid, ukuran pack 5/10, kategori MUTU/KEAMANAN) |
| AB-4 | Status harus berurutan; tujuan kirim harus sesuai (produksi → distributor, distributor → retail binaannya) |
| AB-5 | Berat diterima/jumlah pack tidak boleh melebihi yang tercatat atau yang dipegang |
| AB-6 | Neraca massa: berat beras ≤ total gabah, minimal 1 pack, maksimal 1.000 pack per lot |
| AB-7 | Lot yang sudah ditarik tidak dapat diproses atau dilaporkan lagi |
| AB-8 | Konsumen hanya melapor pack yang sudah di retail; satu pack hanya satu laporan |
| AB-9 | Nomor kode batch/lot harus tepat satu setelah nomor terakhir (tidak dobel, tidak melompat) |

## Menjalankan

Langkah lengkap untuk GitHub Codespaces ada di **PANDUAN.md**. Ringkasnya:

```bash
export FABRIC_SAMPLES=/workspaces/fabric-samples
cd chaincode && npm install && npm test && cd ..   # uji unit: pass 25
./skrip/1-jalankan-jaringan.sh
./skrip/2-daftar-pengguna.sh
./skrip/3-uji-skenario.sh                         # 15 lulus, log di hasil-uji/
cd aplikasi && npm install && npm start           # port 3000
```

Contoh perintah manual:

```bash
source skrip/lingkungan.sh
sebagai petani_a
invoke '{"function":"BuatBatchGabah","Args":["1","2026-12-10","1500"]}'
sebagai produksi
invoke '{"function":"TerimaBatchGabah","Args":["GBH-A01","1500"]}'
invoke '{"function":"CatatLotBeras","Args":["1","[\"GBH-A01\"]","1000","2026-12-11","5"]}'
query  '{"function":"BacaAset","Args":["LOT-01"]}'
```

**Mode tiruan** (`npm run tiruan` di folder `aplikasi`) menjalankan chaincode yang sama di memori, lengkap dengan
data contoh, tanpa Docker. Hanya untuk mencoba tampilan; jangan dipakai sebagai bukti pengujian.

QR pada label membuka `<alamat aplikasi>/?lacak=<serial>`. Agar bisa dipindai dari HP, jalankan dengan alamat port
publik Codespaces: `BASE_URL=https://<alamat-port-3000> npm start`.

## Atribusi

Kerangka kelas `Contract`, struktur `index.js`/`package.json`, pola iterasi riwayat, perintah
peer/fabric-ca-client, dan pola koneksi Fabric Gateway mengikuti
[hyperledger/fabric-samples](https://github.com/hyperledger/fabric-samples)
(asset-transfer-basic, application-gateway-javascript, asset-transfer-ledger-queries, asset-transfer-abac,
test-network), lisensi Apache-2.0.
