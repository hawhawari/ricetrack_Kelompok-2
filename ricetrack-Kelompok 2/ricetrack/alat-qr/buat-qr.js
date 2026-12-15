'use strict';

/*
 * Membuat QR Code berisi serial pack. QR Code hanya membawa serial (atau tautan berisi serial),
 * sedangkan data pack tetap diambil dari ledger melalui LacakPack.
 *
 * Pemakaian:
 *   node buat-qr.js LOT-01-0001
 *   node buat-qr.js LOT-01-0001 --url https://contoh.id/?lacak=
 */

const QRCode = require('qrcode');

const args = process.argv.slice(2);
const batchId = args[0];
const iUrl = args.indexOf('--url');
const awalanUrl = iUrl >= 0 ? args[iUrl + 1] : '';

if (!batchId || batchId.startsWith('--')) {
    console.error('Pemakaian: node buat-qr.js <serial> [--url <awalan tautan>]');
    process.exit(1);
}

const isi = awalanUrl ? `${awalanUrl}${encodeURIComponent(batchId)}` : batchId;
const berkas = `qr-${batchId.replace(/[^A-Za-z0-9_-]/g, '_')}.png`;

QRCode.toFile(berkas, isi, { errorCorrectionLevel: 'M', margin: 2, width: 400 })
    .then(() => console.log(`QR Code untuk "${isi}" disimpan sebagai ${berkas}`))
    .catch((e) => {
        console.error(e.message);
        process.exit(1);
    });
