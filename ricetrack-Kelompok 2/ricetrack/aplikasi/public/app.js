'use strict';
/*
 * RiceTrack - tampilan aplikasi web.
 * Semua data dibaca dari chaincode melalui server (GET /api/state) dan setiap aksi
 * dikirim sebagai transaksi (POST /api/transaksi) atas nama akun yang sedang masuk.
 */
const IK = {
  rumah:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  padi:'<path d="M12 21V9"/><path d="M12 13c-3 0-5-2-5-5 3 0 5 2 5 5zM12 13c3 0 5-2 5-5-3 0-5 2-5 5zM12 9c-2 0-3.5-1.5-3.5-3.5C10.5 5.5 12 7 12 9zM12 9c2 0 3.5-1.5 3.5-3.5C13.5 5.5 12 7 12 9z"/>',
  pabrik:'<path d="M3 21V10l6 4V10l6 4V6h4v15z"/><path d="M7 17h2M12 17h2M17 17h1"/>',
  truk:'<path d="M2 6h11v10H2zM13 10h4l3 3v3h-7z"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  toko:'<path d="M4 10v10h16V10"/><path d="M3 4h18l-1.5 6h-15z"/><path d="M10 20v-5h4v5"/>',
  perisai:'<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  orang:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  qr:'<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path d="M14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z"/>',
  grafik:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  kotak:'<path d="M3 7 12 3l9 4v10l-9 4-9-4z"/><path d="m3 7 9 4 9-4M12 11v10"/>',
  daftar:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  bahaya:'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  lonceng:'<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  keluar:'<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>',
  rantai:'<path d="M10 14a4 4 0 0 0 5.6 0l3-3a4 4 0 0 0-5.6-5.6l-1 1"/><path d="M14 10a4 4 0 0 0-5.6 0l-3 3a4 4 0 0 0 5.6 5.6l1-1"/>',
  jam:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pesan:'<path d="M4 4h16v12H8l-4 4z"/>',
  daun:'<path d="M5 19c0-8 6-14 15-14 0 9-6 15-14 15"/><path d="M5 19 13 11"/>',
};

const ikon = (n, u) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"${u ? ` width="${u}" height="${u}"` : ''}>${IK[n]}</svg>`;
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const angka = (n) => Number(n).toLocaleString('id-ID');
const tgl = (d) => new Date(d).toLocaleDateString('id-ID', { day:'numeric', month:'short', year:'numeric' });
const jamTgl = (d) => new Date(d).toLocaleString('id-ID', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' });
const hariIniLokal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const JAM = 3600 * 1000;

// =====================================================================
// Akun
// =====================================================================
const SANDI = '12345';
const AKUN = [
  { id:'petani_a', peran:'PETANI', nama:'Petani A', ket:'Pak Dadang · Kp. Lebak Biru', lokasi:'Kp. Lebak Biru' },
  { id:'petani_b', peran:'PETANI', nama:'Petani B', ket:'Pak Hendra · Kp. Karasak', lokasi:'Kp. Karasak' },
  { id:'petani_c', peran:'PETANI', nama:'Petani C', ket:'Pak Ujang · Kp. Cigugur', lokasi:'Kp. Cigugur' },
  { id:'petani_d', peran:'PETANI', nama:'Petani D', ket:'Pak Asep · Kp. Babakan', lokasi:'Kp. Babakan' },
  { id:'produksi', peran:'PRODUKSI', nama:'Unit Produksi', ket:'RMU Ciheulang' },
  { id:'distributor_a', peran:'DISTRIBUTOR', nama:'Distributor A', ket:'Wilayah Ciparay' },
  { id:'distributor_b', peran:'DISTRIBUTOR', nama:'Distributor B', ket:'Wilayah Majalaya' },
  { id:'retail_a1', peran:'RETAIL', nama:'Retail A1', ket:'Toko Berkah', distributor:'distributor_a' },
  { id:'retail_a2', peran:'RETAIL', nama:'Retail A2', ket:'Toko Sumber Rezeki', distributor:'distributor_a' },
  { id:'retail_a3', peran:'RETAIL', nama:'Retail A3', ket:'Warung Bu Imas', distributor:'distributor_a' },
  { id:'retail_b1', peran:'RETAIL', nama:'Retail B1', ket:'Toko Sejahtera', distributor:'distributor_b' },
  { id:'retail_b2', peran:'RETAIL', nama:'Retail B2', ket:'Toko Barokah', distributor:'distributor_b' },
  { id:'retail_b3', peran:'RETAIL', nama:'Retail B3', ket:'Minimarket Majalaya', distributor:'distributor_b' },
  { id:'pengawas', peran:'PENGAWAS', nama:'Pengawas Pangan', ket:'Dinas Pangan Kab. Bandung' },
  { id:'konsumen', peran:'KONSUMEN', nama:'Konsumen', ket:'Rina' },
];
const PERAN = [
  ['PETANI','Petani','padi'], ['PRODUKSI','Unit Produksi','pabrik'], ['DISTRIBUTOR','Distributor','truk'],
  ['RETAIL','Retail','toko'], ['PENGAWAS','Pengawas Pangan','perisai'], ['KONSUMEN','Konsumen','orang'],
];
const akun = (id) => AKUN.find((a) => a.id === id) || { nama: id, ket: '' };
const namaPendek = (id) => akun(id).nama;
const retailDari = (dist) => AKUN.filter((a) => a.distributor === dist);

// =====================================================================
// Data dari ledger
// =====================================================================
const D = { gabah: [], lot: [], keluhan: [], blok: [], riwayatKonsumen: [] };
try { D.riwayatKonsumen = JSON.parse(localStorage.getItem('ricetrack-riwayat') || '[]'); } catch (e) { D.riwayatKonsumen = []; }
const simpanRiwayat = () => { try { localStorage.setItem('ricetrack-riwayat', JSON.stringify(D.riwayatKonsumen.slice(0, 50))); } catch (e) { /* abaikan */ } };
const serial = (lot, i) => `${lot}-${String(i + 1).padStart(4, '0')}`;

async function api(url, opsi = {}) {
  const r = await fetch(url, { credentials: 'same-origin', ...opsi, headers: { 'Content-Type': 'application/json', ...(opsi.headers || {}) } });
  let d; try { d = await r.json(); } catch (e) { throw new Error('Server tidak merespons dengan benar.'); }
  if (!d.ok) { const e = new Error(d.pesan || 'Terjadi kesalahan.'); e.kode = d.kode; throw e; }
  return d.data;
}
// Pesan penolakan chaincode "[AB-x] ..." ditampilkan tanpa kode aturannya
const pesanRapi = (e) => { const t = String(e.message || e).replace(/^\[AB-\d+\]\s*/, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
async function muat() { Object.assign(D, await api('/api/state')); }
async function transaksi(fungsi, args, uraian) {
  return api('/api/transaksi', { method: 'POST', body: JSON.stringify({ fungsi, args: args.map(String), uraian }) });
}
// Jalankan aksi: kunci tombol, kirim transaksi, muat ulang data, lalu tampilkan ulang
let SIBUK = false;
async function jalankan(fn, sukses) {
  if (SIBUK) return; SIBUK = true; document.body.classList.add('sibuk');
  try { const h = await fn(); await muat(); if (sukses) sukses(h); }
  catch (e) { toast('Transaksi ditolak', pesanRapi(e), true); }
  finally { SIBUK = false; document.body.classList.remove('sibuk'); }
}

// =====================================================================
// Aturan keluhan (alert dua tingkat)
// =====================================================================
const jmlKeluhan = (l) => D.keluhan.filter((x) => x.lot === l.id).length;
const BATAS_JAM = 48; // batas pemeriksaan Unit Produksi: 2 hari
const sisaJam = (l) => (l.status === 'WARNING' && l.warningSejak ? Math.max(0, BATAS_JAM - (Date.now() - l.warningSejak) / JAM) : null);

// =====================================================================
// Komponen
// =====================================================================
function toast(judul, isi, gagal) { const d = document.createElement('div'); d.className = 'toast' + (gagal ? ' gagal' : '');
  d.innerHTML = `<b>${esc(judul)}</b>${esc(isi || '')}`; $('#toast').appendChild(d); setTimeout(() => d.remove(), 4500); }
const LABEL_ST = { NORMAL:'Aman', WARNING:'Warning', ALERT:'Alert', DITARIK:'Ditarik' };
const lencana = (s) => `<span class="lencana st-${s}">${LABEL_ST[s]}</span>`;
const lencanaInfo = (t) => `<span class="lencana st-info">${esc(t)}</span>`;
const kartu = (judul, ket, isi, kanan = '') => `<div class="kartu"><div class="kepala-kartu"><div><h2>${judul}</h2>${ket ? `<p class="ket">${ket}</p>` : ''}</div>${kanan}</div>${isi}</div>`;
function tabel(kolom, baris, kosong) {
  if (!baris.length) return `<div class="kosong">${esc(kosong)}</div>`;
  const label = kolom.map((c) => c.replace(/<[^>]+>/g, ''));
  return `<div class="tabel-geser"><table class="responsif"><thead><tr>${kolom.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${baris.map((b) => `<tr>${b.map((c, i) => `<td data-label="${esc(label[i])}"><div class="sel">${c}</div></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const stat = (w, ik, nilai, teks) => `<div class="stat"><div class="ikon c-${w}">${ikon(ik)}</div><div><b>${nilai}</b><span>${teks}</span></div></div>`;
const grid = (...isi) => `<div class="grid-stat">${isi.join('')}</div>`;
function bukaDialog(html) { $('#dialog-isi').innerHTML = html + '<div class="aksi"><button class="b-kedua" onclick="document.getElementById(\'dialog\').close()">Tutup</button></div>'; $('#dialog').showModal(); }
const pilihan = (id, opsi) => `<select id="${id}">${opsi.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select>`;
const packDi = (l, lokasi, st) => l.pack.filter((p) => p.lokasi === lokasi && (!st || p.status === st)).length;
const packMenuju = (l, ke) => l.pack.filter((p) => p.status === 'DIKIRIM' && p.menuju === ke).length;

// grafik
const WARNA_ST = { NORMAL:'var(--hijau)', WARNING:'var(--kuning)', ALERT:'var(--merah)', DITARIK:'#9aa09c' };
function grafikBatang(data) {
  const W = 520, H = 220, kiri = 12, bawah = 30, maks = Math.max(3, ...data.map((d) => d.nilai)) * 1.15, lebar = (W - kiri - 10) / data.length;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%">`;
  for (let i = 0; i <= 3; i++) { const y = 10 + (H - bawah - 10) * i / 3; s += `<line x1="${kiri}" x2="${W}" y1="${y}" y2="${y}" stroke="#eeede7"/>`; }
  data.forEach((d, i) => { const h = (H - bawah - 10) * d.nilai / maks, x = kiri + i * lebar + lebar * 0.22, w = lebar * 0.56, y = H - bawah - h;
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${d.warna}"/><text x="${x + w / 2}" y="${y - 6}" font-size="12" font-weight="700" text-anchor="middle" fill="#1d2420">${d.nilai}</text>
      <text x="${x + w / 2}" y="${H - 10}" font-size="11" text-anchor="middle" fill="#6b746e">${esc(d.label)}</text>`; });
  return s + '</svg>';
}
function grafikDonat(data, satuan) {
  const total = data.reduce((a, d) => a + d.nilai, 0) || 1, r = 62, c = 2 * Math.PI * r; let off = 0;
  let s = `<svg viewBox="0 0 180 180" width="170" height="170" style="display:block;margin:auto"><circle cx="90" cy="90" r="${r}" fill="none" stroke="#efeee8" stroke-width="22"/>`;
  data.forEach((d) => { const pj = c * d.nilai / total; if (d.nilai) s += `<circle cx="90" cy="90" r="${r}" fill="none" stroke="${d.warna}" stroke-width="22" stroke-dasharray="${pj} ${c - pj}" stroke-dashoffset="${-off}" transform="rotate(-90 90 90)"/>`; off += pj; });
  s += `<text x="90" y="88" text-anchor="middle" font-size="26" font-weight="800" fill="#1d2420">${data.reduce((a, d) => a + d.nilai, 0)}</text><text x="90" y="108" text-anchor="middle" font-size="11" fill="#6b746e">${satuan}</text></svg>`;
  return s + `<div class="legenda" style="justify-content:center">${data.map((d) => `<span><i style="background:${d.warna}"></i>${d.label} (${d.nilai})</span>`).join('')}</div>`;
}
function grafikGaris(titik) {
  const W = 520, H = 190, kiri = 14, bawah = 28, maks = Math.max(3, ...titik.map((t) => t.nilai)) * 1.15;
  const x = (i) => kiri + i * (W - kiri - 14) / (titik.length - 1), y = (v) => 12 + (H - bawah - 12) * (1 - v / maks);
  const jalur = titik.map((t, i) => `${i ? 'L' : 'M'}${x(i)},${y(t.nilai)}`).join(' ');
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%"><path d="${jalur} L${x(titik.length - 1)},${H - bawah} L${x(0)},${H - bawah} Z" fill="rgba(47,107,63,.10)"/><path d="${jalur}" fill="none" stroke="var(--hijau)" stroke-width="2.5"/>`;
  titik.forEach((t, i) => { s += `<circle cx="${x(i)}" cy="${y(t.nilai)}" r="4" fill="#fff" stroke="var(--hijau)" stroke-width="2"/><text x="${x(i)}" y="${y(t.nilai) - 9}" font-size="11" font-weight="700" text-anchor="middle">${t.nilai || ''}</text><text x="${x(i)}" y="${H - 8}" font-size="11" text-anchor="middle" fill="#6b746e">${t.label}</text>`; });
  return s + '</svg>';
}
function batangMendatar(baris) { // [[label, nilai, warna]]
  const maks = Math.max(1, ...baris.map((b) => b[1]));
  return baris.map(([lab, v, w]) => `<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;font-size:12.5px"><span>${lab}</span><b>${angka(v)} pack</b></div><div class="batang"><i style="width:${(v / maks * 100).toFixed(1)}%;background:${w}"></i></div></div>`).join('');
}

// =====================================================================
// Halaman per peran
// =====================================================================
let SESI = null, HAL = 'beranda';
const PENDEK = { 'Catat panen':'Panen', 'Terima gabah':'Terima', 'Produksi & kemas':'Kemas', 'Kirim ke distributor':'Kirim', 'Laporan masuk':'Laporan',
  'Barang masuk':'Masuk', 'Kirim ke retail':'Kirim', 'Lapor keluhan':'Lapor', 'Riwayat transaksi':'Riwayat' };
const MENU = {
  PETANI: [['beranda','Beranda','rumah'],['panen','Catat panen','padi']],
  PRODUKSI: [['beranda','Beranda','rumah'],['terima','Terima gabah','kotak'],['kemas','Produksi & kemas','pabrik'],['kirim','Kirim ke distributor','truk'],['laporan','Laporan masuk','pesan']],
  DISTRIBUTOR: [['beranda','Beranda','rumah'],['masuk','Barang masuk','kotak'],['kirim','Kirim ke retail','truk'],['lapor','Lapor keluhan','pesan']],
  RETAIL: [['beranda','Beranda','rumah'],['masuk','Barang masuk','kotak'],['lapor','Lapor keluhan','pesan']],
  PENGAWAS: [['beranda','Beranda','grafik'],['alert','Alert','bahaya'],['riwayat','Riwayat transaksi','rantai']],
};
const JUDUL = {
  panen:['Catat panen','Daftarkan gabah hasil panen agar dapat dijemput Unit Produksi'],
  terima:['Terima gabah','Konfirmasi gabah yang dijemput dari petani'],
  kemas:['Produksi & kemas','Giling gabah, kemas menjadi pack, dan cetak label QR'],
  kirim:['Kirim pack','Kirim pack ke tujuan berikutnya'],
  laporan:['Laporan masuk','Laporan masalah dari distributor, retail, dan konsumen'],
  masuk:['Barang masuk','Konfirmasi pack yang tiba'],
  lapor:['Lapor keluhan','Laporan dikirim langsung ke Unit Produksi'],
  alert:['Alert','Lot yang perlu diaudit dan diputuskan'],
  lot:['Semua lot','Status setiap lot beras'],
  riwayat:['Riwayat transaksi','Semua transaksi yang tercatat di blockchain'],
};

// ---------- PETANI ----------
function petaniBeranda() {
  const g = D.gabah.filter((x) => x.petani === SESI.id);
  return grid(stat('hijau','padi', g.length, 'Batch panen'), stat('biru','kotak', angka(g.reduce((a, x) => a + x.kg, 0)) + ' kg', 'Total gabah'),
    stat('kuning','jam', g.filter((x) => x.status === 'DIPANEN').length, 'Menunggu dijemput'))
  + kartu('Riwayat panen saya', '', tabel(['Batch','Tanggal panen','Berat','Status'], g.map((x) => [`<b class="mono">${x.id}</b>`, tgl(x.panen), angka(x.kg) + ' kg',
    lencanaInfo({ DIPANEN:'Menunggu dijemput', DITERIMA:'Diterima Unit Produksi', DIOLAH:`Sudah diolah (${x.lot})` }[x.status])]), 'Belum ada panen. Catat panen pertama Anda.'),
    `<button class="b-utama b-kecil" onclick="buka('panen')">+ Catat panen</button>`);
}
// Input kode berurutan: awalan terkunci, hanya nomor urut yang diisi.
function inputKode(id, awalan, daftarId, pad) {
  return `<div class="grup-kode"><span>${awalan}</span><input id="${id}" inputmode="numeric" value="${String(nomorBerikutDari(awalan, daftarId)).padStart(pad, '0')}"
    oninput="cekKode('${id}','${awalan}',${pad})"></div><small class="ket" id="${id}-cek">${kodeSebelumDari(awalan, daftarId, pad)}</small>`;
}
const DAFTAR_KODE = {};
function nomorBerikutDari(awalan, daftarId) { DAFTAR_KODE[awalan] = daftarId; const n = daftarId.filter((x) => x.startsWith(awalan)).map((x) => Number(x.slice(awalan.length)) || 0); return (n.length ? Math.max(...n) : 0) + 1; }
function kodeSebelumDari(awalan, daftarId, pad) { const nb = nomorBerikutDari(awalan, daftarId); return nb > 1 ? `Kode sebelumnya: ${awalan}${String(nb - 1).padStart(pad, '0')}` : 'Belum ada kode sebelumnya'; }
function periksaKode(id, awalan, pad) {
  const daftar = DAFTAR_KODE[awalan] || [], teks = ($('#' + id).value || '').trim(), nb = nomorBerikutDari(awalan, daftar), sebelum = kodeSebelumDari(awalan, daftar, pad);
  if (!/^\d{1,3}$/.test(teks) || Number(teks) < 1) return { ok: false, pesan: `Isi dengan angka. ${sebelum}` };
  const kode = `${awalan}${String(Number(teks)).padStart(pad, '0')}`;
  if (daftar.includes(kode)) return { ok: false, pesan: `${kode} sudah terdaftar. ${sebelum}` };
  if (Number(teks) > nb) return { ok: false, pesan: `Nomor tidak boleh melompat. ${sebelum}` };
  return { ok: true, kode, pesan: sebelum };
}
window.cekKode = (id, awalan, pad) => { const h = periksaKode(id, awalan, pad), el = $(`#${id}-cek`); el.textContent = h.pesan; el.style.color = h.ok ? '' : 'var(--merah)'; };

const awalanBatch = () => `GBH-${SESI.id.slice(-1).toUpperCase()}`;
window.aksiPanen = () => { const h = periksaKode('f-no', awalanBatch(), 2), kg = Number($('#f-kg').value), t = $('#f-tgl').value;
  if (!h.ok) return toast('Kode batch tidak valid', h.pesan, true);
  if (!(kg > 0)) return toast('Data belum lengkap', 'Berat gabah wajib diisi.', true);
  if (!t) return toast('Data belum lengkap', 'Tanggal panen wajib diisi.', true);
  jalankan(() => transaksi('BuatBatchGabah', [Number(h.kode.slice(-2)), t, kg]), () => { toast('Panen tersimpan', `${h.kode} · ${angka(kg)} kg`); buka('beranda'); }); };
function petaniPanen() {
  return kartu('Data panen', `Lokasi sawah: <b>${esc(akun(SESI.id).lokasi)}</b>`, `<div class="form-grid">
      <label>Kode batch${inputKode('f-no', awalanBatch(), D.gabah.map((g) => g.id), 2)}</label>
      <label>Tanggal panen<input id="f-tgl" type="date" value="${hariIniLokal()}"></label>
      <label>Berat gabah (kg)<input id="f-kg" type="number" value="1000" min="1"></label></div>
    <div class="aksi"><button class="b-utama" onclick="aksiPanen()">Simpan</button></div>`);
}
// ---------- UNIT PRODUKSI ----------
function produksiBeranda() {
  return grid(stat('kuning','padi', D.gabah.filter((g) => g.status === 'DIPANEN').length, 'Gabah menunggu dijemput'),
    stat('hijau','kotak', D.gabah.filter((g) => g.status === 'DITERIMA').length, 'Gabah siap digiling'),
    stat('ungu','pabrik', D.lot.reduce((a, l) => a + packDi(l, 'produksi', 'DIKEMAS'), 0), 'Pack siap kirim'),
    stat('merah','pesan', D.keluhan.length, 'Laporan masuk'))
  + kartu('Lot produksi', '', tabelLotSederhana(D.lot));
}
function tabelLotSederhana(daftar, aksi) {
  return tabel(['Lot','Asal gabah','Isi','Keluhan','Status',''], daftar.map((l) => [`<b class="mono">${l.id}</b>`,
    esc(l.asal.map((g) => `${g} (${namaPendek(D.gabah.find((x) => x.id === g)?.petani)})`).join(', ')), `${l.jumlahPack} pack × ${l.ukuran} kg`,
    `${jmlKeluhan(l)} pack dilaporkan`, lencana(l.status) + (sisaJam(l) !== null ? `<div class="ket">sisa ${Math.floor(sisaJam(l))} jam</div>` : ''),
    `<button class="b-kedua b-kecil" onclick="detailLot('${l.id}')">Detail</button>${aksi ? aksi(l) : ''}`]), 'Belum ada lot.');
}
function produksiTerima() {
  return kartu('Gabah menunggu dijemput', 'Isi berat yang benar-benar diterima, lalu klik Terima.',
    tabel(['Batch','Petani','Tanggal panen','Berat tercatat','Berat diterima',''], D.gabah.filter((g) => g.status === 'DIPANEN').map((g) => [`<b class="mono">${g.id}</b>`,
      esc(`${namaPendek(g.petani)} · ${akun(g.petani).lokasi}`), tgl(g.panen), angka(g.kg) + ' kg', `<input type="number" id="t-${g.id}" value="${g.kg}" style="max-width:110px">`,
      `<button class="b-utama b-kecil" onclick="aksiTerimaGabah('${g.id}')">Terima</button>`]), 'Tidak ada gabah yang menunggu dijemput.'));
}
window.aksiTerimaGabah = (id) => { const g = D.gabah.find((x) => x.id === id), v = Number($(`#t-${id}`).value);
  if (!(v > 0) || v > g.kg) return toast('Berat tidak sesuai', `Berat diterima tidak boleh lebih dari ${angka(g.kg)} kg.`, true);
  jalankan(() => transaksi('TerimaBatchGabah', [id, v]), () => { toast('Gabah diterima', `${id} · ${angka(v)} kg`); render(); }); };
function produksiKemas() {
  const siap = D.gabah.filter((g) => g.status === 'DITERIMA');
  return kartu('1. Pilih gabah yang digiling', '', siap.length ? tabel(['','Batch','Petani','Berat'], siap.map((g) => [`<input type="checkbox" class="pg" value="${g.id}" data-kg="${g.kg}" style="width:auto">`,
      `<b class="mono">${g.id}</b>`, esc(namaPendek(g.petani)), angka(g.kg) + ' kg']), '') : '<div class="kosong">Belum ada gabah yang siap digiling. Terima gabah terlebih dahulu.</div>')
  + (siap.length ? kartu('2. Hasil penggilingan', 'Jumlah pack dihitung otomatis. Setiap pack mendapat QR sendiri.', `<div class="form-grid">
      <label>Kode lot${inputKode('g-no', 'LOT-', D.lot.map((l) => l.id), 2)}</label>
      <label>Berat beras (kg)<input id="g-kg" type="number" value="600" oninput="infoPack()"></label>
      <label>Ukuran pack${pilihan('g-uk', [['5','5 kg'],['10','10 kg']])}</label></div>
    <div class="aksi"><button class="b-utama" onclick="aksiKemas()">Simpan & cetak label QR</button><span class="ket" id="g-info"></span></div>`) : '');
}
window.infoPack = () => { const kg = Number($('#g-kg')?.value || 0), uk = Number($('#g-uk')?.value || 5); if ($('#g-info')) $('#g-info').textContent = kg > 0 ? `= ${Math.floor(kg / uk)} pack` : ''; };
window.aksiKemas = () => { const pilih = [...document.querySelectorAll('.pg:checked')], kg = Number($('#g-kg').value), uk = Number($('#g-uk').value), hk = periksaKode('g-no', 'LOT-', 2), id = hk.kode;
  if (!pilih.length) return toast('Pilih gabah', 'Centang minimal satu batch gabah.', true);
  const total = pilih.reduce((a, c) => a + Number(c.dataset.kg), 0);
  if (!(kg > 0) || kg > total) return toast('Berat tidak sesuai', `Berat beras harus 1 sampai ${angka(total)} kg (total gabah).`, true);
  if (kg < uk) return toast('Berat tidak sesuai', `Berat beras kurang dari satu pack ${uk} kg.`, true);
  if (!hk.ok) return toast('Kode lot tidak valid', hk.pesan, true);
  jalankan(() => transaksi('CatatLotBeras', [Number(id.slice(4)), JSON.stringify(pilih.map((c) => c.value)), kg, hariIniLokal(), uk]),
    () => { const l = D.lot.find((x) => x.id === id); toast('Lot tersimpan', `${id} · ${l ? l.jumlahPack : Math.floor(kg / uk)} pack ${uk} kg`); render(); labelQR(id); }); };
function produksiKirim() {
  const daftar = D.lot.filter((l) => packDi(l, 'produksi', 'DIKEMAS') > 0);
  return kartu('Kirim ke distributor', 'Pilih jumlah pack dan distributor tujuan.', tabel(['Lot','Siap kirim','Jumlah','Tujuan',''], daftar.map((l) => {
    const t = packDi(l, 'produksi', 'DIKEMAS');
    return [`<b class="mono">${l.id}</b>`, `${t} pack`, `<input type="number" id="j-${l.id}" value="${t}" min="1" max="${t}" style="max-width:90px">`,
      pilihan(`d-${l.id}`, [['distributor_a','Distributor A'],['distributor_b','Distributor B']]), `<button class="b-utama b-kecil" onclick="aksiKirim('${l.id}','produksi','DIKEMAS')">Kirim</button>`]; }),
    'Belum ada pack yang siap dikirim.'))
  + kartu('Dalam perjalanan', '', tabel(['Lot','Tujuan','Jumlah'], D.lot.flatMap((l) => ['distributor_a','distributor_b'].filter((d) => packMenuju(l, d)).map((d) => [`<b class="mono">${l.id}</b>`, namaPendek(d), `${packMenuju(l, d)} pack`])), 'Tidak ada pengiriman.'));
}
window.aksiKirim = (lotId, dari, st) => { const l = D.lot.find((x) => x.id === lotId), j = Number($(`#j-${lotId}`).value), ke = $(`#d-${lotId}`).value;
  if (!(j > 0) || !Number.isInteger(j) || j > packDi(l, dari, st)) return toast('Jumlah tidak sesuai', 'Periksa jumlah pack.', true);
  jalankan(() => transaksi('KirimPackLot', [lotId, j, ke]), () => { toast('Pack dikirim', `${j} pack ${lotId} → ${namaPendek(ke)}`); render(); }); };
function produksiLaporan() {
  const w = D.lot.filter((l) => l.status === 'WARNING');
  return kartu('Lot yang harus diperiksa', 'Lot menjadi Warning sejak ada 1 pack dilaporkan (1–4 pack), dan Alert bila mencapai 5 pack. Periksa sampel beras, lalu isi hasilnya maksimal 2 hari (48 jam). Bila tidak diisi, lot otomatis diteruskan ke Pengawas Pangan.',
    w.length ? `<div class="feed">${w.map((l) => { const sj = sisaJam(l); return `<div class="alert-item">
      <div class="baris"><b class="mono">${l.id}</b>${lencana('WARNING')}</div><div class="ket">${esc(l.alasan)}</div>
      <div><div class="baris" style="font-size:12px"><span>Sisa waktu pemeriksaan</span><b>${Math.floor(sj)} jam</b></div><div class="batang"><i style="width:${(100 - sj / BATAS_JAM * 100).toFixed(0)}%"></i></div></div>
      <label>Hasil pemeriksaan${pilihan(`h-${l.id}`, [['SELESAI','Aman / sudah diperbaiki'],['TARIK','Bermasalah, minta ditarik']])}</label>
      <label>Catatan pemeriksaan<textarea id="c-${l.id}" rows="2" placeholder="Contoh: sampel normal, kadar air 13,8%"></textarea></label>
      <div class="aksi" style="margin-top:4px"><button class="b-utama" onclick="aksiCek('${l.id}')">Kirim hasil</button><button class="b-kedua" onclick="detailLot('${l.id}')">Lihat keluhan</button></div></div>`; }).join('')}</div>`
    : '<div class="kosong">Tidak ada lot yang perlu dicek. Semua aman.</div>')
  + (() => {
    const semua = [...D.keluhan].sort((a, b) => b.waktu - a.waktu), tampil = semua.filter((x) => FILTER_LAPORAN === 'SEMUA' || jenisPelapor(x) === FILTER_LAPORAN);
    const tombol = [['SEMUA','Semua']].concat(Object.entries(SUMBER).map(([k, v]) => [k, v[0]])).map(([k, t]) => {
      const n = k === 'SEMUA' ? semua.length : semua.filter((x) => jenisPelapor(x) === k).length;
      return `<button class="${FILTER_LAPORAN === k ? 'b-utama' : 'b-kedua'} b-kecil" onclick="filterLaporan('${k}')">${t} (${n})</button>`; }).join('');
    return kartu('Semua laporan masuk', 'Setiap laporan menunjukkan sumbernya: konsumen, retail, atau distributor.', `<div class="aksi" style="margin:0 0 12px">${tombol}</div>`
      + tabel(['Waktu','Sumber laporan','Pack','Masalah','Status lot'], tampil.map((x) => { const l = D.lot.find((y) => y.id === x.lot);
        return [`<span style="white-space:nowrap">${tgl(x.waktu)}</span><div class="ket">${new Date(x.waktu).toLocaleTimeString('id-ID', { hour:'2-digit', minute:'2-digit' })}</div>`, selPelapor(x),
          `<span class="mono" style="white-space:nowrap">${x.serial}</span><div class="ket">${x.lot}</div>`, `<b style="font-size:12.5px">${x.kategori}</b><div>${esc(x.uraian)}</div>`, lencana(l.status)]; }),
        'Tidak ada laporan dari sumber ini.'));
  })();
}
window.aksiCek = (id) => { const h = $(`#h-${id}`).value, c = $(`#c-${id}`).value.trim();
  if (!c) return toast('Catatan wajib diisi', 'Tuliskan hasil pemeriksaan singkat.', true);
  jalankan(() => transaksi('IsiHasilInvestigasi', [id, h === 'SELESAI' ? 'SELESAI' : 'MINTA_TARIK', c]), () => {
    const l = D.lot.find((x) => x.id === id); toast('Hasil terkirim', `${id}: ${LABEL_ST[l.status]}`); render(); }); };
// ---------- DISTRIBUTOR ----------
function distribusiPerRetail(dist) {
  return retailDari(dist).map((r) => [r.nama, D.lot.reduce((a, l) => a + packDi(l, r.id, 'DI_RETAIL'), 0), 'var(--hijau)']);
}
function distributorBeranda() {
  const masuk = D.lot.reduce((a, l) => a + packMenuju(l, SESI.id), 0), gudang = D.lot.reduce((a, l) => a + packDi(l, SESI.id, 'DI_DISTRIBUTOR'), 0);
  const kirim = D.lot.reduce((a, l) => a + retailDari(SESI.id).reduce((b, r) => b + packMenuju(l, r.id), 0), 0);
  return grid(stat('kuning','kotak', masuk, 'Pack akan tiba'), stat('biru','kotak', gudang, 'Pack di gudang'), stat('ungu','truk', kirim, 'Dalam perjalanan ke retail'))
  + `<div class="dua-sama">${kartu('Stok di retail binaan', 'Jumlah pack yang sudah ada di toko.', batangMendatar(distribusiPerRetail(SESI.id)))}
     ${kartu('Retail binaan', '', tabel(['Retail','Toko'], retailDari(SESI.id).map((r) => [`<b>${r.nama}</b>`, esc(r.ket)]), ''))}</div>`;
}
function distributorMasuk() {
  return kartu('Pack dari Unit Produksi', '', tabel(['Lot','Jumlah',''], D.lot.filter((l) => packMenuju(l, SESI.id)).map((l) => [`<b class="mono">${l.id}</b>`, `${packMenuju(l, SESI.id)} pack`,
    `<button class="b-utama b-kecil" onclick="aksiTerimaPack('${l.id}','DI_DISTRIBUTOR')">Terima semua</button>`]), 'Tidak ada pack yang akan tiba.'));
}
window.aksiTerimaPack = (lotId) => { const j = D.lot.find((x) => x.id === lotId) ? packMenuju(D.lot.find((x) => x.id === lotId), SESI.id) : 0;
  jalankan(() => transaksi('TerimaPackLot', [lotId]), () => { toast('Pack diterima', `${j} pack ${lotId}`); render(); }); };
function distributorKirim() {
  const daftar = D.lot.filter((l) => packDi(l, SESI.id, 'DI_DISTRIBUTOR') > 0 && l.status !== 'DITARIK');
  return kartu('Kirim ke retail', 'Pilih jumlah pack dan toko tujuan.', tabel(['Lot','Di gudang','Jumlah','Tujuan',''], daftar.map((l) => { const t = packDi(l, SESI.id, 'DI_DISTRIBUTOR');
    return [`<b class="mono">${l.id}</b>`, `${t} pack`, `<input type="number" id="j-${l.id}" value="${Math.min(t, 20)}" min="1" max="${t}" style="max-width:90px">`,
      pilihan(`d-${l.id}`, retailDari(SESI.id).map((r) => [r.id, `${r.nama} · ${r.ket}`])), `<button class="b-utama b-kecil" onclick="aksiKirim('${l.id}','${SESI.id}','DI_DISTRIBUTOR')">Kirim</button>`]; }),
    'Gudang kosong.'));
}

// ---------- sumber laporan ----------
const SUMBER = { KONSUMEN:['Konsumen','c-ungu'], RETAIL:['Retail','c-biru'], DISTRIBUTOR:['Distributor','c-kuning'] };
const jenisPelapor = (x) => (x.pelapor === 'Konsumen' ? 'KONSUMEN' : x.pelapor.startsWith('Retail') ? 'RETAIL' : 'DISTRIBUTOR');
function selPelapor(x) {
  const j = jenisPelapor(x), [lab, w] = SUMBER[j], tempat = akun(x.toko);
  const ket = j === 'KONSUMEN' ? `Dibeli di ${tempat.nama} · ${tempat.ket}` : `${tempat.nama} · ${tempat.ket}`;
  return `<span class="lencana ${w}" style="font-size:11px">${lab}</span><div style="font-size:12.5px;margin-top:4px">${esc(ket)}</div>`;
}
let FILTER_LAPORAN = 'SEMUA';
window.filterLaporan = (f) => { FILTER_LAPORAN = f; render(); };

// ---------- RETAIL ----------
function retailBeranda() {
  const stok = D.lot.reduce((a, l) => a + packDi(l, SESI.id, 'DI_RETAIL'), 0), masuk = D.lot.reduce((a, l) => a + packMenuju(l, SESI.id), 0);
  const kel = D.keluhan.filter((k) => k.pelapor === SESI.nama);
  return grid(stat('hijau','toko', stok, 'Pack di toko'), stat('kuning','kotak', masuk, 'Pack akan tiba'), stat('merah','pesan', kel.length, 'Laporan dikirim'))
  + kartu('Stok per lot', '', tabel(['Lot','Ukuran','Stok','Status lot'], D.lot.filter((l) => packDi(l, SESI.id)).map((l) => [`<b class="mono">${l.id}</b>`, l.ukuran + ' kg',
      `${packDi(l, SESI.id, 'DI_RETAIL')} pack`, l.status === 'DITARIK' ? `${lencana('DITARIK')}<div class="ket">Turunkan dari rak</div>` : lencana(l.status)]), 'Belum ada stok.'));
}
function retailMasuk() {
  return kartu(`Pack dari ${namaPendek(akun(SESI.id).distributor)}`, '', tabel(['Lot','Jumlah',''], D.lot.filter((l) => packMenuju(l, SESI.id)).map((l) => [`<b class="mono">${l.id}</b>`,
    `${packMenuju(l, SESI.id)} pack`, `<button class="b-utama b-kecil" onclick="aksiTerimaPack('${l.id}','DI_RETAIL')">Terima semua</button>`]), 'Tidak ada pack yang akan tiba.'));
}
function halLapor() {
  const stDi = SESI.peran === 'RETAIL' ? 'DI_RETAIL' : 'DI_DISTRIBUTOR';
  const daftar = []; D.lot.forEach((l) => l.pack.forEach((p, i) => { if (p.lokasi === SESI.id && p.status === stDi && !p.dikeluhkan && daftar.length < 80) daftar.push(serial(l.id, i)); }));
  const ket = SESI.peran === 'RETAIL' ? 'Gunakan saat pack dibuka untuk dijual eceran dan ditemukan masalah.' : 'Gunakan bila ditemukan pack rusak atau bermasalah di gudang.';
  return kartu('Laporkan masalah ke Unit Produksi', `${ket} Satu pack hanya bisa dilaporkan sekali.`, `
    <div class="form-grid"><label>Serial pack<input id="r-s" list="r-daftar" placeholder="Pilih atau ketik serial"></label><datalist id="r-daftar">${daftar.map((x) => `<option value="${x}">`).join('')}</datalist>
      <label>Jenis masalah${pilihan('r-k', [['Mutu','Mutu'],['Keamanan','Keamanan']])}<small class="ket">Mutu: kutu, apek, patah, kusam, kemasan rusak. Keamanan: benda tajam, bau kimia.</small></label></div>
    <label style="margin-top:12px">Uraian<textarea id="r-u" placeholder="Contoh: kemasan sobek, beras berbau apek"></textarea></label>
    <div class="aksi"><button class="b-bahaya" onclick="aksiKeluhan($('#r-s').value,$('#r-k').value,$('#r-u').value,'${SESI.nama}')">Kirim ke Unit Produksi</button></div>`)
  + kartu('Laporan yang sudah dikirim', '', tabel(['Serial','Jenis','Waktu','Uraian'], D.keluhan.filter((k) => k.pelapor === SESI.nama).map((k) => [`<span class="mono">${k.serial}</span>`, k.kategori, jamTgl(k.waktu), esc(k.uraian)]), 'Belum ada laporan.'));
}
function cariPack(s) { const m = /^(.*)-(\d{4})$/.exec(String(s || '').trim()); if (!m) return null; const l = D.lot.find((x) => x.id === m[1]), i = Number(m[2]) - 1;
  return l && i >= 0 && i < l.pack.length ? { l, i, p: l.pack[i] } : null; }
window.aksiKeluhan = (s, kat, uraian, pelapor) => {
  s = String(s || '').trim();
  const h = cariPack(s);
  if (!h) return toast('Serial tidak ditemukan', 'Periksa kembali serial pada kemasan.', true);
  if (h.l.status === 'DITARIK') return toast('Lot sudah ditarik', 'Beras ini sudah ditarik dari peredaran.', true);
  if (pelapor === 'Konsumen' && h.p.status !== 'DI_RETAIL') return toast('Pack belum dijual', 'Pack ini belum sampai di toko.', true);
  if (pelapor !== 'Konsumen' && (h.p.lokasi !== SESI.id || h.p.status !== (SESI.peran === 'RETAIL' ? 'DI_RETAIL' : 'DI_DISTRIBUTOR'))) return toast('Bukan pack Anda', `Pack ${s} tidak berada di ${SESI.nama}.`, true);
  if (h.p.dikeluhkan) return toast('Sudah pernah dilaporkan', 'Satu pack hanya bisa dilaporkan sekali.', true);
  if (!String(uraian).trim()) return toast('Uraian kosong', 'Ceritakan masalahnya secara singkat.', true);
  const lama = h.l.status, kategori = kat.toUpperCase();
  const kirim = pelapor === 'Konsumen'
    ? () => api('/api/pengaduan', { method: 'POST', body: JSON.stringify({ serial: s, kategori, uraian: uraian.trim() }) })
    : () => transaksi('AjukanKeluhan', [s, kategori, ''], uraian.trim());
  jalankan(kirim, () => {
    const l = D.lot.find((x) => x.id === h.l.id);
    if (pelapor === 'Konsumen') { D.riwayatKonsumen = D.riwayatKonsumen.filter((r) => r.serial !== s); D.riwayatKonsumen.unshift({ serial: s, jenis:'Dilaporkan', waktu: Date.now() }); simpanRiwayat(); }
    toast('Laporan terkirim ke Unit Produksi', l && l.status === 'ALERT' && lama !== 'ALERT' ? 'Laporan berulang, lot juga diteruskan ke Pengawas Pangan.' : 'Terima kasih, laporan tercatat.');
    pelapor === 'Konsumen' ? hpLacak(s) : render();
  });
};
// ---------- PENGAWAS ----------
function sebaranPack(l) {
  const n = {}; l.pack.forEach((p) => { const k = p.status === 'DIKIRIM' ? `→ ${namaPendek(p.menuju)}` : namaPendek(p.lokasi); n[k] = (n[k] || 0) + 1; });
  return Object.entries(n).map(([k, v]) => `<span class="lencana st-info" style="margin:2px 4px 2px 0">${esc(k)}: ${v}</span>`).join('');
}
const KET_ST = { NORMAL:'Tidak ada masalah', WARNING:'Sedang diperiksa Unit Produksi', ALERT:'Menunggu audit Anda', DITARIK:'Sudah ditarik dari peredaran' };
function pengawasBeranda() {
  const alert = D.lot.filter((l) => l.status === 'ALERT');
  const urut = { ALERT:0, WARNING:1, NORMAL:2, DITARIK:3 };
  const banner = alert.length
    ? `<div class="kartu" style="border-left:5px solid var(--merah);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
        <div style="display:flex;gap:12px;align-items:center"><div class="ikon c-merah" style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center">${ikon('bahaya')}</div>
        <div><b style="font-size:15px">${alert.length} lot perlu Anda audit</b><div class="ket">${alert.map((l) => l.id).join(', ')} · keluhan berulang atau tidak diperiksa Unit Produksi dalam 2 hari</div></div></div>
        <button class="b-bahaya" onclick="buka('alert')">Buka halaman Alert</button></div>`
    : `<div class="kartu" style="border-left:5px solid var(--hijau);display:flex;gap:12px;align-items:center">
        <div class="ikon c-hijau" style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center">${ikon('perisai')}</div>
        <div><b style="font-size:15px">Tidak ada lot yang perlu diaudit</b><div class="ket">Pengawas hanya bertindak bila ada lot berstatus Alert.</div></div></div>`;
  return banner
  + grid(stat('ungu','kotak', D.lot.length, 'Total lot'), stat('kuning','pesan', D.keluhan.length, 'Laporan keluhan'),
      stat('kuning','jam', D.lot.filter((l) => l.status === 'WARNING').length, 'Sedang diperiksa produksi'), stat('abu','perisai', D.lot.filter((l) => l.status === 'DITARIK').length, 'Lot ditarik'))
  + kartu('Daftar lot', 'Aman: belum ada laporan · Warning: 1–4 pack dilaporkan · Alert: 5 pack atau lebih.', tabel(['Lot','Status',''],
      [...D.lot].sort((x, y) => urut[x.status] - urut[y.status]).map((l) => [`<b class="mono">${l.id}</b><div class="ket nowrap">${l.jumlahPack} pack × ${l.ukuran} kg</div><div class="ket nowrap">${jmlKeluhan(l)} pack dilaporkan</div>`,
        `${lencana(l.status)}<div class="ket">${KET_ST[l.status]}${l.status === 'WARNING' ? ` · sisa ${Math.floor(sisaJam(l))} jam` : ''}</div>`,
        l.status === 'ALERT' ? `<button class="b-bahaya b-kecil" onclick="buka('alert')">Audit</button>` : `<button class="b-kedua b-kecil" onclick="detailLot('${l.id}')">Detail</button>`]), ''))
  + kartu('Grafik jumlah keluhan per lot', '', '<div class="grafik-sedang">' + grafikBatang(D.lot.map((l) => ({ label: l.id, nilai: jmlKeluhan(l), warna: WARNA_ST[l.status] })))
      + `<div class="legenda" style="justify-content:center">${['NORMAL','WARNING','ALERT','DITARIK'].map((st) => `<span><i style="background:${WARNA_ST[st]}"></i>${LABEL_ST[st]}</span>`).join('')}</div></div>`);
}
function pengawasAlert() {
  const a = D.lot.filter((l) => l.status === 'ALERT'), w = D.lot.filter((l) => l.status === 'WARNING');
  return kartu('Lot yang perlu diaudit', 'Langkah: lihat laporan, cek sampel di lapangan, tulis hasil audit, lalu ambil keputusan.',
    a.length ? `<div class="feed">${a.map((l) => `<div class="alert-item merah">
      <div class="baris"><b class="mono" style="font-size:14px">${l.id}</b>${lencana('ALERT')}</div>
      <div class="info-baris"><span>Alasan</span><b>${esc(l.alasan)}</b></div>
      <div class="info-baris"><span>Lokasi pack saat ini</span><div style="text-align:right">${sebaranPack(l)}</div></div>
      <div><button class="b-kedua b-kecil" onclick="detailLot('${l.id}')">${ikon('pesan', 14)} Lihat ${jmlKeluhan(l)} laporan</button></div>
      <label>Hasil audit<textarea id="a-${l.id}" rows="2" placeholder="Contoh: kutu dan bau apek ditemukan pada sampel"></textarea></label>
      <div class="aksi" style="margin-top:4px"><button class="b-bahaya" onclick="aksiAudit('${l.id}','TARIK')">Tarik dari peredaran</button>
        <button class="b-kedua" onclick="aksiAudit('${l.id}','AMAN')">Nyatakan aman</button></div></div>`).join('')}</div>`
    : '<div class="kosong">Tidak ada lot yang perlu diaudit.</div>')
  + kartu('Sedang diperiksa Unit Produksi', 'Belum perlu tindakan. Jika tidak diperiksa dalam 2 hari, lot otomatis masuk ke daftar audit di atas.',
      tabel(['Lot','Keluhan','Sisa waktu'], w.map((l) => [`<b class="mono">${l.id}</b>`, `${jmlKeluhan(l)} laporan`, `${Math.floor(sisaJam(l))} jam`]), 'Tidak ada lot yang sedang diperiksa.'));
}
window.aksiAudit = (id, jenis) => { const l = D.lot.find((x) => x.id === id), c = $(`#a-${id}`).value.trim();
  if (!c) return toast('Catatan wajib diisi', 'Tuliskan hasil audit singkat.', true);
  if (jenis === 'TARIK') jalankan(() => transaksi('PerintahTarikLot', [id, c]), () => { toast('Lot ditarik', `${id} (${l.jumlahPack} pack) ditarik dari semua toko.`); render(); });
  else jalankan(() => transaksi('TutupAudit', [id, c]), () => { toast('Lot dinyatakan aman', `${id} kembali beredar normal.`); render(); }); };
const pengawasRiwayat = () => kartu('Riwayat transaksi', 'Setiap transaksi tercatat di ledger blockchain. Kode transaksi adalah ID transaksi Fabric (12 karakter awal).',
  tabel(['No.','Waktu','Transaksi','Dilakukan oleh','Kode transaksi'], [...D.blok].reverse().slice(0, 60).map((b) => [`#${b.no}`, jamTgl(b.waktu), `<b>${esc(b.fungsi)}</b><div class="ket">${esc(b.ringkas)}</div>`,
    esc(b.oleh === 'pengawas' && b.fungsi === 'Laporan keluhan' && /dari konsumen/.test(b.ringkas) ? 'Konsumen (lewat Pengawas)' : namaPendek(b.oleh)), `<span class="mono" title="${esc(b.txId)}">${esc(b.hash)}</span>`]), 'Belum ada transaksi.'));
window.detailLot = (id) => {
  const l = D.lot.find((x) => x.id === id), kel = D.keluhan.filter((x) => x.lot === id);
  const lokasi = {}; l.pack.forEach((p) => { const k = p.status === 'DIKIRIM' ? `Menuju ${namaPendek(p.menuju)}` : p.status === 'DITARIK' ? 'Ditarik' : namaPendek(p.lokasi); lokasi[k] = (lokasi[k] || 0) + 1; });
  const lihatUraian = ['PRODUKSI','PENGAWAS'].includes(SESI?.peran);
  bukaDialog(`<h3>${esc(id)} ${lencana(l.status)}</h3><p class="ket">${esc(l.alasan || 'Tidak ada catatan.')}</p>
    <div class="dua-sama" style="margin-top:12px"><div>${[['Asal gabah', l.asal.map((g) => `${g} · ${namaPendek(D.gabah.find((x) => x.id === g)?.petani)}`).join(', ')],['Tanggal giling', tgl(l.giling)],['Isi', `${l.jumlahPack} pack × ${l.ukuran} kg`],['Keluhan', `${jmlKeluhan(l)} pack dilaporkan`]]
      .map(([a, b]) => `<div class="info-baris"><span>${a}</span><b>${esc(b)}</b></div>`).join('')}</div>
      <div><b style="font-size:13px">Posisi pack</b>${Object.entries(lokasi).map(([a, b]) => `<div class="info-baris"><span>${esc(a)}</span><b>${b}</b></div>`).join('')}</div></div>
    <h3 style="margin-top:16px;font-size:15px">Keluhan</h3>${tabel(['Waktu','Sumber laporan','Serial','Jenis'].concat(lihatUraian ? ['Uraian'] : []), kel.map((x) => [jamTgl(x.waktu), selPelapor(x), `<span class="mono" style="white-space:nowrap">${x.serial}</span>`, x.kategori].concat(lihatUraian ? [esc(x.uraian)] : [])), 'Belum ada keluhan.')}
    ${l.hasil ? `<p class="ket">Hasil pemeriksaan Unit Produksi: ${esc(l.hasil)}</p>` : ''}${l.audit ? `<p class="ket">Audit Pengawas: ${esc(l.audit)}</p>` : ''}
    ${SESI?.peran === 'PRODUKSI' ? `<div class="aksi"><button class="b-kedua" onclick="labelQR('${id}')">${ikon('qr', 16)} Label QR</button></div>` : ''}`);
};
window.labelQR = (id) => {
  const l = D.lot.find((x) => x.id === id); if (!l) return;
  const m = Math.min(12, l.jumlahPack);
  bukaDialog(`<h3>Label QR · ${esc(id)}</h3><p class="ket">${l.jumlahPack} pack, masing-masing dengan QR unik yang membuka halaman lacak. Ditampilkan ${m} label pertama.</p>
    <div class="qr-grid">${Array.from({ length: m }, (_, i) => `<div><img class="qr-img" src="/api/qr/${encodeURIComponent(serial(id, i))}" alt="QR ${serial(id, i)}" width="104" height="104"><div class="mono" style="margin-top:6px">${serial(id, i)}</div></div>`).join('')}</div>
    <div class="aksi"><button class="b-utama" onclick="cetakLabel('${id}')">${ikon('qr', 16)} Cetak semua label</button></div>`);
};
window.cetakLabel = (id) => {
  const l = D.lot.find((x) => x.id === id), w = window.open('', '_blank'); if (!w) return toast('Jendela diblokir', 'Izinkan pop-up untuk mencetak label.', true);
  w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Label QR ${id}</title><style>body{font-family:system-ui,sans-serif;margin:16px}
    .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}.g div{border:1px dashed #999;padding:8px;text-align:center;font:12px ui-monospace,monospace;break-inside:avoid}
    img{width:110px;height:110px}</style></head><body><h3>Label QR ${id} · ${l.jumlahPack} pack × ${l.ukuran} kg</h3><div class="g">${Array.from({ length: l.jumlahPack }, (_, i) =>
    `<div><img src="${location.origin}/api/qr/${encodeURIComponent(serial(id, i))}"><br>${serial(id, i)}</div>`).join('')}</div><script>window.onload=()=>print()<\/script></body></html>`);
  w.document.close();
};
const HALAMAN = {
  PETANI: { beranda: petaniBeranda, panen: petaniPanen },
  PRODUKSI: { beranda: produksiBeranda, terima: produksiTerima, kemas: produksiKemas, kirim: produksiKirim, laporan: produksiLaporan },
  DISTRIBUTOR: { beranda: distributorBeranda, masuk: distributorMasuk, kirim: distributorKirim, lapor: halLapor },
  RETAIL: { beranda: retailBeranda, masuk: retailMasuk, lapor: halLapor },
  PENGAWAS: { beranda: pengawasBeranda, alert: pengawasAlert, riwayat: pengawasRiwayat },
};
function jumlahNotif() {
  if (SESI.peran === 'PRODUKSI') return D.lot.filter((l) => l.status === 'WARNING').length;
  if (SESI.peran === 'PENGAWAS') return D.lot.filter((l) => l.status === 'ALERT').length;
  if (['DISTRIBUTOR','RETAIL'].includes(SESI.peran)) return D.lot.filter((l) => packMenuju(l, SESI.id)).length;
  return 0;
}
function render() {
  const n = jumlahNotif(), tujuanNotif = { PRODUKSI:'laporan', PENGAWAS:'alert', DISTRIBUTOR:'masuk', RETAIL:'masuk' }[SESI.peran];
  $('#menu').innerHTML = MENU[SESI.peran].map(([id, t, ik]) => `<button class="${id === HAL ? 'aktif' : ''}" onclick="buka('${id}')">${ikon(ik)}<span class="lbl-panjang">${t}</span><span class="lbl-pendek">${PENDEK[t] || t}</span>${id === tujuanNotif && n ? `<span class="lencana-menu">${n}</span>` : ''}</button>`).join('');
  $('#judul').textContent = HAL === 'beranda' ? `Halo, ${SESI.nama}` : JUDUL[HAL][0];
  $('#subjudul').textContent = HAL === 'beranda' ? SESI.ket : (HAL === 'kirim' && SESI.peran === 'DISTRIBUTOR' ? 'Kirim pack ke retail binaan' : JUDUL[HAL][1]);
  $('#lonceng').innerHTML = ikon('lonceng') + (n ? `<i>${n}</i>` : '');
  $('#kembali').innerHTML = ikon('keluar', 18); $('#lonceng').onclick = () => tujuanNotif && buka(tujuanNotif);
  $('#konten').innerHTML = HALAMAN[SESI.peran][HAL]();
  infoPack();
}
window.buka = (h) => { HAL = h; render(); window.scrollTo(0, 0); };
// Muat ulang data dari ledger secara berkala agar perubahan dari pengguna lain ikut tampil
setInterval(async () => {
  if (SIBUK || document.hidden || !$('#v-login').hidden || $('#dialog').open) return;
  const aktif = document.activeElement; if (aktif && ['INPUT','TEXTAREA','SELECT'].includes(aktif.tagName)) return;
  try { await muat(); if (!$('#v-app').hidden) render(); else if (['beranda','scan','riwayat'].includes(HP)) hpRender(); } catch (e) { /* abaikan, coba lagi nanti */ }
}, 15000);

// =====================================================================
// Konsumen
// =====================================================================
let HP = 'beranda';
const STATUS_PACK = { DIKEMAS:'Dikemas', DIKIRIM:'Dalam pengiriman', DI_DISTRIBUTOR:'Di gudang distributor', DI_RETAIL:'Tersedia di toko', DITARIK:'Ditarik dari peredaran' };
function hpNav() {
  const item = [['beranda','Beranda','rumah'],['scan','Scan','qr']].concat(SESI ? [['riwayat','Riwayat','daftar'],['akun','Akun','orang']] : [['masuk','Masuk','orang']]);
  $('#nav-hp').innerHTML = item.map(([id, t, ik]) => `<button class="${HP === id ? 'aktif' : ''}" onclick="hpBuka('${id}')">${ikon(ik)}${t}</button>`).join('');
}
window.hpBuka = (h) => { if (h === 'masuk') return tampil('login'); HP = h; hpRender(); window.scrollTo(0, 0); };
const logoSvg = (u, w = '#2f6b3f') => `<svg viewBox="0 0 24 24" width="${u}" height="${u}" fill="none" stroke="${w}" stroke-width="2" stroke-linecap="round">${IK.padi}</svg>`;
const hpKepala = (judul, sub) => `<div class="hp-atas"><div class="baris"><div class="merek" style="font-size:17px"><div class="logo" style="width:32px;height:32px">${logoSvg(20)}</div>RiceTrack</div>
  <button class="b-kedua b-kecil" onclick="keluar()">${SESI ? 'Keluar' : 'Kembali ke login'}</button></div><h2>${judul}</h2><div style="opacity:.85;font-size:13px">${sub}</div></div>`;
function contohSerial() { const o = []; D.lot.forEach((l) => { const i = l.pack.findIndex((p) => ['DI_RETAIL','DITARIK'].includes(p.status) && !p.dikeluhkan); if (i >= 0) o.push(serial(l.id, i)); }); return o; }
function hpRender() {
  hpNav();
  if (HP === 'beranda' || HP === 'scan') {
    $('#hp').innerHTML = hpKepala(SESI ? `Halo, ${SESI.ket}` : 'Cek beras Anda', 'Pindai QR pada kemasan untuk melihat asal-usul beras.') + `<div class="hp-isi">
      <div class="scan"><div class="bingkai-scan">${ikon('qr')}</div><b>Arahkan kamera ke QR pada kemasan</b><p class="ket">Pada prototipe ini, ketik serial atau pilih contoh di bawah.</p>
        <div style="display:flex;gap:8px;margin-top:12px"><input id="hp-s" placeholder="Serial pack"><button class="b-utama" onclick="hpLacak($('#hp-s').value)">Cek</button></div></div>
      <div><div class="ket" style="margin:0 2px 8px;font-weight:600">Contoh serial</div><div class="chip">${contohSerial().map((s) => `<button onclick="hpLacak('${s}')">${s}</button>`).join('')}</div></div></div>`;
  } else if (HP === 'riwayat') {
    $('#hp').innerHTML = hpKepala('Riwayat', 'Pack yang pernah Anda cek dan laporkan.') + `<div class="hp-isi"><div class="kartu">${D.riwayatKonsumen.length
      ? D.riwayatKonsumen.map((r) => `<div class="info-baris" style="cursor:pointer" onclick="hpLacak('${r.serial}')"><div><b class="mono">${r.serial}</b><div class="ket">${jamTgl(r.waktu)}</div></div><span class="lencana ${r.jenis === 'Dilaporkan' ? 'st-WARNING' : 'st-info'}">${r.jenis}</span></div>`).join('')
      : '<div class="kosong">Belum ada riwayat.</div>'}</div></div>`;
  } else if (HP === 'akun') {
    $('#hp').innerHTML = hpKepala('Akun', 'Data kontak tidak disimpan di blockchain.') + `<div class="hp-isi"><div class="kartu">
      <div class="info-baris"><span>Nama</span><b>${esc(SESI.ket)}</b></div><div class="info-baris"><span>Username</span><b>${SESI.id}</b></div>
      <div class="info-baris"><span>Pack dicek</span><b>${D.riwayatKonsumen.filter((r) => r.jenis === 'Dicek').length}</b></div><div class="info-baris"><span>Laporan</span><b>${D.riwayatKonsumen.filter((r) => r.jenis === 'Dilaporkan').length}</b></div>
      <div class="aksi"><button class="b-kedua" onclick="keluar()">${ikon('keluar', 16)} Keluar</button></div></div></div>`;
  }
}
window.hpLacak = (s) => {
  const h = cariPack(s); HP = 'hasil'; hpNav();
  if (!h) { $('#hp').innerHTML = hpKepala('Pack tidak ditemukan', esc(s || '-')) + `<div class="hp-isi"><div class="kartu"><b>Serial tidak dikenal.</b><p class="ket">Periksa kembali serial pada kemasan.</p><div class="aksi"><button class="b-utama" onclick="hpBuka('scan')">Scan ulang</button></div></div></div>`; return; }
  if (SESI && !D.riwayatKonsumen.some((r) => r.serial === s)) { D.riwayatKonsumen.unshift({ serial: s, jenis:'Dicek', waktu: Date.now() }); simpanRiwayat(); }
  const { l, p } = h, g = D.gabah.filter((x) => l.asal.includes(x.id)), toko = akun(p.lokasi), dist = akun(toko.distributor || p.lokasi);
  // waktu tiap tahap diambil dari riwayat transaksi di ledger
  const waktuTerima = (oleh) => (D.blok.find((b) => b.fungsi === 'Terima pack' && b.oleh === oleh && b.ringkas.endsWith(` ${l.id}`)) || {}).waktu;
  const jalur = [[`Dipanen oleh ${g.map((x) => `${namaPendek(x.petani)} (${akun(x.petani).lokasi})`).join(', ')}`, g[0]?.panen, true], ['Digiling & dikemas di Unit Produksi', l.giling, true]];
  if (dist.peran === 'DISTRIBUTOR') jalur.push([`Diterima ${dist.nama} · ${dist.ket}`, waktuTerima(dist.id)]);
  if (toko.peran === 'RETAIL') jalur.push([`Tiba di ${toko.nama} · ${toko.ket}`, waktuTerima(toko.id)]);
  $('#hp').innerHTML = hpKepala(`Beras pack ${l.ukuran} kg`, `<span class="mono" style="color:#fff">${esc(s)}</span>`) + `<div class="hp-isi">
    ${l.status === 'DITARIK' ? `<div class="peringatan"><b>Beras ini ditarik dari peredaran.</b><br>${esc(l.alasan)}. Jangan dikonsumsi dan kembalikan ke toko.</div>`
      : `<div class="kartu" style="display:flex;gap:12px;align-items:center"><div class="ikon c-hijau" style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center">${ikon('perisai')}</div><div><b>Asal-usul terverifikasi</b><div class="ket">${STATUS_PACK[p.status]}${toko.peran === 'RETAIL' ? ` · ${toko.nama}` : ''}</div></div></div>`}
    <div class="kartu"><h2 style="margin-bottom:6px">Info beras</h2>${[['Kode lot', l.id],['Tanggal giling', tgl(l.giling)],['Ukuran', l.ukuran + ' kg'],['Asal sawah', g.map((x) => akun(x.petani).lokasi).join(', ')]].map(([a, b]) => `<div class="info-baris"><span>${a}</span><b>${esc(b)}</b></div>`).join('')}</div>
    <div class="kartu"><h2 style="margin-bottom:12px">Perjalanan beras</h2><ul class="linimasa">${jalur.map(([t, w, tglSaja]) => `<li><b>${esc(t)}</b>${w ? `<small>${tglSaja ? tgl(w) : jamTgl(w)}</small>` : ''}</li>`).join('')}
      ${l.status === 'DITARIK' ? `<li class="merah"><b>Ditarik oleh Pengawas Pangan</b><small>${esc(l.alasan)}</small></li>` : ''}</ul></div>
    ${p.status === 'DI_RETAIL' && !p.dikeluhkan && l.status !== 'DITARIK' ? `<div class="kartu"><h2>Ada masalah dengan beras ini?</h2><p class="ket">Laporan dikirim langsung ke Unit Produksi (pabrik). Satu pack hanya bisa dilaporkan sekali.</p>
      <label style="margin-top:12px">Jenis masalah${pilihan('k-k', [['Mutu','Mutu'],['Keamanan','Keamanan']])}<small class="ket">Mutu: kutu, apek, patah, kusam. Keamanan: benda tajam, bau kimia, sakit setelah makan.</small></label>
      <label style="margin-top:10px">Ceritakan masalahnya<textarea id="k-u" placeholder="Contoh: ada kutu saat dibuka"></textarea></label>
      <button class="b-bahaya" style="width:100%;margin-top:12px" onclick="aksiKeluhan('${esc(s)}',$('#k-k').value,$('#k-u').value,'Konsumen')">Kirim ke Unit Produksi</button></div>`
      : p.dikeluhkan ? '<div class="kartu"><b>Pack ini sudah dilaporkan.</b><p class="ket">Terima kasih, laporan sudah diterima Unit Produksi.</p></div>' : ''}
    <button class="b-kedua" onclick="hpBuka('scan')">Cek pack lain</button></div>`;
  window.scrollTo(0, 0);
};

// =====================================================================
// Login & navigasi
// =====================================================================
function tampil(v) {
  ['login','app','konsumen'].forEach((x) => { $(`#v-${x}`).hidden = x !== v; });
  if (v === 'app') { HAL = 'beranda'; $('#avatar').textContent = SESI.nama.split(' ').map((w) => w[0]).join('').slice(0, 2); $('#nama-akun').textContent = SESI.nama; $('#peran-akun').textContent = SESI.ket; render(); }
  if (v === 'konsumen') { HP = 'beranda'; hpRender(); }
  if (v === 'login') { pilihPeran(peranDipilih); aturMata(false); }
  window.scrollTo(0, 0);
}
window.tampil = tampil;
window.keluar = async () => { try { await api('/api/logout', { method: 'POST' }); } catch (e) { /* abaikan */ } SESI = null; tampil('login'); };
let peranDipilih = 'PETANI';
function isiAkun(id) { $('#u').value = id; $('#p').value = SANDI; }
function pilihPeran(peran) {
  peranDipilih = peran;
  $('#pilih-peran').innerHTML = PERAN.map(([p, t, ik]) => `<button type="button" class="peran ${p === peran ? 'aktif' : ''}" onclick="pilihPeran('${p}')">${ikon(ik)}${t}</button>`).join('');
  const daftar = AKUN.filter((a) => a.peran === peran);
  $('#label-akun').hidden = daftar.length < 2;
  $('#akun').innerHTML = daftar.map((a) => `<option value="${a.id}">${a.nama} · ${a.ket}</option>`).join('');
  $('#akun').onchange = () => isiAkun($('#akun').value);
  isiAkun(daftar[0].id); $('#galat').hidden = true;
}
window.pilihPeran = pilihPeran;
$('#logo-login').innerHTML = logoSvg(22); $('#logo-app').innerHTML = logoSvg(22, '#fff');
IK.mata = '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
IK.mataTutup = '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.8 8.3 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>';
function aturMata(tampak) { $('#p').type = tampak ? 'text' : 'password'; $('#mata').innerHTML = ikon(tampak ? 'mataTutup' : 'mata', 19);
  const t = tampak ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'; $('#mata').title = t; $('#mata').setAttribute('aria-label', t); }
$('#mata').onclick = () => aturMata($('#p').type === 'password');
aturMata(false);
$('#keluar').innerHTML = ikon('keluar', 18); $('#keluar').onclick = keluar;
$('#form-login').onsubmit = async (e) => { e.preventDefault();
  const tombol = e.target.querySelector('button[type=submit]'); tombol.disabled = true;
  try {
    const u = await api('/api/login', { method: 'POST', body: JSON.stringify({ username: $('#u').value.trim(), password: $('#p').value }) });
    await muat(); SESI = akun(u.id); tampil(SESI.peran === 'KONSUMEN' ? 'konsumen' : 'app');
  } catch (err) { $('#galat').textContent = err.kode === 'LOGIN' ? 'Username atau kata sandi salah.' : pesanRapi(err); $('#galat').hidden = false; }
  finally { tombol.disabled = false; }
};

// Mulai: pulihkan sesi bila masih ada; QR pada kemasan membuka /?lacak=<serial>
(async () => {
  const lacak = new URLSearchParams(location.search).get('lacak');
  try { const u = await api('/api/saya'); SESI = u ? akun(u.id) : null; } catch (e) { SESI = null; }
  try { await muat(); } catch (e) { toast('Gagal memuat data', pesanRapi(e), true); }
  if (lacak) { history.replaceState(null, '', location.pathname); if (!SESI || SESI.peran === 'KONSUMEN') { tampil('konsumen'); hpLacak(lacak); return; } }
  if (!SESI) return tampil('login');
  tampil(SESI.peran === 'KONSUMEN' ? 'konsumen' : 'app');
})();