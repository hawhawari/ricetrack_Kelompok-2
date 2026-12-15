# Panduan Menjalankan RiceTrack di GitHub Codespaces

Semua langkah berjalan di browser lewat GitHub Codespaces (gratis 60 jam per bulan untuk mesin 2-core).
Matikan codespace setiap selesai.

Di panduan ini folder proyek ada di `/workspaces/ricetrack-gokil/ricetrack-v2/ricetrack`.
Bila repo Anda berbeda, ganti alamat itu dengan lokasi folder yang berisi `chaincode`, `skrip`, dan `aplikasi`.

## Tahap 1 - Ganti isi repo dengan versi baru
1. Buka codespace repo `ricetrack-gokil`.
2. Seret berkas `ricetrack-v3.zip` dari laptop ke panel Explorer (kiri), ke dalam folder `ricetrack-v2`.
3. Di terminal:
```
cd /workspaces/ricetrack-gokil/ricetrack-v2
rm -rf ricetrack
unzip -q ricetrack-v3.zip && rm ricetrack-v3.zip
ls ricetrack
```
Harus muncul: `alat-qr  aplikasi  chaincode  LICENSE  PANDUAN.md  README.md  skrip`.

## Tahap 2 - Pasang Fabric (sekali saja, lewati bila folder /workspaces/fabric-samples sudah ada)
```
cd /workspaces
curl -sSLO https://raw.githubusercontent.com/hyperledger/fabric/main/scripts/install-fabric.sh && chmod +x install-fabric.sh
./install-fabric.sh docker samples binary
```

## Tahap 3 - Uji unit dan jalankan jaringan
```
export FABRIC_SAMPLES=/workspaces/fabric-samples
cd /workspaces/ricetrack-gokil/ricetrack-v2/ricetrack/chaincode && npm install && npm test
cd ..
chmod +x skrip/*.sh
./skrip/1-jalankan-jaringan.sh
./skrip/2-daftar-pengguna.sh
./skrip/3-uji-skenario.sh
```
- `npm test` harus menampilkan `pass 25`.
- Skrip 2 harus berakhir dengan `14 identitas siap`.
- Skrip 3 harus berakhir dengan `RINGKASAN: 15 lulus, 0 gagal`. Log lengkap ada di folder `hasil-uji/`.

## Tahap 4 - Aplikasi web
```
cd /workspaces/ricetrack-gokil/ricetrack-v2/ricetrack/aplikasi
npm install
npm start
```
Buka tab **Ports** → port 3000 → ikon bola dunia (**Open in Browser**).
Pilih peran, pilih akun, lalu **Masuk** (kata sandi semua akun `12345`).
Data hasil skrip 3 (LOT-01, LOT-02) langsung tampil.

Urutan demo:
1. **Petani A**: Catat panen (kode batch terisi otomatis, misalnya GBH-A02).
2. **Unit Produksi**: Terima gabah → Produksi & kemas (lihat label QR) → Kirim ke Distributor A.
3. **Distributor A**: Barang masuk → Terima semua → Kirim ke retail (hanya Retail A1–A3 yang bisa dipilih).
4. **Retail A1**: Barang masuk → Terima semua → Lapor keluhan untuk satu pack.
5. **Konsumen**: ketik serial pack yang ada di toko → lihat asal-usul → kirim laporan.
6. **Unit Produksi**: Laporan masuk → lot Warning → isi hasil pemeriksaan.
7. Lima pack dilaporkan → lot Alert. **Pengawas Pangan**: Alert → tulis hasil audit → Tarik dari peredaran.
8. **Pengawas Pangan**: Riwayat transaksi → semua transaksi tercatat dengan ID transaksi Fabric.

Agar QR label bisa dipindai dari HP, ubah port 3000 menjadi **Public** (klik kanan di tab Ports), salin alamatnya,
lalu jalankan: `BASE_URL=https://<alamat-port-3000> npm start`.

## Tahap 5 - Simpan ke GitHub
Tekan Ctrl+C untuk menghentikan aplikasi, lalu:
```
cd /workspaces/ricetrack-gokil
git add ricetrack-v2/ricetrack
git status --short | head -30
git commit -m "RiceTrack v3: akun per pelaku, kode berurutan, laporan ke Unit Produksi, status 1-4 Warning dan 5 Alert"
git push
```
Jangan memakai tombol Commit di panel Source Control: folder `node_modules` bisa ikut terpilih.
Berkas `.gitignore` di dalam folder sudah mengecualikan `node_modules` dan data keluhan off-chain.

## Tahap 6 - Matikan (wajib)
1. Ctrl+C di terminal.
2. Buka github.com/codespaces, klik titik tiga, **Stop codespace**.

Membuka lagi lain hari: buka codespace yang sama, lalu jalankan ulang Tahap 3 (mulai dari `export FABRIC_SAMPLES`)
dan Tahap 4. Jaringan Fabric selalu dibuat ulang oleh skrip 1, jadi skrip 2 wajib dijalankan lagi sesudahnya.

## Masalah yang sering muncul
| Pesan | Penyebab dan solusi |
| --- | --- |
| `access denied` atau `creator org` di aplikasi | Sertifikat lama. Jalankan skrip 1, lalu skrip 2, lalu `npm start` lagi |
| `Identitas ... belum ada` | Skrip 2 belum dijalankan setelah skrip 1 |
| `FABRIC_SAMPLES` belum diatur | Jalankan `export FABRIC_SAMPLES=/workspaces/fabric-samples` di terminal yang sama |
| `command not found` setelah menempel teks | Yang ditempel bukan perintah. Tempel hanya isi kotak kode |

## Letak hasil di laporan
| Isi | Bagian laporan |
| --- | --- |
| Potongan kode chaincode (AjukanKeluhan, _evaluasiLot, PeriksaBatasWaktu) | Bab 5.2 |
| Layar aplikasi per peran | Bab 5.3 |
| Deploy chaincode, CatatLotBeras, riwayat transaksi | Bab 5.4 |
| Ringkasan 15 skenario + hasil `npm test` | Bab 6.2 |
| Log hasil uji per skenario | Lampiran C |
| Kode lengkap | Repositori GitHub |
