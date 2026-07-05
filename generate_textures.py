"""
generate_textures.py
Membuat file-file tekstur (.jpg/.png) untuk setiap benda langit secara
prosedural memakai fractal noise berbasis sudut (longitude/latitude),
sehingga otomatis menyambung mulus (seamless) saat dipetakan ke
SphereGeometry di Three.js -- tidak ada sambungan/seam yang terlihat
di sisi kiri-kanan tekstur.

Jalankan sekali: python3 generate_textures.py
Hasil disimpan di folder textures/
"""
import math
import random
import numpy as np
from PIL import Image

OUT = "textures"
W, H = 768, 384


def angle_diff(a, b):
    return (a - b + math.pi) % (2 * math.pi) - math.pi


def lonlat_grid(width=W, height=H):
    lon = np.linspace(-math.pi, math.pi, width, endpoint=False)
    lat = np.linspace(-math.pi / 2, math.pi / 2, height)
    return np.meshgrid(lon, lat)


def fractal_noise(LON, LAT, octaves=7, seed=0, lat_warp=1.0):
    """Sum-of-sines fractal noise. Frekuensi longitude SELALU bilangan
    bulat agar tekstur tetap seamless saat di-wrap horizontal di sphere."""
    rng = random.Random(seed)
    total = np.zeros_like(LON)
    amp = 1.0
    amp_sum = 0.0
    for i in range(octaves):
        f_lon = rng.randint(2, 5 + i * 3)
        f_lat = rng.uniform(1.5, 4 + i * 1.5) * lat_warp
        phase = rng.uniform(0, 2 * math.pi)
        total += amp * np.sin(LON * f_lon + phase) * np.cos(LAT * f_lat + phase * 0.5)
        amp_sum += amp
        amp *= 0.58
    total /= amp_sum
    return (total - total.min()) / (total.max() - total.min())  # normalisasi 0..1


def make_rocky(filename, base_rgb, accent_rgb, n_craters=55, seed=0):
    random.seed(seed)
    LON, LAT = lonlat_grid()
    noise = fractal_noise(LON, LAT, octaves=6, seed=seed)

    img = np.zeros((H, W, 3), dtype=np.float32)
    for c in range(3):
        img[:, :, c] = base_rgb[c] + (accent_rgb[c] - base_rgb[c]) * noise

    crater_mask = np.zeros((H, W), dtype=np.float32)
    for _ in range(n_craters):
        clon = random.uniform(-math.pi, math.pi)
        clat = random.uniform(-math.pi / 2 * 0.85, math.pi / 2 * 0.85)
        r = random.uniform(0.025, 0.09)
        dlon = angle_diff(LON, clon)
        dlat = LAT - clat
        dist = np.sqrt(dlon ** 2 * 0.6 + dlat ** 2)
        rim = np.clip(1 - np.abs(dist - r * 0.85) / (r * 0.3), 0, 1) * 0.5
        body = np.clip(1 - dist / r, 0, 1) ** 1.5
        crater_mask = np.maximum(crater_mask, np.clip(body - rim, 0, 1) * random.uniform(0.35, 0.8))

    acc = np.array(accent_rgb, dtype=np.float32) * 0.6
    for c in range(3):
        img[:, :, c] = img[:, :, c] * (1 - crater_mask * 0.55) + acc[c] * crater_mask * 0.55

    img = np.clip(img, 0, 255).astype(np.uint8)
    Image.fromarray(img, "RGB").save(f"{OUT}/{filename}", quality=92)
    print("saved", filename)


def make_earth(filename, ocean_rgb, land_rgb, deep_ocean_rgb, seed=3):
    LON, LAT = lonlat_grid()
    continent_noise = fractal_noise(LON, LAT, octaves=6, seed=seed)
    detail_noise = fractal_noise(LON, LAT, octaves=5, seed=seed + 50)

    land_mask = (continent_noise > 0.56).astype(np.float32)
    # haluskan tepi pantai sedikit
    edge = np.clip((continent_noise - 0.50) / 0.10, 0, 1)

    img = np.zeros((H, W, 3), dtype=np.float32)
    ocean = np.array(ocean_rgb, dtype=np.float32)
    deep = np.array(deep_ocean_rgb, dtype=np.float32)
    land = np.array(land_rgb, dtype=np.float32)

    for c in range(3):
        ocean_col = deep[c] + (ocean[c] - deep[c]) * detail_noise
        land_col = land[c] * (0.85 + 0.3 * detail_noise)
        img[:, :, c] = ocean_col * (1 - edge) + land_col * edge

    # tudung es kutub sederhana
    polar = np.clip((np.abs(LAT) - math.radians(68)) / math.radians(15), 0, 1)
    for c in range(3):
        img[:, :, c] = img[:, :, c] * (1 - polar) + 235 * polar

    img = np.clip(img, 0, 255).astype(np.uint8)
    Image.fromarray(img, "RGB").save(f"{OUT}/{filename}", quality=92)
    print("saved", filename)


def make_gas(filename, colors, seed=0):
    random.seed(seed)
    LON, LAT = lonlat_grid()
    n = len(colors)

    swirl = fractal_noise(LON, LAT, octaves=5, seed=seed, lat_warp=0.3) - 0.5
    band_pos = (LAT / (math.pi / 2)) * (n / 2) + n / 2 + swirl * 2.2
    idx = np.mod(band_pos.astype(int), n)

    colors_arr = np.array(colors, dtype=np.float32)
    img = colors_arr[idx]

    shade = fractal_noise(LON, LAT, octaves=4, seed=seed + 99) - 0.5
    for c in range(3):
        img[:, :, c] = np.clip(img[:, :, c] + shade * 18, 0, 255)

    img = img.astype(np.uint8)
    Image.fromarray(img, "RGB").save(f"{OUT}/{filename}", quality=92)
    print("saved", filename)


def make_sun(filename):
    LON, LAT = lonlat_grid()
    noise = fractal_noise(LON, LAT, octaves=7, seed=42)

    base = np.array([244, 134, 26], dtype=np.float32)
    bright = np.array([255, 246, 216], dtype=np.float32)
    img = np.zeros((H, W, 3), dtype=np.float32)
    for c in range(3):
        img[:, :, c] = base[c] + (bright[c] - base[c]) * noise

    img = np.clip(img, 0, 255).astype(np.uint8)
    Image.fromarray(img, "RGB").save(f"{OUT}/{filename}", quality=92)
    print("saved", filename)


def make_ring(filename, colors, height=384, width=8, seed=8):
    random.seed(seed)
    img = np.zeros((height, width, 4), dtype=np.uint8)
    for y in range(height):
        col = colors[random.randint(0, len(colors) - 1)]
        gap = random.random() < 0.05
        alpha = 0 if gap else random.randint(110, 255)
        img[y, :, 0] = col[0]
        img[y, :, 1] = col[1]
        img[y, :, 2] = col[2]
        img[y, :, 3] = alpha
    Image.fromarray(img, "RGBA").save(f"{OUT}/{filename}")
    print("saved", filename)


if __name__ == "__main__":
    import os
    os.makedirs(OUT, exist_ok=True)

    make_sun("sun.jpg")
    make_rocky("mercury.jpg", (156, 141, 123), (94, 83, 71), n_craters=50, seed=1)
    make_rocky("venus.jpg", (217, 178, 124), (184, 137, 90), n_craters=12, seed=2)
    make_earth("earth.jpg", ocean_rgb=(58, 109, 168), land_rgb=(63, 138, 78), deep_ocean_rgb=(24, 56, 102), seed=3)
    make_rocky("moon.jpg", (172, 172, 172), (112, 112, 112), n_craters=55, seed=4)
    make_rocky("mars.jpg", (184, 84, 47), (132, 56, 29), n_craters=65, seed=5)

    make_gas("jupiter.jpg", [
        (217, 180, 143), (200, 154, 110), (227, 196, 160),
        (184, 132, 90), (222, 202, 176)
    ], seed=6)
    make_gas("saturn.jpg", [
        (232, 211, 160), (214, 189, 132), (240, 224, 184), (199, 171, 120)
    ], seed=7)
    make_gas("uranus.jpg", [
        (172, 224, 224), (191, 232, 232), (157, 213, 216), (200, 238, 236)
    ], seed=9)
    make_gas("neptune.jpg", [
        (62, 91, 196), (74, 110, 212), (50, 76, 173), (88, 124, 222)
    ], seed=10)

    make_ring("saturn_ring.png", [
        (232, 211, 160), (214, 189, 132), (240, 224, 184), (199, 171, 120)
    ], seed=8)

    print("\nSemua tekstur berhasil dibuat di folder textures/")
