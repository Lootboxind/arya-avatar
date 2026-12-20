import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../../data');
const memoryFile = path.join(dataDir, 'memory.json');
const personaFile = path.join(dataDir, 'persona.json');

// Berapa banyak pesan riwayat yang disimpan & disuntik ke konteks.
// History yang paling baru tetap diingat; sisanya diringkas/dibuang.
const HISTORY_CAP = 20;

const DEFAULT_PERSONA = {
  name: 'Arya',
  voice: 'id-ID-ArdiNeural',
  personality: 'Kamu adalah Arya, sahabat virtual yang hangat dan santai.',
  rules: ['Ngobrol pakai bahasa Indonesia santai.', 'Jawab singkat 2-3 kalimat.']
};

function ensureDataDir() {
  try {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    return true;
  } catch {
    // File system read-only (contoh: Vercel serverless) — memory jalan in-memory aja.
    return false;
  }
}

function readJson(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback;
    const raw = fs.readFileSync(file, 'utf8');
    return raw.trim() ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(file, obj) {
  try {
    ensureDataDir();
    fs.writeFileSync(file, JSON.stringify(obj, null, 2), 'utf8');
  } catch {
    // Gagal tulis (read-only FS) → jangan sampai bikin request 500.
  }
}

// ---- Memory -----------------------------------------------------------------

export function getMemory() {
  return readJson(memoryFile, { history: [], facts: [] });
}

export function saveMemory(mem) {
  writeJson(memoryFile, mem);
}

// Simpan satu giliran obrolan (user -> assistant) dan batasi panjang history.
export function appendExchange(userText, assistantText) {
  const mem = getMemory();
  const history = Array.isArray(mem.history) ? mem.history : [];
  history.push({ role: 'user', content: userText });
  history.push({ role: 'assistant', content: assistantText });
  if (history.length > HISTORY_CAP) {
    history.splice(0, history.length - HISTORY_CAP);
  }
  mem.history = history;
  saveMemory(mem);
  return mem;
}

// Tambah fakta jangka panjang tentang user (didedupe sederhana).
export function addFact(fact) {
  const mem = getMemory();
  const facts = Array.isArray(mem.facts) ? mem.facts : [];
  if (!facts.includes(fact)) facts.push(fact);
  mem.facts = facts;
  saveMemory(mem);
  return mem;
}

export function removeFact(fact) {
  const mem = getMemory();
  mem.facts = (Array.isArray(mem.facts) ? mem.facts : []).filter((f) => f !== fact);
  saveMemory(mem);
  return mem;
}

export function clearMemory() {
  saveMemory({ history: [], facts: [] });
  return getMemory();
}

// ---- Persona ----------------------------------------------------------------

export function loadPersona() {
  return readJson(personaFile, DEFAULT_PERSONA);
}

// Susun system prompt = kepribadian + aturan + fakta yang diingat.
export function buildSystemPrompt(persona, memory) {
  const p = persona || loadPersona();
  const mem = memory || getMemory();

  const parts = [p.personality || ''];

  const rules = Array.isArray(p.rules) ? p.rules : [];
  if (rules.length) {
    parts.push('Aturan yang harus kamu ikuti:\n' + rules.map((r) => '- ' + r).join('\n'));
  }

  const facts = Array.isArray(mem.facts) ? mem.facts : [];
  if (facts.length) {
    parts.push(
      'Hal yang kamu ingat tentang user (pakai bila relevan, jangan disebutkan mentah-mentah):\n' +
        facts.map((f) => '- ' + f).join('\n')
    );
  }

  return parts.filter(Boolean).join('\n\n');
}
