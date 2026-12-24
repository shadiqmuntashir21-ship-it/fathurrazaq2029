# MFR Territorial Dashboard

Dashboard informasi publik Sulawesi Tengah dan dokumentasi publik bersumber. Peta interaktif BIG hingga kecamatan, navigasi, pencarian, unduhan GeoJSON, status ketersediaan data, dan arsip kronologis.

## Data
- BIG: 13 kabupaten/kota, 175 nama kecamatan unik pada pemeriksaan dataset metadata 2022. Jumlah tersebut tidak diklaim sebagai jumlah administratif terbaru.
- BPS/Kemendagri: tautan rujukan; statistik belum diimpor.
- `data/public-records.json`: arsip publik awal kosong; hanya catatan faktual dengan judul, tanggal ISO, nama sumber, URL HTTPS, dan ringkasan opsional. Tidak ada data fiktif atau data personal pemilih.

## Development
HTML/CSS/JS tanpa dependensi, Vercel serverless untuk API peta. `develop` menghasilkan preview; `main` adalah branch produksi. Supabase dihubungkan pada preview melalui API baca-saja `/api/dpr2024` dan halaman `/tps.html`. Konfigurasi Vercel: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (bukan service-role).


## Dataset historis DPR RI 2024
- Kota Palu: `PALU - FIX.pdf`, 1.072 TPS, 125 caleg, 134.000 nilai suara, total suara pribadi 175.369.
- Pemeriksaan seluruh perolehan suara: MD5 `bef4e2e0e90bb27a7da8f559f65722f9` dari urutan kode TPS, candidate_id, suara. Hasil database identik dengan ekstraksi PDF. Tidak mencakup suara partai saja.
- Schema: `supabase/migrations/20261218_dpr2024_historical_results.sql`; RLS baca-saja, dataset diterbitkan setelah pemeriksaan. Data sumber berisi hasil agregat publik, bukan informasi individu pemilih.

## Peta tematik dan ketahanan geometri
Snapshot BIG diperoleh 18 Desember 2026 melalui API peta aplikasi: 13 kabupaten/kota Sulteng, 8 kecamatan dan 46 kelurahan Palu; metadata dan edisi sumber dipertahankan. Salinan disimpan di `data/geo/` agar level tersebut dapat ditampilkan tanpa panggilan BIG langsung. Peta historis menampilkan total suara pribadi caleg atau jumlah TPS; wilayah tanpa dataset berwarna abu-abu dan tidak dianggap nol. Data dan batas bersifat historis/indikatif, bukan proyeksi dukungan.

Peta historis dapat difilter per partai dan per caleg. Panel wilayah menghitung persentase terhadap seluruh suara pribadi caleg, menampilkan caleg teratas, serta menyediakan peringkat lengkap 18 partai dan 125 caleg. Agregat partai pada dashboard adalah penjumlahan suara pribadi caleg, bukan total resmi partai, karena dataset sumber belum memuat suara yang dicoblos langsung pada lambang partai. TPS dapat ditelusuri melalui browser data; titik geografis TPS belum dipetakan karena koordinat TPS tidak tersedia pada dataset dan tidak digantikan dengan data dummy.

## Atlas hasil historis
- Lapisan: akumulasi caleg partai tertinggi, caleg tertinggi, jumlah dan persentase suara pribadi, selisih dua caleg teratas sebagai persentase semua suara pribadi, serta jumlah TPS. Warna kategori membedakan entitas, bukan warna resmi partai. Seri ditandai tersendiri.
- Filter partai/caleg berlaku pada jumlah dan persentase suara pribadi. Peringkat dan selisih dua caleg teratas selalu dihitung dari seluruh caleg di wilayah tersebut.
- Agregat disusun sekali per wilayah pada saat data diterima, bukan dihitung ulang setiap kali pointer bergerak. Maksimal tiga permintaan geografi berjalan bersamaan; gagal muat dapat dicoba ulang.
- Perbandingan wilayah hanya tersedia jika kedua wilayah memiliki data pada tingkat administratif yang sama.
- Tidak ada proyeksi, informasi individu pemilih, atau koordinat TPS buatan. Cakupan ditampilkan sesuai dataset yang berhasil dimuat.
- Tes perhitungan: `node --test tests/map-analytics.test.js`. Tes browser opsional: `node --test tests/map-browser.test.js` dengan Playwright dan Chromium terpasang (atur `CHROMIUM_PATH` jika diperlukan). Data fixture tes bukan hasil pemilu dan tidak digunakan dalam aplikasi.
