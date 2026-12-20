# RENCANA: Avatar AI "Ngomong + Kamera" (base TalkingHead-3D)

> Proyek: avatar 3D realtime yang ngobrol pakai suara + kamera, dengan MEMORY khusus sebagai pembeda.
> Prinsip: pelan-pelan, per fase, asal hasilnya bagus & beda dari yang lain.

## Konsep kunci (jangan lupa)
- **LLM = otak** (semua orang bisa akses API yang sama).
- **Memory = yang bikin AI "jadi orang"** → ini pembeda utama kita.
- Semua jalan lewat **API LLM langsung** (Groq/DeepSeek) + **teks prompt/memory** yang disuntik tiap giliran.
- Hermes bukan server LLM; gak perlu "konek ke Hermes" — cukup copy gaya/memory-nya ke prompt.

## Arsitektur (sudah dibedah)
```
index.html (frontend: avatar Three.js + UI)
   │  POST /openai/v1/chat/completions  (proxy → Groq)
   │  POST /v1/audio/transcriptions     (STT → Groq Whisper)
   │  POST /api/tts                     (TTS → Edge Neural, GRATIS, ada suara Indonesia)
   ▼
server.js (Express)
   ├─ server/routes/api.js    → /api/chat, /api/speak, /api/tts, /api/status
   ├─ server/routes/openai.js → proxy OpenAI-compatible → Groq
   ├─ server/services/ai.js   → panggil Groq (default qwen3.8-27b)
   ├─ server/services/tts.js  → Edge TTS
   ├─ server/services/sse.js  → stream event ke avatar
   └─ server/config.js        → config/env
```

## Fase & status

### Fase A — Clone + set up ✅ DONE
- [x] Clone repo ke `/opt/data/TalkingHead-3D`
- [x] Bedah struktur & titik kustomisasi
- [x] User kasih API key Groq → isi `.env` (key aktif, HTTP 200)
- [x] `npm install` (Node v26, 124 paket)
- [x] Jalankan server & tes endpoint (PORT 3010 — port 3000 dipakai app lain "Circle" di sandbox)

### Fase B — Memory System + Kepribadian (jiwa) 🔥 ✅ DONE & teruji
Tujuan: bikin dia "jadi orang" — ingat obrolan & fakta tentang user, bukan stateless.
- [x] `server/services/memory.js` — load/save memory (history + fakta) ke JSON
- [x] `data/persona.json` — identitas "Arya" (sahabat virtual, bahasa Indonesia santai)
- [x] `data/memory.json` — riwayat + fakta jangka panjang (persisten antar restart)
- [x] Suntik memory ke system prompt tiap giliran (history 20 pesan + facts)
- [x] Endpoint: GET /api/memory, POST /api/memory/fact, DELETE /api/memory (reset)
- [x] TTS default jadi suara Indonesia `id-ID-ArdiNeural`
- [x] Tes end-to-end: ingat nama/fakta, bahkan setelah server restart ✅
- [ ] (nanti) auto-extract fakta penting dari obrolan → long-term memory

### Fase C — Kamera (mata) 👁️ ✅ DONE (inti)
Tujuan: fitur yang HAMPIR SEMUA repo lain TIDAK punya — Arya "lihat" ekspresi user.
- [x] `public/arya-camera.js` — modul kamera self-contained (MediaPipe Face Landmarker)
- [x] Deteksi ekspresi via ARKit blendshapes: senyum/sedih/kesal/terkejut/mengantuk/netral
- [x] Suntik konteks kamera ke prompt user ("[Konteks kamera: pengguna tersenyum]")
- [x] Tombol toggle (👁️) + preview video + chip label ekspresi (UI dibikin sendiri)
- [x] Graceful: tanpa kamera / model gagal → app tetap jalan, `getContext()` = ''
- [x] NYAMBUNG persona Arya ke frontend: `/api/memory` balikin `systemPrompt`, frontend isi `[data-ai-openai-system]` otomatis
- [ ] (bonus, nanti) avatar ikutin gerak kepala user
- [ ] (pending) tes ekspresi BENERAN butuh webcam di PC user

### Fase D — Polish kepribadian + suara 🎨
- [ ] Rancang kepribadian khas (bukan default robot)
- [ ] Default suara Indonesia (`id-ID-ArdiNeural` / `id-ID-GadisNeural`)
- [ ] Test end-to-end di PC user

## Titik kustomisasi (lokasi file)
| Apa | File |
|---|---|
| Kepribadian default | `server/services/ai.js` (system prompt) + `data/persona.json` |
| Memory | `server/services/memory.js` + `data/memory.json` |
| Chat endpoint | `server/routes/api.js` → `/api/chat` |
| Suara | `server/services/tts.js` + `siteconfig.js` |
| Kamera (depan) | `index.html` |

## Catatan teknis
- Server pakai ESM (`import`), Node >= 18.
- `/api/chat` aslinya STATELESS → diperbaiki di Fase B ( sekarang pakai memory ).
- **PENTING**: frontend di-`build` dulu (`npm run build` → `dist/`), baru server serve halaman. Jalankan pakai `npm run execute` (= build + start) atau `npm run build && npm start`; `npm run server` saja TANPA build → halaman root 404.
- Frontend avatar punya jalur chat SENDIRI (proxy `/openai/v1/chat/completions`), bukan `/api/chat`; makanya di Fase C persona+fakta disuntik ke `[data-ai-openai-system]`.
- TTS Edge Neural gratis, sudah support bahasa Indonesia.
- Di sandbox ini TIDAK ada GPU/kamera/kunci API → testing penuh dilakukan user di PC-nya (khususnya ekspresi kamera + render avatar 3D).
- LLM default: `groq-qwen-27b` (`qwen/qwen3.8-27b`).
