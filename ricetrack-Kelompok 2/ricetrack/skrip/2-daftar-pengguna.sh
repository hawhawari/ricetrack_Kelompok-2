#!/usr/bin/env bash
# Mendaftarkan 14 identitas pelaku melalui Fabric CA test network.
# Setiap identitas membawa dua atribut di sertifikatnya:
#   ricetrack.peran = PETANI / PRODUKSI / DISTRIBUTOR / RETAIL / PENGAWAS
#   ricetrack.akun  = nama akun (petani_a, distributor_b, retail_a1, ...)
# Pemetaan organisasi: Org1 = petani, distributor, pengawas; Org2 = Unit Produksi, retail.
# Konsumen tidak punya identitas di jaringan; laporannya dikirim lewat identitas pengawas.
source "$(dirname "$0")/lingkungan.sh"

daftar() {
    local org="$1" nama="$2" peran="$3"
    local port; if [ "${org}" = "1" ]; then port=7054; else port=8054; fi
    local home="${TN}/organizations/peerOrganizations/org${org}.example.com"
    local tls="${TN}/organizations/fabric-ca/org${org}/ca-cert.pem"
    export FABRIC_CA_CLIENT_HOME="${home}/"

    echo "== ${nama} (Org${org}, peran ${peran})"
    fabric-ca-client register --caname "ca-org${org}" --id.name "${nama}" --id.secret "${nama}pw" \
        --id.type client --id.attrs "ricetrack.peran=${peran}:ecert,ricetrack.akun=${nama}:ecert" \
        --tls.certfiles "${tls}" || echo "   (sudah terdaftar, lanjut enroll)"
    fabric-ca-client enroll -u "https://${nama}:${nama}pw@localhost:${port}" --caname "ca-org${org}" \
        -M "${home}/users/${nama}@org${org}.example.com/msp" --tls.certfiles "${tls}"
    cp "${home}/msp/config.yaml" "${home}/users/${nama}@org${org}.example.com/msp/config.yaml"
}

for p in petani_a petani_b petani_c petani_d; do daftar 1 "$p" PETANI; done
daftar 2 produksi PRODUKSI
daftar 1 distributor_a DISTRIBUTOR
daftar 1 distributor_b DISTRIBUTOR
for r in retail_a1 retail_a2 retail_a3 retail_b1 retail_b2 retail_b3; do daftar 2 "$r" RETAIL; done
daftar 1 pengawas PENGAWAS

echo
echo "14 identitas siap. Langkah berikutnya: skrip/3-uji-skenario.sh"
