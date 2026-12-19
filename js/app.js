(function () {
  'use strict';

  /* ================= Util ================= */
  var KEY = 'absensi_data_v1';
  var UKEY = 'absensi_user_v1';
  var BATAS = 75;
  var LABEL = { H: 'Hadir', I: 'Izin', S: 'Sakit', A: 'Alpha' };
  var HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

  function $(sel) { return document.querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtWaktu(ms) {
    if (!ms) return '-';
    return new Date(ms).toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false
    }).replace(/\./g, ':');
  }
  function fmtMenit(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  /* ================= Data (disimpan di browser) ================= */
  var D;

  function seed() {
    var d = { seq: 1000, users: [], mk: [], kelas: [], anggota: [], sesi: [], hadir: [] };
    function u(id, username, password, nama, role, nomor) {
      d.users.push({ id: id, username: username, password: password, nama: nama, role: role, nomor: nomor || '', aktif: true });
    }
    u(1, 'admin', 'admin123', 'Admin Program Studi', 'admin');
    u(2, 'dosen1', 'dosen123', 'Dr. Budi Santoso, M.Kom', 'dosen', '0701018801');
    u(3, 'dosen2', 'dosen123', 'Siti Rahmawati, M.T.', 'dosen', '0712058502');
    var nama = ['Ahmad Fauzi', 'Rina Kartika', 'Dimas Prasetyo', 'Putri Ayu Lestari', 'Muchamad Zidan Amirulloh',
      'Nadia Safitri', 'Bagas Setiawan', 'Intan Permata'];
    nama.forEach(function (n, i) {
      u(10 + i, 'mhs' + (i + 1), 'mhs123', n, 'mahasiswa', '14624' + String(1 + i * 7).padStart(5, '0'));
    });
    d.mk.push({ id: 1, kode: 'IF301', nama: 'Rekayasa Perangkat Lunak', sks: 3 });
    d.mk.push({ id: 2, kode: 'IF302', nama: 'Basis Data', sks: 3 });
    d.kelas.push({ id: 1, mkId: 1, nama: 'A', dosenId: 2, ta: '2026/2027', sem: 'Ganjil', hari: 'Senin', mulai: '08:00', selesai: '10:30', ruang: 'R-201' });
    d.kelas.push({ id: 2, mkId: 2, nama: 'B', dosenId: 3, ta: '2026/2027', sem: 'Ganjil', hari: 'Rabu', mulai: '13:00', selesai: '15:30', ruang: 'Lab-2' });
    for (var i = 0; i < 8; i++) d.anggota.push({ kelasId: 1, mhsId: 10 + i });
    for (var j = 0; j < 5; j++) d.anggota.push({ kelasId: 2, mhsId: 10 + j });

    var topik = ['Pengantar RPL', 'Model proses perangkat lunak', 'Analisis kebutuhan', 'Perancangan sistem', 'Implementasi dan pengujian'];
    var week = 7 * 24 * 3600 * 1000;
    var base = Date.now() - 6 * week;
    [1, 2].forEach(function (kid) {
      var ang = d.anggota.filter(function (a) { return a.kelasId === kid; });
      var np = kid === 1 ? 5 : 3;
      for (var p = 1; p <= np; p++) {
        var sid = ++d.seq;
        var t = base + p * week + (kid === 2 ? 2 * 24 * 3600 * 1000 : 0);
        d.sesi.push({ id: sid, kelasId: kid, pertemuan: p, topik: topik[p - 1], dibuka: t, berakhir: t + 15 * 60000, ditutup: t + 15 * 60000, status: 'ditutup' });
        ang.forEach(function (a, idx) {
          var r = (idx * 7 + p * 3 + kid) % 10;
          var st = r < 7 ? 'H' : r === 7 ? 'I' : r === 8 ? 'S' : 'A';
          d.hadir.push({ sesiId: sid, mhsId: a.mhsId, status: st, waktu: st === 'H' ? t + (idx + 1) * 40000 : null, sumber: st === 'H' ? 'mahasiswa' : 'dosen', ket: '' });
        });
      }
    });
    return d;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { D = JSON.parse(raw); return; }
    } catch (e) { /* data rusak: buat ulang */ }
    D = seed();
    save();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* kuota penuh */ }
  }
  function nid() { D.seq += 1; return D.seq; }

  function user(id) { return D.users.find(function (x) { return x.id === id; }); }
  function mkOf(k) { return D.mk.find(function (m) { return m.id === k.mkId; }) || {}; }
  function kelasOf(id) { return D.kelas.find(function (k) { return k.id === id; }); }
  function sesiOf(id) { return D.sesi.find(function (s) { return s.id === id; }); }
  function hadirOf(sid, mid) { return D.hadir.find(function (h) { return h.sesiId === sid && h.mhsId === mid; }); }

  function expire() {
    var now = Date.now(), changed = false;
    D.sesi.forEach(function (s) {
      if (s.status === 'dibuka' && s.berakhir <= now) { s.status = 'ditutup'; s.ditutup = s.berakhir; changed = true; }
    });
    if (changed) save();
    return changed;
  }

  /* ================= Logika bisnis ================= */
  function bukaSesi(kid, pert, topik, menit) {
    expire();
    if (D.sesi.some(function (s) { return s.kelasId === kid && s.status === 'dibuka'; })) throw new Error('Masih ada sesi presensi yang sedang dibuka pada kelas ini.');
    if (D.sesi.some(function (s) { return s.kelasId === kid && s.pertemuan === pert; })) throw new Error('Pertemuan ke-' + pert + ' sudah pernah dibuat.');
    var now = Date.now(), id = nid();
    D.sesi.push({ id: id, kelasId: kid, pertemuan: pert, topik: topik, dibuka: now, berakhir: now + menit * 60000, ditutup: null, status: 'dibuka' });
    D.anggota.filter(function (a) { return a.kelasId === kid; }).forEach(function (a) {
      D.hadir.push({ sesiId: id, mhsId: a.mhsId, status: 'A', waktu: null, sumber: 'sistem', ket: '' });
    });
    save();
    return id;
  }
  function klaim(sid, mid) {
    expire();
    var s = sesiOf(sid);
    if (!s) return { ok: false, msg: 'Sesi presensi tidak ditemukan.' };
    if (s.status !== 'dibuka') return { ok: false, msg: 'Sesi presensi sudah ditutup.' };
    var h = hadirOf(sid, mid);
    if (!h) return { ok: false, msg: 'Anda tidak terdaftar pada kelas ini.' };
    if (h.status === 'H') return { ok: false, msg: 'Anda sudah tercatat hadir pada sesi ini.' };
    if (h.status === 'I' || h.status === 'S') return { ok: false, msg: 'Status Anda sudah diatur dosen (izin/sakit). Hubungi dosen untuk perubahan.' };
    h.status = 'H'; h.waktu = Date.now(); h.sumber = 'mahasiswa';
    save();
    return { ok: true, msg: 'Kehadiran berhasil dicatat.' };
  }
  function rekapKelas(kid) {
    var k = kelasOf(kid);
    if (!k) return null;
    var sesi = D.sesi.filter(function (s) { return s.kelasId === kid; }).sort(function (a, b) { return a.pertemuan - b.pertemuan; });
    var tutup = sesi.filter(function (s) { return s.status === 'ditutup'; });
    var mhs = D.anggota.filter(function (a) { return a.kelasId === kid; })
      .map(function (a) { return user(a.mhsId); }).filter(Boolean)
      .sort(function (a, b) { return String(a.nomor).localeCompare(String(b.nomor)); });
    var baris = mhs.map(function (m) {
      var c = { H: 0, I: 0, S: 0, A: 0 };
      tutup.forEach(function (s) { var h = hadirOf(s.id, m.id); c[h ? h.status : 'A'] += 1; });
      var total = tutup.length;
      var persen = total ? Math.round(c.H / total * 1000) / 10 : 0;
      return { m: m, H: c.H, I: c.I, S: c.S, A: c.A, total: total, persen: persen, ok: total ? persen >= BATAS : null };
    });
    return { k: k, mk: mkOf(k), dosen: user(k.dosenId), sesi: sesi, tutup: tutup, baris: baris };
  }

  /* ================= Sesi login (per tab) ================= */
  function me() {
    try { var id = JSON.parse(sessionStorage.getItem(UKEY)); return id ? user(id) : null; } catch (e) { return null; }
  }
  function setMe(id) {
    if (id) sessionStorage.setItem(UKEY, JSON.stringify(id)); else sessionStorage.removeItem(UKEY);
  }

  /* ================= Tampilan ================= */
  var flash = null;
  function setFlash(type, msg) { flash = { type: type, msg: msg }; }
  function home(role) { return '#/' + role; }

  function header(u) {
    var nav = '';
    if (u.role === 'admin') {
      nav = '<a href="#/admin">Dashboard</a><a href="#/admin/dosen">Dosen</a><a href="#/admin/mahasiswa">Mahasiswa</a>' +
        '<a href="#/admin/mk">Mata Kuliah</a><a href="#/admin/kelas">Kelas &amp; Jadwal</a>';
    } else if (u.role === 'dosen') {
      nav = '<a href="#/dosen">Kelas Saya</a>';
    } else {
      nav = '<a href="#/mahasiswa">Presensi</a><a href="#/mahasiswa/riwayat">Riwayat</a>';
    }
    return '<header class="topbar noprint"><a class="brand" href="#/">Absensi Perkuliahan</a><nav class="nav">' + nav + '</nav>' +
      '<div class="userbox"><span class="who">' + esc(u.nama) + ' <small>(' + u.role + ')</small></span>' +
      '<button class="link" data-act="logout">Keluar</button></div></header>';
  }
  function layout(u, inner) {
    var f = '';
    if (flash) { f = '<div class="alert alert-' + flash.type + '" role="alert">' + esc(flash.msg) + '</div>'; flash = null; }
    return header(u) + '<main class="container">' + f + inner + '</main>' +
      '<footer class="footer noprint"><small>Absensi Perkuliahan &middot; Program Studi Teknik Informatika</small></footer>';
  }
  function badge(cls, text) { return '<span class="badge ' + cls + '">' + esc(text) + '</span>'; }
  function table(head, rows, empty) {
    var h = '<tr>' + head.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr>';
    var b = rows.length ? rows.join('') : '<tr><td colspan="' + head.length + '" class="muted">' + esc(empty || 'Belum ada data.') + '</td></tr>';
    return '<div class="table-wrap"><table><thead>' + h + '</thead><tbody>' + b + '</tbody></table></div>';
  }

  /* ---- Login ---- */
  function vLogin(err) {
    return '<main class="container"><section class="card narrow"><h1>Masuk</h1>' +
      '<p class="muted">Gunakan akun yang diberikan oleh Admin Program Studi.</p>' +
      (err ? '<div class="alert alert-error" role="alert">' + esc(err) + '</div>' : '') +
      '<form data-form="login"><label>Username<input name="username" required maxlength="60" autofocus autocomplete="username"></label>' +
      '<label>Password<input type="password" name="password" required autocomplete="current-password"></label>' +
      '<button type="submit" class="btn primary block">Masuk</button></form>' +
      '<div class="hint">Akun contoh:<br><code>admin / admin123</code><br><code>dosen1 / dosen123</code><br><code>mhs1 / mhs123</code> (mhs1 s.d. mhs8)</div>' +
      '</section></main>';
  }

  /* ---- Admin ---- */
  function vAdminDash() {
    var c = function (r) { return D.users.filter(function (x) { return x.role === r; }).length; };
    var aktif = D.sesi.filter(function (s) { return s.status === 'dibuka'; }).length;
    function stat(href, n, label) { return '<a class="stat" href="' + href + '"><b>' + n + '</b><span>' + label + '</span></a>'; }
    return '<h1>Dashboard Admin Program Studi</h1><div class="grid stats">' +
      stat('#/admin/dosen', c('dosen'), 'Dosen') + stat('#/admin/mahasiswa', c('mahasiswa'), 'Mahasiswa') +
      stat('#/admin/mk', D.mk.length, 'Mata Kuliah') + stat('#/admin/kelas', D.kelas.length, 'Kelas') +
      '<div class="stat"><b>' + aktif + '</b><span>Sesi presensi aktif</span></div></div>' +
      '<section class="card"><h2>Alur penggunaan</h2><ol><li>Tambahkan dosen dan mahasiswa (impor massal tersedia).</li>' +
      '<li>Tambahkan mata kuliah.</li><li>Buat kelas &amp; plotting jadwal, lalu masukkan mahasiswa ke kelas.</li>' +
      '<li>Dosen membuka sesi presensi saat perkuliahan; mahasiswa mengklaim kehadiran.</li></ol></section>' +
      '<section class="card"><h2>Data</h2><p class="muted">Data tersimpan di browser ini. Pulihkan ke data awal bila diperlukan.</p>' +
      '<button class="btn danger" data-act="reset" data-confirm="Pulihkan seluruh data ke kondisi awal?">Pulihkan data awal</button></section>';
  }
  function vUsers(role) {
    var rows = D.users.filter(function (x) { return x.role === role; })
      .sort(function (a, b) { return a.nama.localeCompare(b.nama); })
      .map(function (x) {
        return '<tr><td>' + esc(x.username) + '</td><td>' + esc(x.nama) + '</td><td>' + esc(x.nomor || '-') + '</td>' +
          '<td>' + badge(x.aktif ? 'ok' : 'off', x.aktif ? 'Aktif' : 'Nonaktif') + '</td>' +
          '<td class="actions"><button class="btn small" data-act="toggleUser" data-id="' + x.id + '">' + (x.aktif ? 'Nonaktifkan' : 'Aktifkan') + '</button></td></tr>';
      });
    var nomorLabel = role === 'dosen' ? 'NIDN' : 'NIM';
    var impor = role === 'mahasiswa'
      ? '<section class="card"><h2>Impor massal</h2><p class="muted">Satu baris per mahasiswa: <code>username,nama,nim,password</code></p>' +
        '<form data-form="imporMhs"><textarea name="data" rows="4" placeholder="mhs20,Nama Mahasiswa,1462400020,PasswordAwal1"></textarea>' +
        '<button class="btn" type="submit">Impor</button></form></section>'
      : '';
    return '<h1>Data ' + (role === 'dosen' ? 'Dosen' : 'Mahasiswa') + '</h1>' +
      '<section class="card"><h2>Tambah ' + (role === 'dosen' ? 'Dosen' : 'Mahasiswa') + '</h2><form class="row-form" data-form="addUser" data-role="' + role + '">' +
      '<label>Username<input name="username" required maxlength="60"></label><label>Nama lengkap<input name="nama" required maxlength="120"></label>' +
      '<label>' + nomorLabel + '<input name="nomor" maxlength="30"></label>' +
      '<label>Password awal (min. 8)<input type="password" name="password" required minlength="8" autocomplete="new-password"></label>' +
      '<button class="btn primary" type="submit">Tambah</button></form></section>' + impor +
      '<section class="card">' + table(['Username', 'Nama', nomorLabel, 'Status', 'Aksi'], rows) + '</section>';
  }
  function vMk() {
    var rows = D.mk.map(function (m) {
      return '<tr><td>' + esc(m.kode) + '</td><td>' + esc(m.nama) + '</td><td>' + m.sks + '</td><td>' +
        '<button class="btn small danger" data-act="hapusMk" data-id="' + m.id + '" data-confirm="Hapus mata kuliah ini?">Hapus</button></td></tr>';
    });
    return '<h1>Mata Kuliah</h1><section class="card"><form class="row-form" data-form="addMk">' +
      '<label>Kode<input name="kode" required maxlength="20"></label><label>Nama mata kuliah<input name="nama" required maxlength="120"></label>' +
      '<label>SKS<input type="number" name="sks" min="1" max="8" value="2" required></label>' +
      '<button class="btn primary" type="submit">Tambah</button></form></section>' +
      '<section class="card">' + table(['Kode', 'Nama', 'SKS', 'Aksi'], rows, 'Belum ada mata kuliah.') + '</section>';
  }
  function jadwalTxt(k) {
    return esc((k.hari || '-') + ' ' + (k.mulai || '') + (k.selesai ? '–' + k.selesai : '') + (k.ruang ? ' · ' + k.ruang : ''));
  }
  function vKelas() {
    var dosen = D.users.filter(function (x) { return x.role === 'dosen' && x.aktif; });
    var rows = D.kelas.map(function (k) {
      var mk = mkOf(k), d = user(k.dosenId) || {};
      var n = D.anggota.filter(function (a) { return a.kelasId === k.id; }).length;
      return '<tr><td>' + esc(mk.kode) + ' - ' + esc(mk.nama) + '</td><td>' + esc(k.nama) + '</td><td>' + esc(d.nama) + '</td>' +
        '<td>' + esc(k.sem) + ' ' + esc(k.ta) + '</td><td>' + jadwalTxt(k) + '</td><td>' + n + '</td>' +
        '<td class="actions"><a class="btn small" href="#/admin/kelas/' + k.id + '">Anggota</a><a class="btn small" href="#/admin/rekap/' + k.id + '">Rekap</a>' +
        '<button class="btn small danger" data-act="hapusKelas" data-id="' + k.id + '" data-confirm="Hapus kelas beserta seluruh data presensinya?">Hapus</button></td></tr>';
    });
    return '<h1>Kelas &amp; Plotting Jadwal</h1><section class="card"><h2>Buat kelas</h2><form class="row-form" data-form="addKelas">' +
      '<label>Mata kuliah<select name="mkId" required>' + D.mk.map(function (m) { return '<option value="' + m.id + '">' + esc(m.kode) + ' - ' + esc(m.nama) + '</option>'; }).join('') + '</select></label>' +
      '<label>Dosen pengampu<select name="dosenId" required>' + dosen.map(function (d) { return '<option value="' + d.id + '">' + esc(d.nama) + '</option>'; }).join('') + '</select></label>' +
      '<label>Kelas<input name="nama" required maxlength="20" placeholder="A"></label>' +
      '<label>Tahun ajaran<input name="ta" required pattern="\\d{4}/\\d{4}" placeholder="2026/2027"></label>' +
      '<label>Semester<select name="sem"><option>Ganjil</option><option>Genap</option></select></label>' +
      '<label>Hari<select name="hari"><option value="">-</option>' + HARI.map(function (h) { return '<option>' + h + '</option>'; }).join('') + '</select></label>' +
      '<label>Jam mulai<input type="time" name="mulai"></label><label>Jam selesai<input type="time" name="selesai"></label>' +
      '<label>Ruang<input name="ruang" maxlength="30"></label><button class="btn primary" type="submit">Buat kelas</button></form></section>' +
      '<section class="card">' + table(['Mata kuliah', 'Kelas', 'Dosen', 'Periode', 'Jadwal', 'Mhs', 'Aksi'], rows, 'Belum ada kelas.') + '</section>';
  }
  function vKelasDetail(kid) {
    var k = kelasOf(kid);
    if (!k) return vNotFound();
    var mk = mkOf(k), d = user(k.dosenId) || {};
    var rows = D.anggota.filter(function (a) { return a.kelasId === kid; }).map(function (a) { return user(a.mhsId); }).filter(Boolean)
      .sort(function (a, b) { return String(a.nomor).localeCompare(String(b.nomor)); })
      .map(function (m) {
        return '<tr><td>' + esc(m.nomor || '-') + '</td><td>' + esc(m.nama) + '</td><td>' +
          '<button class="btn small danger" data-act="keluarkan" data-kelas="' + kid + '" data-id="' + m.id + '" data-confirm="Keluarkan mahasiswa dari kelas?">Keluarkan</button></td></tr>';
      });
    return '<p><a href="#/admin/kelas">&larr; Kembali ke daftar kelas</a></p><h1>' + esc(mk.kode) + ' - ' + esc(mk.nama) + ' (Kelas ' + esc(k.nama) + ')</h1>' +
      '<p class="muted">' + esc(k.sem) + ' ' + esc(k.ta) + ' · Dosen: ' + esc(d.nama) + '</p>' +
      '<section class="card"><h2>Tambah anggota kelas</h2><p class="muted">Tempel daftar NIM atau username (dipisah baris, spasi, atau koma).</p>' +
      '<form data-form="addAnggota" data-kelas="' + kid + '"><textarea name="daftar" rows="3" placeholder="mhs6&#10;14624..."></textarea>' +
      '<button class="btn primary" type="submit">Tambahkan</button></form></section>' +
      '<section class="card"><h2>Anggota (' + rows.length + ')</h2>' + table(['NIM', 'Nama', 'Aksi'], rows, 'Belum ada anggota.') + '</section>';
  }

  /* ---- Rekap (dipakai admin & dosen) ---- */
  function vRekap(kid, u) {
    var r = rekapKelas(kid);
    if (!r) return vNotFound();
    if (u.role === 'dosen' && r.k.dosenId !== u.id) return vNotFound();
    var back = u.role === 'admin' ? '#/admin/kelas' : '#/dosen/kelas/' + kid;
    var rows = r.baris.map(function (b, i) {
      return '<tr class="' + (b.ok === false ? 'row-warn' : '') + '"><td>' + (i + 1) + '</td><td>' + esc(b.m.nomor || '-') + '</td><td>' + esc(b.m.nama) + '</td>' +
        '<td>' + b.H + '</td><td>' + b.I + '</td><td>' + b.S + '</td><td>' + b.A + '</td><td>' + b.persen + '%</td>' +
        '<td>' + (b.ok === null ? '-' : b.ok ? 'Memenuhi' : 'Tidak memenuhi') + '</td></tr>';
    });
    return '<p class="noprint"><a href="' + back + '">&larr; Kembali</a></p>' +
      '<h1>Rekap: ' + esc(r.mk.kode) + ' - ' + esc(r.mk.nama) + ' (Kelas ' + esc(r.k.nama) + ')</h1>' +
      '<p class="muted">' + esc(r.k.sem) + ' ' + esc(r.k.ta) + ' · Dosen: ' + esc((r.dosen || {}).nama) + ' · ' + r.tutup.length + ' pertemuan selesai · batas minimal ' + BATAS + '%</p>' +
      '<p class="noprint"><button class="btn primary" data-act="cetak">Cetak / Simpan PDF</button> ' +
      '<button class="btn" data-act="csv" data-id="' + kid + '">Ekspor CSV (Excel)</button></p>' +
      '<section class="card">' + table(['No', 'NIM', 'Nama', 'H', 'I', 'S', 'A', '% Hadir', 'Keterangan'], rows, 'Belum ada mahasiswa di kelas ini.') +
      '<p class="muted">Persentase dihitung dari pertemuan yang sudah ditutup.</p></section>';
  }

  /* ---- Dosen ---- */
  function vDosenDash(u) {
    expire();
    var cards = D.kelas.filter(function (k) { return k.dosenId === u.id; }).map(function (k) {
      var mk = mkOf(k);
      var n = D.anggota.filter(function (a) { return a.kelasId === k.id; }).length;
      var selesai = D.sesi.filter(function (s) { return s.kelasId === k.id && s.status === 'ditutup'; }).length;
      var aktif = D.sesi.find(function (s) { return s.kelasId === k.id && s.status === 'dibuka'; });
      return '<article class="card"><h2>' + esc(mk.kode) + ' - ' + esc(mk.nama) + '</h2>' +
        '<p class="muted">Kelas ' + esc(k.nama) + ' · ' + esc(k.sem) + ' ' + esc(k.ta) + '</p><p>' + jadwalTxt(k) + '</p>' +
        '<p>' + n + ' mahasiswa · ' + selesai + ' pertemuan selesai</p>' +
        (aktif ? '<p>' + badge('live', 'Sesi presensi sedang dibuka') + '</p><a class="btn primary" href="#/dosen/sesi/' + aktif.id + '">Buka sesi berjalan</a> '
          : '<a class="btn primary" href="#/dosen/kelas/' + k.id + '">Kelola presensi</a> ') +
        '<a class="btn" href="#/dosen/rekap/' + k.id + '">Rekap</a></article>';
    });
    return '<h1>Kelas Saya</h1><div class="grid cards">' + (cards.join('') || '<p class="muted">Belum ada kelas yang diplot untuk Anda. Hubungi Admin Program Studi.</p>') + '</div>';
  }
  function vDosenKelas(kid, u) {
    expire();
    var k = kelasOf(kid);
    if (!k || k.dosenId !== u.id) return vNotFound();
    var mk = mkOf(k);
    var sesi = D.sesi.filter(function (s) { return s.kelasId === kid; }).sort(function (a, b) { return b.pertemuan - a.pertemuan; });
    var next = Math.min((sesi[0] ? sesi[0].pertemuan : 0) + 1, 40);
    var n = D.anggota.filter(function (a) { return a.kelasId === kid; }).length;
    var rows = sesi.map(function (s) {
      return '<tr><td>' + s.pertemuan + '</td><td>' + esc(s.topik || '-') + '</td><td>' + fmtWaktu(s.dibuka) + '</td><td>' +
        badge(s.status === 'dibuka' ? 'live' : 'off', s.status === 'dibuka' ? 'Dibuka' : 'Ditutup') + '</td>' +
        '<td><a class="btn small" href="#/dosen/sesi/' + s.id + '">Detail</a></td></tr>';
    });
    return '<p><a href="#/dosen">&larr; Kelas saya</a></p><h1>' + esc(mk.kode) + ' - ' + esc(mk.nama) + ' (Kelas ' + esc(k.nama) + ')</h1>' +
      '<p class="muted">' + esc(k.sem) + ' ' + esc(k.ta) + ' · ' + n + ' mahasiswa</p>' +
      '<section class="card"><h2>Buka sesi presensi</h2><form class="row-form" data-form="bukaSesi" data-kelas="' + kid + '">' +
      '<label>Pertemuan ke-<input type="number" name="pertemuan" min="1" max="40" value="' + next + '" required></label>' +
      '<label>Durasi (menit)<input type="number" name="durasi" min="1" max="180" value="15" required></label>' +
      '<label>Topik (opsional)<input name="topik" maxlength="200"></label><button class="btn primary" type="submit">Buka presensi</button></form>' +
      '<p class="muted">Mahasiswa yang tidak mengklaim sampai waktu habis otomatis tercatat Alpha; Anda tetap dapat mengubahnya.</p></section>' +
      '<section class="card"><h2>Riwayat pertemuan</h2>' + table(['Pertemuan', 'Topik', 'Dibuka', 'Status', ''], rows, 'Belum ada pertemuan.') +
      '<p><a class="btn" href="#/dosen/rekap/' + kid + '">Lihat rekapitulasi</a></p></section>';
  }
  function vDosenSesi(sid, u) {
    expire();
    var s = sesiOf(sid);
    var k = s && kelasOf(s.kelasId);
    if (!s || !k || k.dosenId !== u.id) return vNotFound();
    var mk = mkOf(k);
    var hs = D.hadir.filter(function (h) { return h.sesiId === sid; })
      .map(function (h) { return { h: h, m: user(h.mhsId) }; }).filter(function (x) { return x.m; })
      .sort(function (a, b) { return String(a.m.nomor).localeCompare(String(b.m.nomor)); });
    var c = { H: 0, I: 0, S: 0, A: 0 };
    hs.forEach(function (x) { c[x.h.status] += 1; });
    var rows = hs.map(function (x) {
      var opts = Object.keys(LABEL).map(function (key) { return '<option value="' + key + '"' + (key === x.h.status ? ' selected' : '') + '>' + LABEL[key] + '</option>'; }).join('');
      return '<tr><td>' + esc(x.m.nomor || '-') + '</td><td>' + esc(x.m.nama) + '</td><td>' + badge('st-' + x.h.status, LABEL[x.h.status]) + '</td>' +
        '<td>' + (x.h.waktu ? new Date(x.h.waktu).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta' }) : '-') + '</td>' +
        '<td><select data-act="ubah" data-sesi="' + sid + '" data-id="' + x.m.id + '">' + opts + '</select></td></tr>';
    });
    var aktif = s.status === 'dibuka';
    return '<p><a href="#/dosen/kelas/' + k.id + '">&larr; ' + esc(mk.kode) + ' - ' + esc(mk.nama) + ' (Kelas ' + esc(k.nama) + ')</a></p>' +
      '<h1>Pertemuan ke-' + s.pertemuan + (s.topik ? ' · ' + esc(s.topik) : '') + '</h1>' +
      '<section class="card"><div class="sesi-head"><div>' + badge(aktif ? 'live' : 'off', aktif ? 'Sesi dibuka' : 'Sesi ditutup') +
      (aktif ? '<span class="countdown" data-cd="' + s.berakhir + '" data-prefix="Sisa "></span>' : '') + '</div>' +
      '<div class="summary"><span class="pill h">Hadir <b>' + c.H + '</b></span> <span class="pill i">Izin <b>' + c.I + '</b></span> ' +
      '<span class="pill s">Sakit <b>' + c.S + '</b></span> <span class="pill a">Alpha <b>' + c.A + '</b></span></div></div>' +
      (aktif ? '<div class="actions"><span>+<input type="number" id="menit" value="5" min="1" max="60" class="tiny"> menit</span>' +
        '<button class="btn small" data-act="perpanjang" data-sesi="' + sid + '">Perpanjang</button>' +
        '<button class="btn danger" data-act="tutup" data-sesi="' + sid + '" data-confirm="Tutup sesi presensi sekarang?">Tutup sesi sekarang</button></div>' : '') +
      '</section><section class="card"><h2>Daftar kehadiran <small class="muted">(diperbarui otomatis)</small></h2>' +
      table(['NIM', 'Nama', 'Status', 'Waktu absen', 'Ubah status'], rows) + '</section>';
  }

  /* ---- Mahasiswa ---- */
  function vMhsDash(u) {
    expire();
    var cards = D.sesi.filter(function (s) { return s.status === 'dibuka' && hadirOf(s.id, u.id); })
      .sort(function (a, b) { return a.berakhir - b.berakhir; }).map(function (s) {
        var k = kelasOf(s.kelasId), mk = mkOf(k), d = user(k.dosenId) || {};
        var h = hadirOf(s.id, u.id), aksi;
        if (h.status === 'H') aksi = badge('ok', 'Anda sudah tercatat hadir');
        else if (h.status === 'I' || h.status === 'S') aksi = badge('off', 'Status: ' + LABEL[h.status] + ' (diatur dosen)');
        else aksi = '<button class="btn primary big" data-act="klaim" data-sesi="' + s.id + '">Saya Hadir</button>';
        return '<article class="card sesi-card"><h2>' + esc(mk.kode) + ' - ' + esc(mk.nama) + ' <small>(Kelas ' + esc(k.nama) + ')</small></h2>' +
          '<p class="muted">Pertemuan ke-' + s.pertemuan + ' · ' + esc(d.nama) + (s.topik ? ' · ' + esc(s.topik) : '') + '</p>' +
          '<p>Sisa waktu: <b class="countdown" data-cd="' + s.berakhir + '"></b></p>' + aksi + '</article>';
      });
    return '<h1>Presensi</h1>' + cards.join('') +
      (cards.length ? '' : '<p class="muted">Tidak ada sesi presensi yang sedang dibuka. Halaman ini diperbarui otomatis.</p>');
  }
  function vMhsRiwayat(u) {
    expire();
    var secs = D.anggota.filter(function (a) { return a.mhsId === u.id; }).map(function (a) {
      var k = kelasOf(a.kelasId); if (!k) return '';
      var mk = mkOf(k), d = user(k.dosenId) || {};
      var sesi = D.sesi.filter(function (s) { return s.kelasId === k.id; }).sort(function (x, y) { return x.pertemuan - y.pertemuan; });
      var c = { H: 0, I: 0, S: 0, A: 0 }, total = 0;
      var rows = sesi.map(function (s) {
        var h = hadirOf(s.id, u.id), st = h ? h.status : 'A';
        if (s.status === 'ditutup') { total += 1; c[st] += 1; }
        return '<tr><td>' + s.pertemuan + '</td><td>' + esc(s.topik || '-') + '</td><td>' + fmtWaktu(s.dibuka) + '</td><td>' +
          (s.status === 'dibuka' ? 'Berlangsung' : LABEL[st]) + '</td><td>' + esc(h && h.ket || '') + '</td></tr>';
      });
      var persen = total ? Math.round(c.H / total * 1000) / 10 : 0;
      return '<section class="card"><h2>' + esc(mk.kode) + ' - ' + esc(mk.nama) + ' <small>(Kelas ' + esc(k.nama) + ')</small></h2>' +
        '<p class="muted">' + esc(k.sem) + ' ' + esc(k.ta) + ' · ' + esc(d.nama) + '</p><p>' +
        '<span class="pill h">Hadir <b>' + c.H + '</b></span> <span class="pill i">Izin <b>' + c.I + '</b></span> ' +
        '<span class="pill s">Sakit <b>' + c.S + '</b></span> <span class="pill a">Alpha <b>' + c.A + '</b></span> ' +
        (total ? badge(persen >= BATAS ? 'ok' : 'warn', persen + '% dari ' + total + ' pertemuan') : '') + '</p>' +
        table(['Pertemuan', 'Topik', 'Tanggal', 'Status', 'Catatan'], rows, 'Belum ada pertemuan.') + '</section>';
    });
    return '<h1>Riwayat Kehadiran</h1>' + (secs.join('') || '<p class="muted">Anda belum terdaftar pada kelas mana pun.</p>');
  }

  function vNotFound() {
    return '<section class="card narrow"><h1>Tidak ditemukan</h1><p>Halaman atau data yang Anda cari tidak ada.</p><p><a class="btn" href="#/">Kembali ke beranda</a></p></section>';
  }
  function vForbidden() {
    return '<section class="card narrow"><h1>Akses ditolak</h1><p>Anda tidak memiliki hak akses ke halaman ini.</p><p><a class="btn" href="#/">Kembali ke beranda</a></p></section>';
  }

  /* ================= Router ================= */
  var app = document.getElementById('app');
  var loginError = null;

  function route() {
    expire();
    var hash = (location.hash || '#/').replace(/^#/, '');
    var u = me();
    if (!u || !u.aktif) {
      if (u) setMe(null);
      app.innerHTML = vLogin(loginError);
      loginError = null;
      return;
    }
    var parts = hash.split('/').filter(Boolean);
    if (!parts.length || parts[0] !== u.role) {
      if (!parts.length) { location.hash = home(u.role); return; }
      app.innerHTML = layout(u, vForbidden());
      return;
    }
    var p1 = parts[1], p2 = parts[2], id = parseInt(p2, 10), html;
    if (u.role === 'admin') {
      if (!p1) html = vAdminDash();
      else if (p1 === 'dosen' || p1 === 'mahasiswa') html = vUsers(p1);
      else if (p1 === 'mk') html = vMk();
      else if (p1 === 'kelas') html = p2 ? vKelasDetail(id) : vKelas();
      else if (p1 === 'rekap') html = vRekap(id, u);
      else html = vNotFound();
    } else if (u.role === 'dosen') {
      if (!p1) html = vDosenDash(u);
      else if (p1 === 'kelas') html = vDosenKelas(id, u);
      else if (p1 === 'sesi') html = vDosenSesi(id, u);
      else if (p1 === 'rekap') html = vRekap(id, u);
      else html = vNotFound();
    } else {
      if (!p1) html = vMhsDash(u);
      else if (p1 === 'riwayat') html = vMhsRiwayat(u);
      else html = vNotFound();
    }
    app.innerHTML = layout(u, html);
    tick();
  }

  /* ================= Aksi ================= */
  function toInt(v, d) { var n = parseInt(v, 10); return isNaN(n) ? d : n; }
  function clean(v, max) { return String(v == null ? '' : v).trim().slice(0, max || 200); }
  function usernameAda(un) {
    return D.users.some(function (x) { return x.username.toLowerCase() === un.toLowerCase(); });
  }
  function nomorAda(role, no) {
    return !!no && D.users.some(function (x) { return x.role === role && x.nomor === no; });
  }

  var forms = {
    login: function (f) {
      var un = clean(f.username, 60), pw = String(f.password || '');
      var u = D.users.find(function (x) { return x.username.toLowerCase() === un.toLowerCase(); });
      if (!u || u.password !== pw || !u.aktif) { loginError = 'Username atau password salah.'; route(); return; }
      setMe(u.id);
      location.hash = home(u.role);
      route();
    },
    addUser: function (f, el) {
      var role = el.dataset.role, un = clean(f.username, 60), nama = clean(f.nama, 120), no = clean(f.nomor, 30), pw = String(f.password || '');
      if (!un || !nama || pw.length < 8) { setFlash('error', 'Username, nama wajib diisi dan password minimal 8 karakter.'); return route(); }
      if (usernameAda(un) || nomorAda(role, no)) { setFlash('error', 'Username atau NIM/NIDN sudah digunakan.'); return route(); }
      D.users.push({ id: nid(), username: un, password: pw, nama: nama, role: role, nomor: no, aktif: true });
      save(); setFlash('success', 'Akun ' + nama + ' berhasil dibuat.'); route();
    },
    imporMhs: function (f) {
      var lines = String(f.data || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean).slice(0, 1000);
      var ok = 0, gagal = [];
      lines.forEach(function (line, i) {
        var p = line.split(',').map(function (s) { return clean(s, 120); });
        if (!p[0] || !p[1] || !p[3] || p[3].length < 8 || usernameAda(p[0]) || nomorAda('mahasiswa', p[2])) { gagal.push(i + 1); return; }
        D.users.push({ id: nid(), username: p[0], password: p[3], nama: p[1], role: 'mahasiswa', nomor: p[2] || '', aktif: true });
        ok += 1;
      });
      save();
      setFlash(gagal.length ? 'error' : 'success', 'Impor selesai: ' + ok + ' berhasil' + (gagal.length ? ', baris gagal: ' + gagal.slice(0, 20).join(', ') : '') + '.');
      route();
    },
    addMk: function (f) {
      var kode = clean(f.kode, 20), nama = clean(f.nama, 120), sks = toInt(f.sks, 2);
      if (!kode || !nama || sks < 1 || sks > 8) { setFlash('error', 'Kode, nama, dan SKS (1-8) wajib diisi.'); return route(); }
      if (D.mk.some(function (m) { return m.kode.toLowerCase() === kode.toLowerCase(); })) { setFlash('error', 'Kode mata kuliah sudah ada.'); return route(); }
      D.mk.push({ id: nid(), kode: kode, nama: nama, sks: sks }); save(); setFlash('success', 'Mata kuliah ditambahkan.'); route();
    },
    addKelas: function (f) {
      var mkId = toInt(f.mkId), dosenId = toInt(f.dosenId), nama = clean(f.nama, 20), ta = clean(f.ta, 20), sem = clean(f.sem, 10);
      if (!mkId || !dosenId || !nama || !/^\d{4}\/\d{4}$/.test(ta) || (sem !== 'Ganjil' && sem !== 'Genap')) {
        setFlash('error', 'Data kelas tidak valid (tahun ajaran format 2026/2027).'); return route();
      }
      if (D.kelas.some(function (k) { return k.mkId === mkId && k.nama === nama && k.ta === ta && k.sem === sem; })) { setFlash('error', 'Kelas dengan kombinasi tersebut sudah ada.'); return route(); }
      D.kelas.push({ id: nid(), mkId: mkId, nama: nama, dosenId: dosenId, ta: ta, sem: sem, hari: clean(f.hari, 10), mulai: clean(f.mulai, 5), selesai: clean(f.selesai, 5), ruang: clean(f.ruang, 30) });
      save(); setFlash('success', 'Kelas berhasil dibuat.'); route();
    },
    addAnggota: function (f, el) {
      var kid = toInt(el.dataset.kelas);
      var tokens = String(f.daftar || '').split(/[\s,;]+/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 1000);
      var ok = 0, tidak = [];
      tokens.forEach(function (t) {
        var m = D.users.find(function (x) { return x.role === 'mahasiswa' && x.aktif && (x.nomor === t || x.username.toLowerCase() === t.toLowerCase()); });
        if (!m) { tidak.push(t); return; }
        if (!D.anggota.some(function (a) { return a.kelasId === kid && a.mhsId === m.id; })) { D.anggota.push({ kelasId: kid, mhsId: m.id }); ok += 1; }
      });
      save();
      setFlash(tidak.length ? 'error' : 'success', ok + ' mahasiswa ditambahkan.' + (tidak.length ? ' Tidak ditemukan: ' + tidak.slice(0, 15).join(', ') + '.' : ''));
      route();
    },
    bukaSesi: function (f, el) {
      var kid = toInt(el.dataset.kelas), pert = toInt(f.pertemuan), dur = toInt(f.durasi, 15), u = me();
      var k = kelasOf(kid);
      if (!k || k.dosenId !== u.id) { setFlash('error', 'Kelas tidak ditemukan.'); return route(); }
      if (!pert || pert < 1 || pert > 40 || dur < 1 || dur > 180) { setFlash('error', 'Pertemuan harus 1-40 dan durasi 1-180 menit.'); return route(); }
      try {
        var sid = bukaSesi(kid, pert, clean(f.topik, 200), dur);
        setFlash('success', 'Sesi presensi pertemuan ke-' + pert + ' dibuka selama ' + dur + ' menit.');
        location.hash = '#/dosen/sesi/' + sid; // dirender oleh event hashchange
      } catch (e) { setFlash('error', e.message); route(); }
    }
  };

  var acts = {
    logout: function () { setMe(null); location.hash = '#/'; route(); },
    reset: function () { D = seed(); save(); setFlash('success', 'Data dipulihkan ke kondisi awal.'); route(); },
    toggleUser: function (el) {
      var x = user(toInt(el.dataset.id));
      if (x && x.role !== 'admin') { x.aktif = !x.aktif; save(); }
      route();
    },
    hapusMk: function (el) {
      var id = toInt(el.dataset.id);
      if (D.kelas.some(function (k) { return k.mkId === id; })) setFlash('error', 'Mata kuliah masih dipakai oleh kelas, tidak bisa dihapus.');
      else { D.mk = D.mk.filter(function (m) { return m.id !== id; }); save(); setFlash('success', 'Mata kuliah dihapus.'); }
      route();
    },
    hapusKelas: function (el) {
      var id = toInt(el.dataset.id);
      var sids = D.sesi.filter(function (s) { return s.kelasId === id; }).map(function (s) { return s.id; });
      D.hadir = D.hadir.filter(function (h) { return sids.indexOf(h.sesiId) < 0; });
      D.sesi = D.sesi.filter(function (s) { return s.kelasId !== id; });
      D.anggota = D.anggota.filter(function (a) { return a.kelasId !== id; });
      D.kelas = D.kelas.filter(function (k) { return k.id !== id; });
      save(); setFlash('success', 'Kelas dihapus beserta data presensinya.'); route();
    },
    keluarkan: function (el) {
      var kid = toInt(el.dataset.kelas), mid = toInt(el.dataset.id);
      D.anggota = D.anggota.filter(function (a) { return !(a.kelasId === kid && a.mhsId === mid); });
      save(); route();
    },
    tutup: function (el) {
      var s = sesiOf(toInt(el.dataset.sesi)), u = me();
      var k = s && kelasOf(s.kelasId);
      if (s && k && k.dosenId === u.id && s.status === 'dibuka') { s.status = 'ditutup'; s.ditutup = Date.now(); save(); setFlash('success', 'Sesi presensi ditutup.'); }
      route();
    },
    perpanjang: function (el) {
      var s = sesiOf(toInt(el.dataset.sesi)), u = me();
      var k = s && kelasOf(s.kelasId);
      var m = Math.min(Math.max(toInt(($('#menit') || {}).value, 5), 1), 60);
      if (s && k && k.dosenId === u.id && s.status === 'dibuka') {
        s.berakhir = Math.max(Date.now(), s.berakhir) + m * 60000; save(); setFlash('success', 'Sesi diperpanjang ' + m + ' menit.');
      } else setFlash('error', 'Sesi tidak ditemukan atau sudah ditutup.');
      route();
    },
    klaim: function (el) {
      var r = klaim(toInt(el.dataset.sesi), me().id);
      setFlash(r.ok ? 'success' : 'error', r.msg); route();
    },
    cetak: function () { window.print(); },
    csv: function (el) {
      var r = rekapKelas(toInt(el.dataset.id));
      if (!r) return;
      var q = function (v) {
        var s = String(v == null ? '' : v);
        if (/^[=+\-@]/.test(s)) s = "'" + s;
        return '"' + s.replace(/"/g, '""') + '"';
      };
      var out = [['No', 'NIM', 'Nama', 'Hadir', 'Izin', 'Sakit', 'Alpha', '% Hadir', 'Keterangan']];
      r.baris.forEach(function (b, i) {
        out.push([i + 1, b.m.nomor || '-', b.m.nama, b.H, b.I, b.S, b.A, b.persen + '%', b.ok === null ? '-' : b.ok ? 'Memenuhi' : 'Tidak memenuhi']);
      });
      var text = '\ufeff' + out.map(function (row) { return row.map(q).join(','); }).join('\r\n');
      var blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'rekap_' + r.mk.kode + '_' + r.k.nama + '.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    }
  };

  /* ================= Event ================= */
  document.addEventListener('submit', function (e) {
    var el = e.target;
    var name = el.dataset && el.dataset.form;
    if (!name || !forms[name]) return;
    e.preventDefault();
    var f = {};
    new FormData(el).forEach(function (v, k) { f[k] = v; });
    forms[name](f, el);
  });
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('button[data-act]') : null;
    if (!el || !acts[el.dataset.act]) return;
    if (el.dataset.confirm && !window.confirm(el.dataset.confirm)) return;
    acts[el.dataset.act](el);
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.tagName !== 'SELECT' || el.dataset.act !== 'ubah') return;
    var sid = toInt(el.dataset.sesi), mid = toInt(el.dataset.id), u = me();
    var s = sesiOf(sid), k = s && kelasOf(s.kelasId), h = hadirOf(sid, mid);
    if (!s || !k || k.dosenId !== u.id || !h || !LABEL[el.value]) return;
    h.status = el.value; h.sumber = 'dosen';
    h.waktu = el.value === 'H' ? (h.waktu || Date.now()) : null;
    save(); route();
  });

  window.addEventListener('hashchange', route);
  // Sinkron antar tab: perubahan data dari tab lain langsung tampil (mis. dosen & mahasiswa di dua tab).
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY) return;
    try { D = JSON.parse(e.newValue); } catch (x) { return; }
    var a = document.activeElement;
    if (a && (a.tagName === 'SELECT' || a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return;
    route();
  });

  function tick() {
    var els = document.querySelectorAll('[data-cd]');
    var habis = false;
    for (var i = 0; i < els.length; i++) {
      var sisa = parseInt(els[i].dataset.cd, 10) - Date.now();
      els[i].textContent = (els[i].dataset.prefix || '') + fmtMenit(sisa);
      if (sisa <= 0) habis = true;
    }
    return habis;
  }
  setInterval(function () {
    if (tick()) { expire(); route(); }
  }, 1000);

  load();
  route();
})();
