# Absensi Perkuliahan (versi web statis)

Tampilan lengkap Sistem Informasi Absensi Perkuliahan untuk tiga peran (Admin Prodi, Dosen, Mahasiswa). Hanya HTML, CSS, dan JavaScript, tanpa server dan tanpa database, jadi bisa dipasang di GitHub Pages.

Data disimpan di `localStorage` browser pengunjung. Artinya data tidak dibagikan antar perangkat: tiap browser punya salinan datanya sendiri.

## Akun contoh
| Peran | Username | Password |
|---|---|---|
| Admin | `admin` | `admin123` |
| Dosen | `dosen1` / `dosen2` | `dosen123` |
| Mahasiswa | `mhs1` … `mhs8` | `mhs123` |

## Memasang di GitHub Pages
1. Buat repositori baru di GitHub (public), misalnya `absensi`.
2. Unggah **isi folder ini** ke repositori (`index.html`, `css/`, `js/`, `.nojekyll`). Bisa lewat tombol *Add file > Upload files* di GitHub.
3. Buka *Settings > Pages*. Pada *Build and deployment*, pilih **Deploy from a branch**, branch `main`, folder `/ (root)`, lalu *Save*.
4. Tunggu 1–2 menit. Alamatnya: `https://USERNAME.github.io/absensi/`.

## Mencoba alur presensi
Buka dua tab di browser yang sama. Tab 1 masuk sebagai `dosen1` dan membuka sesi presensi. Tab 2 masuk sebagai `mhs1`, lalu menekan **Saya Hadir**. Perubahan langsung terlihat di tab dosen.

Tombol **Pulihkan data awal** ada di dashboard admin.

## Batasan
- Login hanya memeriksa data di browser, sehingga tidak aman untuk data asli.
- Ekspor rekap berupa **CSV** (dibuka di Excel) dan **Cetak / Simpan PDF** lewat dialog cetak browser.
- Untuk penggunaan nyata dengan banyak pengguna, gunakan versi server (`absensi-kuliah.zip`) yang memakai database dan login terproteksi.
