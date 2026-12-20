// ============================================================================
//  Arya Camera — "mata" untuk avatar Arya
//  Deteksi wajah + ekspresi pengguna via MediaPipe Face Landmarker (blendshapes).
//  Self-contained: bikin tombol & preview sendiri, expose window.AryaCamera.
//  Graceful: kalau kamera ditolak / model gagal load, aplikasi tetap jalan.
// ============================================================================
(function (global) {
  'use strict';

  // ---- Konfigurasi ---------------------------------------------------------
  var VISION_BUNDLE =
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
  var WASM_BASE =
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
  var MODEL_URL =
    'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

  // ---- State ---------------------------------------------------------------
  var state = {
    active: false,     // user menyalakan kamera
    ready: false,      // model & stream siap
    loading: false,    // sedang inisialisasi
    error: null,
    emotion: null,     // { id, label, context }
    video: null,
    stream: null,
    landmarker: null,
    lastDetect: 0
  };

  var loadPromise = null;
  var els = {};

  // ---- UI ------------------------------------------------------------------
  function buildUI() {
    // Tombol toggle (pojok kanan bawah) + chip label ekspresi
    var btn = document.createElement('button');
    btn.id = 'arya-camera-toggle';
    btn.type = 'button';
    btn.title = 'Nyalakan/matikan kamera (Arya bisa melihatmu)';
    btn.textContent = '👁️';
    btn.addEventListener('click', toggle);

    var chip = document.createElement('div');
    chip.id = 'arya-camera-chip';
    chip.style.display = 'none';

    // Preview video (kecil, cermin, pojok kiri bawah)
    var video = document.createElement('video');
    video.id = 'arya-camera-video';
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    video.style.transform = 'scaleX(-1)';
    video.style.display = 'none';
    video.addEventListener('loadedmetadata', function () { video.play(); });

    var style = document.createElement('style');
    style.textContent = [
      '#arya-camera-toggle{position:fixed;right:16px;bottom:16px;width:52px;height:52px;border-radius:50%;border:none;cursor:pointer;font-size:24px;background:rgba(200,80,60,.9);color:#fff;box-shadow:0 2px 12px rgba(0,0,0,.35);z-index:100000;}',
      '#arya-camera-toggle:hover{transform:scale(1.08);}',
      '#arya-camera-toggle.on{background:rgba(60,170,90,.95);box-shadow:0 0 0 4px rgba(60,170,90,.3);}',
      '#arya-camera-chip{position:fixed;left:16px;bottom:16px;padding:6px 12px;border-radius:16px;font-family:system-ui,sans-serif;font-size:13px;background:rgba(20,20,25,.85);color:#fff;z-index:100000;pointer-events:none;}',
      '#arya-camera-video{position:fixed;left:16px;bottom:76px;width:150px;border-radius:12px;border:2px solid rgba(255,255,255,.3);box-shadow:0 4px 16px rgba(0,0,0,.4);z-index:100000;}'
    ].join('\n');

    document.head.appendChild(style);
    document.body.appendChild(btn);
    document.body.appendChild(chip);
    document.body.appendChild(video);

    els.btn = btn;
    els.chip = chip;
    els.video = video;
    state.video = video;
  }

  function updateBadge(emo) {
    if (!els.chip) return;
    if (emo && emo.id !== 'neutral' && emo.id !== 'none') {
      els.chip.textContent = '👁️ ' + emo.label;
      els.chip.style.display = 'block';
    } else {
      els.chip.style.display = 'none';
    }
  }

  // ---- MediaPipe -----------------------------------------------------------
  async function ensureModel() {
    if (state.landmarker) return state.landmarker;
    if (!loadPromise) {
      loadPromise = (async function () {
        var mod = await import(VISION_BUNDLE);
        var FilesetResolver = mod.FilesetResolver;
        var FaceLandmarker = mod.FaceLandmarker;
        var vision = await FilesetResolver.forVisionTasks(WASM_BASE);

        var opts = {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
          outputFaceBlendshapes: true,
          runningMode: 'VIDEO',
          numFaces: 1
        };

        // GPU bisa gagal di mesin tanpa WebGL2/WebGPU → fallback ke CPU
        try {
          return await FaceLandmarker.createFromOptions(vision, opts);
        } catch (e) {
          opts.baseOptions.delegate = 'CPU';
          return await FaceLandmarker.createFromOptions(vision, opts);
        }
      })();
    }
    try {
      state.landmarker = await loadPromise;
    } catch (e) {
      loadPromise = null;
      throw e;
    }
    return state.landmarker;
  }

  // ---- Klasifikasi ekspresi dari blendshapes ARKit -------------------------
  // Skor 0..1. Ambang bisa disetel kalau hasilnya kurang pas.
  function classify(categories) {
    function score(name) {
      for (var i = 0; i < categories.length; i++) {
        if (categories[i].categoryName === name) return categories[i].score;
      }
      return 0;
    }
    var smile = (score('mouthSmileLeft') + score('mouthSmileRight')) / 2;
    var frown = (score('mouthFrownLeft') + score('mouthFrownRight')) / 2;
    var jawOpen = score('jawOpen');
    var browDown = (score('browDownLeft') + score('browDownRight')) / 2;
    var browInnerUp = score('browInnerUp');
    var eyeClosed = (score('eyeBlinkLeft') + score('eyeBlinkRight')) / 2;
    var eyeWide = (score('eyeWideLeft') + score('eyeWideRight')) / 2;

    if (eyeClosed > 0.6) {
      return { id: 'sleepy', label: 'mengantuk', context: '[Konteks kamera: pengguna terlihat mengantuk, matanya hampir tertutup.]' };
    }
    if (smile > 0.35) {
      return { id: 'happy', label: 'tersenyum', context: '[Konteks kamera: pengguna terlihat tersenyum / senang.]' };
    }
    if (browDown > 0.45) {
      return { id: 'angry', label: 'kesal', context: '[Konteks kamera: pengguna terlihat kesal, mengernyitkan dahi.]' };
    }
    if (frown > 0.25 && browInnerUp > 0.25) {
      return { id: 'sad', label: 'sedih', context: '[Konteks kamera: pengguna terlihat sedih / cemberut.]' };
    }
    if (jawOpen > 0.5 || (jawOpen > 0.3 && eyeWide > 0.3)) {
      return { id: 'surprised', label: 'terkejut', context: '[Konteks kamera: pengguna terlihat terkejut.]' };
    }
    return { id: 'neutral', label: 'netral', context: '' };
  }

  // ---- Loop deteksi ---------------------------------------------------------
  function tick() {
    if (!state.active) return;
    if (!state.landmarker || !state.video || state.video.readyState < 2) {
      requestAnimationFrame(tick);
      return;
    }
    var now = performance.now();
    if (now - state.lastDetect >= 150) {
      state.lastDetect = now;
      try {
        var result = state.landmarker.detectForVideo(state.video, now);
        if (result.faceLandmarks && result.faceLandmarks.length > 0) {
          var cats = (result.faceBlendshapes && result.faceBlendshapes[0])
            ? result.faceBlendshapes[0].categories : [];
          state.emotion = classify(cats || []);
        } else {
          state.emotion = { id: 'none', label: 'tidak terlihat', context: '' };
        }
        updateBadge(state.emotion);
      } catch (e) {
        /* abaikan error frame tunggal */
      }
    }
    requestAnimationFrame(tick);
  }

  // ---- Start / stop ---------------------------------------------------------
  async function start() {
    if (state.active) return;
    state.loading = true;
    updateToggle();
    try {
      // 1) Kamera
      if (!state.stream) {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Browser tidak mendukung kamera.');
        }
        state.stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      // 2) Model
      await ensureModel();
      // 3) Tampilkan preview + mulai loop
      state.video.srcObject = state.stream;
      els.video.style.display = 'block';
      state.active = true;
      state.ready = true;
      state.error = null;
      tick();
    } catch (e) {
      state.error = e && e.message ? e.message : String(e);
      console.warn('[AryaCamera] gagal start:', state.error);
      stopStream();
    }
    state.loading = false;
    updateToggle();
  }

  function stopStream() {
    if (state.stream) {
      try { state.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      state.stream = null;
    }
  }

  function stop() {
    state.active = false;
    state.ready = false;
    state.emotion = null;
    stopStream();
    if (els.video) { els.video.style.display = 'none'; }
    updateBadge(null);
    updateToggle();
  }

  function updateToggle() {
    if (!els.btn) return;
    els.btn.classList.toggle('on', state.active);
    els.btn.textContent = state.active ? '👁️' : '👁️';
    if (state.loading) els.btn.textContent = '⏳';
  }

  function toggle() {
    if (state.loading) return;
    if (state.active) stop();
    else start();
  }

  // ---- API publik -----------------------------------------------------------
  global.AryaCamera = {
    // Konteks ekspresi terkini untuk disuntik ke prompt ('' kalau nonaktif/netral)
    getContext: function () {
      return state.active && state.ready && state.emotion && state.emotion.context
        ? state.emotion.context
        : '';
    },
    // Info lengkap buat debugging
    getState: function () {
      return {
        active: state.active,
        ready: state.ready,
        loading: state.loading,
        error: state.error,
        emotion: state.emotion ? Object.assign({}, state.emotion) : null
      };
    },
    isActive: function () { return state.active && state.ready; },
    toggle: toggle,
    start: start,
    stop: stop
  };

  // ---- Init (tunggu DOM) ----------------------------------------------------
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildUI);
  } else {
    buildUI();
  }

})(window);
