#!/usr/bin/env bash
# Menyalakan Fabric test network dengan CA dan satu channel, lalu memasang chaincode RiceTrack.
source "$(dirname "$0")/lingkungan.sh"
set -e

cd "${TN}"
./network.sh down
./network.sh up createChannel -ca -c "${CHANNEL}"
./network.sh deployCC -c "${CHANNEL}" -ccn "${CC_NAME}" -ccp "${REPO_DIR}/chaincode" -ccl javascript

echo
echo "Jaringan menyala dan chaincode ${CC_NAME} terpasang di channel ${CHANNEL}."
echo "Langkah berikutnya: skrip/2-daftar-pengguna.sh"
