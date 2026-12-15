#!/usr/bin/env bash
# Variabel dan fungsi bersama. Dipanggil oleh skrip lain dengan: source "$(dirname "$0")/lingkungan.sh"
# Perintah peer dan fabric-ca-client mengikuti fabric-samples/test-network dan asset-transfer-abac/README.md.

set -u

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
: "${FABRIC_SAMPLES:?Atur dulu: export FABRIC_SAMPLES=/lokasi/fabric-samples}"
TN="${FABRIC_SAMPLES}/test-network"
CHANNEL="${CHANNEL:-ricetrack-channel}"
CC_NAME="${CC_NAME:-ricetrack}"

export PATH="${FABRIC_SAMPLES}/bin:${PATH}"
export FABRIC_CFG_PATH="${FABRIC_SAMPLES}/config/"
export CORE_PEER_TLS_ENABLED=true

ORDERER_CA="${TN}/organizations/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem"
ORG1_TLS="${TN}/organizations/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt"
ORG2_TLS="${TN}/organizations/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt"

# Opsi invoke: kirim proposal ke peer Org1 dan Org2 (sesuai endorsement policy bawaan test network).
TARGET=(-o localhost:7050 --ordererTLSHostnameOverride orderer.example.com --tls --cafile "${ORDERER_CA}"
        --peerAddresses localhost:7051 --tlsRootCertFiles "${ORG1_TLS}"
        --peerAddresses localhost:9051 --tlsRootCertFiles "${ORG2_TLS}")

# pakai_identitas <1|2> <nama pengguna>  ->  mengatur variabel CORE_PEER_* untuk identitas tersebut
pakai_identitas() {
    local org="$1" nama="$2"
    export CORE_PEER_LOCALMSPID="Org${org}MSP"
    export CORE_PEER_MSPCONFIGPATH="${TN}/organizations/peerOrganizations/org${org}.example.com/users/${nama}@org${org}.example.com/msp"
    if [ "${org}" = "1" ]; then
        export CORE_PEER_TLS_ROOTCERT_FILE="${ORG1_TLS}"
        export CORE_PEER_ADDRESS=localhost:7051
    else
        export CORE_PEER_TLS_ROOTCERT_FILE="${ORG2_TLS}"
        export CORE_PEER_ADDRESS=localhost:9051
    fi
    if [ ! -d "${CORE_PEER_MSPCONFIGPATH}" ]; then
        echo "Identitas ${nama} belum ada. Jalankan skrip/2-daftar-pengguna.sh dulu." >&2
        exit 1
    fi
}

# Identitas yang dipakai skrip (lihat skrip/2-daftar-pengguna.sh). Nama identitas = nama akun di aplikasi.
# Org1 = petani, distributor, pengawas; Org2 = produksi (Unit Produksi/RMU), retail
sebagai() {
    case "$1" in
        petani_*|distributor_*|pengawas) pakai_identitas 1 "$1" ;;
        produksi|retail_*)               pakai_identitas 2 "$1" ;;
        *) echo "Akun tidak dikenal: $1" >&2; exit 1 ;;
    esac
}

# invoke '<json fungsi dan argumen>'
invoke() {
    peer chaincode invoke "${TARGET[@]}" -C "${CHANNEL}" -n "${CC_NAME}" --waitForEvent -c "$1" 2>&1
}

# query '<json fungsi dan argumen>'
query() {
    peer chaincode query -C "${CHANNEL}" -n "${CC_NAME}" -c "$1" 2>&1
}

# nomor_berikut <awalan>  ->  nomor urut berikutnya, misalnya nomor_berikut GBH-A  ->  3 bila terakhir GBH-A02
nomor_berikut() {
    local hasil
    hasil="$(peer chaincode query -C "${CHANNEL}" -n "${CC_NAME}" -c '{"function":"BacaAset","Args":["URUT-'"$1"'"]}' 2>/dev/null)"
    local terakhir
    terakhir="$(echo "${hasil}" | grep -o '"terakhir":[0-9]*' | grep -o '[0-9]*$')"
    echo $(( ${terakhir:-0} + 1 ))
}

# dua_digit 3  ->  03
dua_digit() { printf '%02d' "$1"; }
