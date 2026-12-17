# MFR Territorial Dashboard

Dashboard informasi publik Sulawesi Tengah dan dokumentasi publik bersumber. Peta interaktif BIG hingga kecamatan, navigasi, pencarian, unduhan GeoJSON, status ketersediaan data, dan arsip kronologis.

## Data
- BIG: 13 kabupaten/kota, 175 nama kecamatan unik pada pemeriksaan dataset metadata 2022. Jumlah tersebut tidak diklaim sebagai jumlah administratif terbaru.
- BPS/Kemendagri: tautan rujukan; statistik belum diimpor.
- `data/public-records.json`: arsip publik awal kosong; hanya catatan faktual dengan judul, tanggal ISO, nama sumber, URL HTTPS, dan ringkasan opsional. Tidak ada data fiktif atau data personal pemilih.

## Development
HTML/CSS/JS tanpa dependensi, Vercel serverless untuk API peta. `develop` menghasilkan preview; `main` adalah branch produksi. Supabase belum dihubungkan pada aplikasi.
