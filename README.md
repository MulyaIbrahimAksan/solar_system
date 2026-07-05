# Simulasi Tata Surya 3D — UAS Grafika Komputer

Simulasi edukasi tata surya interaktif menggunakan Three.js.

## Struktur Folder

```
tata_surya_project/
├── index.html              # Halaman utama
├── css/
│   └── style.css            # Styling UI (panel kontrol, info card, dll)
├── js/
│   └── main.js               # Seluruh logika scene, kontrol, animasi
├── textures/                 # File tekstur planet (.jpg/.png)
│   ├── sun.jpg
│   ├── mercury.jpg
│   ├── venus.jpg
│   ├── earth.jpg
│   ├── moon.jpg
│   ├── mars.jpg
│   ├── jupiter.jpg
│   ├── saturn.jpg
│   ├── saturn_ring.png
│   ├── uranus.jpg
│   └── neptune.jpg
└── generate_textures_v2.py   # Script Python pembuat tekstur (opsional, untuk regenerasi)
```

## Cara Menjalankan

**PENTING:** jangan buka `index.html` langsung dengan cara double-click (protokol `file://`),
karena browser akan memblokir pemuatan file tekstur lokal karena kebijakan CORS.
Jalankan lewat local server sederhana:

### Opsi 1 — Python (paling mudah, sudah ada di kebanyakan komputer)
```bash
cd tata_surya_project
python3 -m http.server 8000
```
Lalu buka `http://localhost:8000` di browser.

### Opsi 2 — VS Code Live Server
Buka folder ini di VS Code, install ekstensi **Live Server**, klik kanan
`index.html` → "Open with Live Server".

### Opsi 3 — Node.js
```bash
npx serve .
```

## Kontrol

| Input | Aksi |
|---|---|
| Klik kiri + seret | Putar kamera mengelilingi tata surya |
| Scroll mouse | Zoom in / out |
| Klik planet | Tampilkan data planet (jarak dari Matahari, jarak dari planet terdekat, periode orbit, diameter, fakta) |
| Spasi | Jeda / lanjutkan simulasi |
| ↑ / ↓ | Percepat / perlambat simulasi |
| Tombol angka 1–8 | Lompat kamera ke planet tertentu |
| Tombol "Ubah Matahari jadi Black Hole" | Mengganti Matahari dengan lubang hitam; semua planet perlahan tersedot dan hilang |

## Regenerasi Tekstur (opsional)

Tekstur dibuat secara prosedural dari fungsi noise berbasis sudut (longitude/latitude)
memakai Python + NumPy + Pillow, sehingga otomatis seamless saat dipetakan ke sphere.
Untuk membuat ulang dengan variasi berbeda:

```bash
pip install pillow numpy
python3 generate_textures_v2.py
```

## Catatan untuk Paper

- **Texture mapping**: `THREE.TextureLoader` memuat file `.jpg`/`.png` dari folder
  `textures/` dan dipetakan ke `SphereGeometry` lewat `MeshPhongMaterial({ map: ... })`.
- **Lighting**: `THREE.PointLight` di posisi Matahari (cahaya utama) + `THREE.AmbientLight`
  (pencahayaan ambien redup agar sisi gelap planet tetap sedikit terlihat).
- **Particle system**: starfield dibangun dari `THREE.Points` + `THREE.BufferGeometry`
  (3.500 partikel tersebar di permukaan bola besar).
- **Kontrol kamera** dibuat manual (koordinat sferis) tanpa addon `OrbitControls`,
  supaya proyek tetap berjalan hanya dengan satu file core Three.js (`three.min.js`)
  tanpa dependensi tambahan.
- Jarak dan ukuran planet **diskalakan untuk kenyamanan visual**, bukan representasi
  skala asli (jarak asli antar planet terlalu jauh untuk divisualisasikan bersamaan).
