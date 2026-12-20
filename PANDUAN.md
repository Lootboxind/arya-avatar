# Panduan Cepat — Arya (Avatar AI 3D)

Avatar 3D yang bisa ngobrol (suara + kamera + ingatan), berkepribadian "Arya".
Dibangun di atas [TalkingHead-3D](https://github.com/TheSuraj01/TalkingHead-3D) (lisensi MIT).

## Yang kamu butuh di PC
- **Node.js** versi 18 atau lebih baru → cek: `node --version`
- Koneksi internet (buat API Groq + CDN model)
- Kunci API Groq (gratis) dari https://console.groq.com/keys

## Cara jalanin (pertama kali)

```bash
# 1) Masuk ke folder proyek
cd TalkingHead-3D

# 2) Install dependensi
npm install

# 3) Buat file konfigurasi dari contoh
cp .env.example .env
#    lalu edit .env, isi:
#    GROQ_API_KEY=<kunci-groq-kamu>
#    PORT=3000

# 4) Build + jalankan server
npm run execute
#    (ini = npm run build && npm start)

# 5) Buka di browser
#    http://localhost:3000
```

Kalau port 3000 kepakai, ganti `PORT` di `.env` (misal 3010), lalu buka `http://localhost:3010`.

## Cara pakai

| Fitur | Cara |
|---|---|
| Ngobrol nulis | Ketik di kotak bawah, tekan Enter |
| Ngobrol suara | Tekan tombol mic (butuh izin mikrofon) |
| Kamera (Arya lihatmu) | Klik tombol 👁️ pojok kanan bawah |
| Ganti avatar/pose/ekspresi | Menu di dalam app |

- Kalau kamera menyala, Arya ngecek ekspresimu (senyum/sedih/kesal/dll) dan otomatis merespons.
- Arya **ingat** obrolan & fakta tentangmu. Ingatannya nyimpen ke `data/memory.json` (gak ikut ke GitHub).

## Ubah kepribadian Arya
Edit file `data/persona.json`:
- `name` — nama panggilan
- `personality` — sifat & gaya bicara
- `rules` — aturan jawaban (bahasa, panjang, dll)
- `voice` — suara (misal `id-ID-GadisNeural` buat cewek, `id-ID-ArdiNeural` buat cowok)

Setelah edit, restart server.

## Atur ulang ingatan Arya
Hapus aja file `data/memory.json`, terus restart server — Arya mulai "lupa" lagi.

## Kalau ada masalah
- **Halaman 404 saat buka root?** Pastikan sudah `npm run build` (atau pakai `npm run execute`).
- **Avatar gak ngomong?** Cek `GROQ_API_KEY` di `.env` sudah bener.
- **Kamera/mikrofon gak jalan?** Browser butuh `https` ATAU `localhost`. Kalau akses dari HP lewat IP PC, wajib https.
- **Avatar 3D lemot?** Butuh WebGL2 + GPU. Di HP/android bisa berat.

## Struktur penting
```
server/services/ai.js      → panggil Groq (otak)
server/services/memory.js  → mesin ingatan (history + fakta)
server/services/tts.js     → TTS Edge Neural (gratis)
server/routes/api.js       → endpoint /api/chat, /api/memory, /api/tts
data/persona.json          → kepribadian Arya
data/memory.json           → ingatan (dibuat otomatis)
public/arya-camera.js      → modul kamera MediaPipe (ekspresi)
```
