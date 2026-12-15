'use strict';

/*
 * Penghubung ke chaincode melalui Fabric Gateway.
 * Pola koneksi mengikuti fabric-samples/asset-transfer-basic/application-gateway-javascript (Apache-2.0).
 */

const grpc = require('@grpc/grpc-js');
const { connect, hash, signers } = require('@hyperledger/fabric-gateway');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { TextDecoder } = require('node:util');

const PENGGUNA = require('./pengguna');

const utf8 = new TextDecoder();

function buatPenghubung({ fabricSamples, channel, chaincode }) {
    if (!fabricSamples) {
        throw new Error('Atur FABRIC_SAMPLES ke folder fabric-samples, atau jalankan dengan RICETRACK_MODE=tiruan.');
    }
    const orgDir = (org) => path.join(fabricSamples, 'test-network', 'organizations', 'peerOrganizations',
        `org${org}.example.com`);
    const PEER = {
        1: { endpoint: 'localhost:7051', alias: 'peer0.org1.example.com' },
        2: { endpoint: 'localhost:9051', alias: 'peer0.org2.example.com' },
    };

    const klien = {};       // satu koneksi gRPC per peer
    const gateway = {};     // satu gateway per pengguna

    function koneksiPeer(org) {
        if (!klien[org]) {
            const tls = fs.readFileSync(path.join(orgDir(org), 'peers', PEER[org].alias, 'tls', 'ca.crt'));
            klien[org] = new grpc.Client(PEER[org].endpoint, grpc.credentials.createSsl(tls), {
                'grpc.ssl_target_name_override': PEER[org].alias,
            });
        }
        return klien[org];
    }

    function berkasPertama(dir) {
        const isi = fs.readdirSync(dir);
        if (!isi.length) {
            throw new Error(`Folder kosong: ${dir}`);
        }
        return path.join(dir, isi[0]);
    }

    function kontrakUntuk(idPengguna) {
        const p = PENGGUNA.find((u) => u.id === idPengguna);
        if (!p || !p.org) {
            throw new Error(`Pengguna tidak punya identitas jaringan: ${idPengguna}`);
        }
        if (!gateway[p.id]) {
            const msp = path.join(orgDir(p.org), 'users', `${p.id}@org${p.org}.example.com`, 'msp');
            if (!fs.existsSync(msp)) {
                throw new Error(`Identitas ${p.id} belum ada. Jalankan skrip/2-daftar-pengguna.sh.`);
            }
            const sertifikat = fs.readFileSync(berkasPertama(path.join(msp, 'signcerts')));
            const kunci = crypto.createPrivateKey(fs.readFileSync(berkasPertama(path.join(msp, 'keystore'))));
            gateway[p.id] = connect({
                client: koneksiPeer(p.org),
                identity: { mspId: `Org${p.org}MSP`, credentials: sertifikat },
                signer: signers.newPrivateKeySigner(kunci),
                hash: hash.sha256,
                evaluateOptions: () => ({ deadline: Date.now() + 5000 }),
                endorseOptions: () => ({ deadline: Date.now() + 15000 }),
                submitOptions: () => ({ deadline: Date.now() + 5000 }),
                commitStatusOptions: () => ({ deadline: Date.now() + 60000 }),
            });
        }
        return gateway[p.id].getNetwork(channel).getContract(chaincode);
    }

    return {
        mode: 'fabric',
        async kirim(idPengguna, fungsi, args) {
            const hasil = await kontrakUntuk(idPengguna).submitTransaction(fungsi, ...args);
            return utf8.decode(hasil);
        },
        async baca(idPengguna, fungsi, args) {
            const hasil = await kontrakUntuk(idPengguna).evaluateTransaction(fungsi, ...args);
            return utf8.decode(hasil);
        },
        tutup() {
            Object.values(gateway).forEach((g) => g.close());
            Object.values(klien).forEach((c) => c.close());
        },
    };
}

// Ambil pesan penolakan chaincode (misalnya "[AB-4] ...") dari error Gateway.
function pesanError(e) {
    const bagian = [e.message || String(e)];
    if (Array.isArray(e.details)) {
        e.details.forEach((d) => bagian.push(d.message));
    }
    const teks = bagian.join(' | ');
    const m = teks.match(/\[AB-\d\][^|]*/);
    if (m) {
        return m[0].trim();
    }
    const tidakAda = teks.match(/(aset|batch|lot|pack|keluhan) [^|]* tidak ditemukan/);
    return tidakAda ? tidakAda[0] : teks;
}

module.exports = { buatPenghubung, pesanError };
