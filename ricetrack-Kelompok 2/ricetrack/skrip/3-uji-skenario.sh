#!/usr/bin/env bash
# Menjalankan skenario uji RiceTrack (Lampiran C) di test network dan menyimpan log sebagai bukti uji.
# Alur: batch gabah -> lot & pack ber-QR -> distributor -> retail -> keluhan -> WARNING/ALERT -> tarik lot,
# ditambah skenario penolakan. Nomor kode diambil dari nomor terakhir di ledger, jadi skrip bisa diulang tanpa bentrok.
source "$(dirname "$0")/lingkungan.sh"

LOG_DIR="${REPO_DIR}/hasil-uji"; mkdir -p "${LOG_DIR}"
LOG="${LOG_DIR}/uji-$(date +%Y%m%d-%H%M%S).log"
LULUS=0; GAGAL=0

catat() { echo "$*" | tee -a "${LOG}"; }

# langkah <kode> <harapan: SUKSES|TOLAK:AB-x> <invoke|query> <json> [pola yang harus muncul di keluaran]
langkah() {
    local kode="$1" harapan="$2" jenis="$3" json="$4" pola="${5:-}" keluaran
    catat ""
    catat "[${kode}] ${CORE_PEER_LOCALMSPID} / $(basename "$(dirname "${CORE_PEER_MSPCONFIGPATH}")" | cut -d@ -f1)"
    catat "  perintah : ${jenis} ${json}"
    if [ "${jenis}" = "invoke" ]; then keluaran="$(invoke "${json}")"; else keluaran="$(query "${json}")"; fi
    catat "  keluaran : ${keluaran}"
    local ok=0
    case "${harapan}" in
        SUKSES)  if [ "${jenis}" = "query" ]; then
                     echo "${keluaran}" | grep -q '^Error' || ok=1
                 else
                     echo "${keluaran}" | grep -q 'status:200' && ok=1
                 fi ;;
        TOLAK:*) echo "${keluaran}" | grep -q "\[${harapan#TOLAK:}\]" && ok=1 ;;
    esac
    if [ ${ok} -eq 1 ] && [ -n "${pola}" ]; then
        echo "${keluaran}" | grep -q -- "${pola}" || ok=0
        catat "  cek isi  : ${pola}"
    fi
    if [ ${ok} -eq 1 ]; then catat "  hasil    : SESUAI HARAPAN (${harapan})"; else catat "  hasil    : TIDAK SESUAI (harapan ${harapan})"; fi
    return $((1 - ok))
}

# skenario <kode> <judul> : menandai lulus bila semua langkah di dalamnya sesuai
skenario_mulai() { S_KODE="$1"; S_OK=1; catat ""; catat "################ ${1}: ${2}"; }
cek() { langkah "${S_KODE}" "$@" || S_OK=0; }
skenario_selesai() {
    if [ ${S_OK} -eq 1 ]; then LULUS=$((LULUS+1)); catat ">> ${S_KODE}: LULUS"; else GAGAL=$((GAGAL+1)); catat ">> ${S_KODE}: GAGAL"; fi
}

catat "Uji RiceTrack | channel ${CHANNEL} | chaincode ${CC_NAME} | $(date '+%Y-%m-%d %H:%M:%S')"

P() { echo "$1-$(printf '%04d' "$2")"; }   # serial pack: P <lot> <nomor>

# Nomor urut berikutnya diambil dari ledger
sebagai pengawas
NA=$(nomor_berikut GBH-A); GA="GBH-A$(dua_digit "${NA}")"
NB=$(nomor_berikut GBH-B); GB="GBH-B$(dua_digit "${NB}")"
NC=$(nomor_berikut GBH-C)
NL=$(nomor_berikut LOT-); LOT1="LOT-$(dua_digit "${NL}")"; NL2=$((NL + 1)); LOT2="LOT-$(dua_digit "${NL2}")"

# ============================ alur normal ============================
skenario_mulai S1 "Petani A mencatat panen, Unit Produksi menerima gabah"
sebagai petani_a
cek SUKSES invoke '{"function":"BuatBatchGabah","Args":["'"${NA}"'","2026-12-10","200"]}'
sebagai produksi
cek SUKSES invoke '{"function":"TerimaBatchGabah","Args":["'"${GA}"'","200"]}'
cek SUKSES query  '{"function":"BacaAset","Args":["'"${GA}"'"]}' '"status":"DITERIMA"'
skenario_selesai

skenario_mulai S2 "Unit Produksi menggiling 100 kg beras menjadi 20 pack 5 kg ber-QR"
cek SUKSES invoke '{"function":"CatatLotBeras","Args":["'"${NL}"'","[\"'"${GA}"'\"]","100","2026-12-11","5"]}'
cek SUKSES query  '{"function":"BacaAset","Args":["'"${LOT1}"'"]}' '"jumlahPack":20'
cek SUKSES query  '{"function":"BacaAset","Args":["'"$(P "${LOT1}" 20)"'"]}' '"status":"DIKEMAS"'
skenario_selesai

skenario_mulai S3 "Pack dikirim ke Distributor A, lalu 10 pack ke Retail A1"
cek SUKSES invoke '{"function":"KirimPackLot","Args":["'"${LOT1}"'","20","distributor_a"]}'
sebagai distributor_a
cek SUKSES invoke '{"function":"TerimaPackLot","Args":["'"${LOT1}"'"]}'
cek SUKSES invoke '{"function":"KirimPackLot","Args":["'"${LOT1}"'","10","retail_a1"]}'
sebagai retail_a1
cek SUKSES invoke '{"function":"TerimaPackLot","Args":["'"${LOT1}"'"]}'
cek SUKSES query  '{"function":"BacaAset","Args":["'"$(P "${LOT1}" 1)"'"]}' '"lokasi":"retail_a1"'
skenario_selesai

skenario_mulai S4 "Konsumen melacak pack sampai sawah asal"
sebagai pengawas
cek SUKSES query  '{"function":"LacakPack","Args":["'"$(P "${LOT1}" 5)"'"]}' '"lokasiAsal":"Kp. Lebak Biru"'
cek SUKSES query  '{"function":"RiwayatAset","Args":["'"$(P "${LOT1}" 5)"'"]}' 'DI_RETAIL'
skenario_selesai

# ============================ laporan dan status ============================
skenario_mulai S5 "Konsumen melaporkan 1 pack: lot menjadi WARNING untuk Unit Produksi"
cek SUKSES invoke '{"function":"AjukanKeluhan","Args":["'"$(P "${LOT1}" 1)"'","MUTU","hash-foto-001"]}'
cek SUKSES query  '{"function":"BacaAset","Args":["'"${LOT1}"'"]}' '"status":"WARNING"'
skenario_selesai

skenario_mulai S6 "Unit Produksi memeriksa sampel dan menyatakan aman"
sebagai produksi
cek SUKSES invoke '{"function":"IsiHasilInvestigasi","Args":["'"${LOT1}"'","SELESAI","Sampel normal, kadar air 13,8 persen"]}'
cek SUKSES query  '{"function":"BacaAset","Args":["'"${LOT1}"'"]}' '"status":"NORMAL"'
skenario_selesai

skenario_mulai S7 "Retail A1 dan Distributor A masing-masing melaporkan pack di tempatnya"
sebagai retail_a1
cek SUKSES invoke '{"function":"AjukanKeluhan","Args":["'"$(P "${LOT1}" 2)"'","MUTU","hash-foto-002"]}'
sebagai distributor_a
cek SUKSES invoke '{"function":"AjukanKeluhan","Args":["'"$(P "${LOT1}" 15)"'","MUTU","hash-foto-003"]}'
cek SUKSES query  '{"function":"BacaAset","Args":["'"${LOT1}"'"]}' '"status":"WARNING"'
cek SUKSES query  '{"function":"BacaAset","Args":["KLH-'"$(P "${LOT1}" 15)"'"]}' '"jenisPelapor":"DISTRIBUTOR"'
skenario_selesai

skenario_mulai S8 "Pack keempat dan kelima dilaporkan: lot menjadi ALERT, Pengawas menarik lot"
sebagai pengawas
cek SUKSES invoke '{"function":"AjukanKeluhan","Args":["'"$(P "${LOT1}" 3)"'","MUTU","hash-foto-004"]}'
cek SUKSES query  '{"function":"BacaAset","Args":["'"${LOT1}"'"]}' '"jumlahKeluhan":4'
cek SUKSES query  '{"function":"BacaAset","Args":["'"${LOT1}"'"]}' '"status":"WARNING"'
cek SUKSES invoke '{"function":"AjukanKeluhan","Args":["'"$(P "${LOT1}" 4)"'","MUTU","hash-foto-005"]}'
cek SUKSES query  '{"function":"BacaAset","Args":["'"${LOT1}"'"]}' '"status":"ALERT"'
cek SUKSES invoke '{"function":"PeriksaBatasWaktu","Args":[]}'
cek SUKSES invoke '{"function":"PerintahTarikLot","Args":["'"${LOT1}"'","Kutu dan bau apek pada sampel audit"]}'
cek SUKSES query  '{"function":"BacaAset","Args":["'"$(P "${LOT1}" 20)"'"]}' '"status":"DITARIK"'
skenario_selesai

skenario_mulai S9 "Laporan kategori keamanan, Unit Produksi minta tarik, Pengawas menyatakan aman"
sebagai petani_b
cek SUKSES invoke '{"function":"BuatBatchGabah","Args":["'"${NB}"'","2026-12-10","150"]}'
sebagai produksi
cek SUKSES invoke '{"function":"TerimaBatchGabah","Args":["'"${GB}"'","150"]}'
cek SUKSES invoke '{"function":"CatatLotBeras","Args":["'"${NL2}"'","[\"'"${GB}"'\"]","100","2026-12-11","10"]}'
cek SUKSES invoke '{"function":"KirimPackLot","Args":["'"${LOT2}"'","10","distributor_b"]}'
sebagai distributor_b
cek SUKSES invoke '{"function":"TerimaPackLot","Args":["'"${LOT2}"'"]}'
cek SUKSES invoke '{"function":"KirimPackLot","Args":["'"${LOT2}"'","5","retail_b1"]}'
sebagai retail_b1
cek SUKSES invoke '{"function":"TerimaPackLot","Args":["'"${LOT2}"'"]}'
sebagai pengawas
cek SUKSES invoke '{"function":"AjukanKeluhan","Args":["'"$(P "${LOT2}" 1)"'","KEAMANAN","hash-foto-007"]}'
cek SUKSES query  '{"function":"BacaAset","Args":["'"${LOT2}"'"]}' '"status":"WARNING"'
sebagai produksi
cek SUKSES invoke '{"function":"IsiHasilInvestigasi","Args":["'"${LOT2}"'","MINTA_TARIK","Ada benda asing pada sampel"]}'
cek SUKSES query  '{"function":"BacaAset","Args":["'"${LOT2}"'"]}' '"status":"ALERT"'
sebagai pengawas
cek SUKSES invoke '{"function":"TutupAudit","Args":["'"${LOT2}"'","Uji ulang laboratorium normal"]}'
cek SUKSES query  '{"function":"BacaAset","Args":["'"${LOT2}"'"]}' '"status":"NORMAL"'
skenario_selesai

# ============================ penolakan ============================
skenario_mulai S10 "Retail mencoba mencatat panen"
sebagai retail_a1
cek TOLAK:AB-1 invoke '{"function":"BuatBatchGabah","Args":["1","2026-12-10","500"]}'
skenario_selesai

skenario_mulai S11 "Unit Produksi mencoba melapor dan menarik lotnya sendiri"
sebagai produksi
cek TOLAK:AB-1 invoke '{"function":"AjukanKeluhan","Args":["'"$(P "${LOT2}" 2)"'","MUTU",""]}'
cek TOLAK:AB-1 invoke '{"function":"PerintahTarikLot","Args":["'"${LOT2}"'","uji"]}'
skenario_selesai

skenario_mulai S12 "Nomor kode melompat dan nomor yang sudah terdaftar"
sebagai petani_a
cek TOLAK:AB-9 invoke '{"function":"BuatBatchGabah","Args":["'"$((NA + 2))"'","2026-12-10","100"]}'
cek TOLAK:AB-9 invoke '{"function":"BuatBatchGabah","Args":["'"${NA}"'","2026-12-10","100"]}'
skenario_selesai

skenario_mulai S13 "Pengiriman ke retail milik distributor lain, dan terima pack yang bukan untuknya"
sebagai distributor_b
cek TOLAK:AB-4 invoke '{"function":"KirimPackLot","Args":["'"${LOT2}"'","1","retail_a1"]}'
sebagai retail_b2
cek TOLAK:AB-4 invoke '{"function":"TerimaPackLot","Args":["'"${LOT2}"'"]}'
skenario_selesai

skenario_mulai S14 "Input tidak valid: berat nol, berat diterima berlebih, ukuran pack 7 kg"
sebagai petani_c
cek TOLAK:AB-3 invoke '{"function":"BuatBatchGabah","Args":["'"${NC}"'","2026-12-10","0"]}'
cek SUKSES invoke '{"function":"BuatBatchGabah","Args":["'"${NC}"'","2026-12-10","300"]}'
GC="GBH-C$(dua_digit "${NC}")"
sebagai produksi
cek TOLAK:AB-5 invoke '{"function":"TerimaBatchGabah","Args":["'"${GC}"'","350"]}'
cek SUKSES invoke '{"function":"TerimaBatchGabah","Args":["'"${GC}"'","300"]}'
cek TOLAK:AB-3 invoke '{"function":"CatatLotBeras","Args":["'"$((NL2 + 1))"'","[\"'"${GC}"'\"]","200","2026-12-11","7"]}'
skenario_selesai

skenario_mulai S15 "Laporan ganda, laporan pack di gudang distributor oleh konsumen, dan lot yang sudah ditarik"
sebagai retail_b1
cek TOLAK:AB-8 invoke '{"function":"AjukanKeluhan","Args":["'"$(P "${LOT2}" 1)"'","MUTU",""]}'
sebagai pengawas
cek TOLAK:AB-8 invoke '{"function":"AjukanKeluhan","Args":["'"$(P "${LOT2}" 10)"'","MUTU",""]}'
sebagai retail_a1
cek TOLAK:AB-7 invoke '{"function":"AjukanKeluhan","Args":["'"$(P "${LOT1}" 9)"'","MUTU",""]}'
skenario_selesai

catat ""
catat "RINGKASAN: ${LULUS} lulus, ${GAGAL} gagal dari 15 skenario. Log: ${LOG}"
catat "Catatan: kenaikan WARNING -> ALERT karena batas 2 hari diuji pada uji unit (npm test),"
catat "karena waktu transaksi di test network tidak bisa dimajukan."
