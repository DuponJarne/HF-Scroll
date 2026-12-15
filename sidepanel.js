import { FaceLandmarker, FilesetResolver } from './lib/mediapipe/vision_bundle.mjs';
import { GestureDetector } from './gestures.js';

const DEFAULT_SETTINGS = {
  gestureMode: 'eyebrows',
  scrollAmount: 30,
  threshold: 42,
  cooldown: 1200,
  showPreview: true,
};

const ICON_PLAY = '<polygon points="6 4 20 12 6 20 6 4" />';
const ICON_STOP = '<rect x="6" y="6" width="12" height="12" rx="1.5" />';

const els = {
  statusBadge: document.getElementById('statusBadge'),
  statusText: document.getElementById('statusText'),
  video: document.getElementById('webcam'),
  videoWrap: document.getElementById('videoWrap'),
  videoPlaceholder: document.getElementById('videoPlaceholder'),
  faceStatus: document.getElementById('faceStatus'),
  meterNumeric: document.getElementById('meterNumeric'),
  meterTrack: document.querySelector('.meter-track'),
  meterFill: document.getElementById('meterFill'),
  meterThreshold: document.getElementById('meterThreshold'),
  toggleBtn: document.getElementById('toggleBtn'),
  toggleIcon: document.getElementById('toggleIcon'),
  toggleLabel: document.getElementById('toggleLabel'),
  errorBox: document.getElementById('errorBox'),
  permBtn: document.getElementById('permBtn'),
  gestureButtons: Array.from(document.querySelectorAll('#gestureGroup .seg-btn')),
  scrollAmount: document.getElementById('scrollAmount'),
  scrollAmountVal: document.getElementById('scrollAmountVal'),
  threshold: document.getElementById('threshold'),
  thresholdVal: document.getElementById('thresholdVal'),
  cooldown: document.getElementById('cooldown'),
  cooldownVal: document.getElementById('cooldownVal'),
  showPreview: document.getElementById('showPreview'),
};

const detector = new GestureDetector();
let settings = { ...DEFAULT_SETTINGS };
let faceLandmarker = null;
let stream = null;
let running = false;
let rafId = null;
let lastVideoTime = -1;

function setStatus(state, text) {
  els.statusBadge.className = `status-pill status-${state}`;
  els.statusText.textContent = text;
}

function showError(msg, showPermissionBtn = false) {
  if (!msg) {
    els.errorBox.hidden = true;
    els.errorBox.textContent = '';
    els.permBtn.hidden = true;
    return;
  }
  els.errorBox.hidden = false;
  els.errorBox.textContent = msg;
  els.permBtn.hidden = !showPermissionBtn;
}

function openPermissionTab() {
  chrome.tabs.create({ url: chrome.runtime.getURL('permission.html') });
}

function applySettingsToUI() {
  for (const btn of els.gestureButtons) {
    btn.setAttribute('aria-checked', String(btn.dataset.mode === settings.gestureMode));
  }
  els.scrollAmount.value = settings.scrollAmount;
  els.scrollAmountVal.textContent = `${settings.scrollAmount}%`;
  els.threshold.value = settings.threshold;
  els.thresholdVal.textContent = `${settings.threshold}%`;
  els.meterThreshold.style.left = `${settings.threshold}%`;
  els.cooldown.value = settings.cooldown;
  els.cooldownVal.textContent = `${(settings.cooldown / 1000).toFixed(1)}s`;
  els.showPreview.checked = settings.showPreview;
  els.videoWrap.classList.toggle('hidden-preview', !settings.showPreview);

  detector.configure({
    mode: settings.gestureMode,
    threshold: settings.threshold / 100,
    cooldownMs: settings.cooldown,
  });
}

function saveSettings() {
  chrome.storage.local.set({ eyeScrollSettings: settings });
}

async function loadSettings() {
  const data = await chrome.storage.local.get('eyeScrollSettings');
  if (data?.eyeScrollSettings) {
    settings = { ...DEFAULT_SETTINGS, ...data.eyeScrollSettings };
  }
  applySettingsToUI();
}

async function initFaceLandmarker() {
  if (faceLandmarker) return faceLandmarker;

  const wasmUrl = chrome.runtime.getURL('lib/mediapipe/wasm');
  const modelUrl = chrome.runtime.getURL('models/face_landmarker.task');

  const filesetResolver = await FilesetResolver.forVisionTasks(wasmUrl);
  const createWithDelegate = (delegate) =>
    FaceLandmarker.createFromOptions(filesetResolver, {
      baseOptions: {
        modelAssetPath: modelUrl,
        delegate,
      },
      outputFaceBlendshapes: true,
      runningMode: 'VIDEO',
      numFaces: 1,
    });

  try {
    faceLandmarker = await createWithDelegate('GPU');
  } catch (gpuErr) {
    console.warn('EyeScroll GPU delegate failed, falling back to CPU:', gpuErr);
    faceLandmarker = await createWithDelegate('CPU');
  }

  return faceLandmarker;
}

async function scrollActiveTab(direction = 'down') {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  const payload = {
    type: 'EYESCROLL_SCROLL',
    direction,
    amountPercent: settings.scrollAmount,
  };

  try {
    await chrome.tabs.sendMessage(tab.id, payload);
  } catch {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js'],
      });
      await chrome.tabs.sendMessage(tab.id, payload);
    } catch (err) {
      showError('Kan niet scrollen op deze pagina (bv. een chrome:// tab). Open eerst een gewone website.');
      console.warn('EyeScroll scroll failed:', err);
    }
  }
}

function loop() {
  if (!running) return;

  if (els.video.readyState >= 2 && els.video.currentTime !== lastVideoTime) {
    lastVideoTime = els.video.currentTime;
    const nowMs = performance.now();
    const result = faceLandmarker.detectForVideo(els.video, nowMs);
    const state = detector.update(result, nowMs);

    const pct = Math.round(state.level * 100);
    els.meterFill.style.width = `${pct}%`;
    els.meterFill.classList.toggle('above', pct >= settings.threshold);
    els.meterNumeric.textContent = `${pct}%`;
    els.meterTrack.setAttribute('aria-valuenow', String(pct));

    if (state.faceFound) {
      els.faceStatus.textContent = 'Gezicht gevonden';
      els.faceStatus.classList.add('ok');
    } else {
      els.faceStatus.textContent = 'Geen gezicht';
      els.faceStatus.classList.remove('ok');
    }

    if (state.triggered) {
      scrollActiveTab(state.triggered);
    }
  }

  rafId = requestAnimationFrame(loop);
}

async function startTracking() {
  showError('');
  els.toggleBtn.disabled = true;
  setStatus('loading', 'Laden...');

  try {
    if (navigator.permissions?.query) {
      try {
        const perm = await navigator.permissions.query({ name: 'camera' });
        if (perm.state !== 'granted') {
          setStatus('idle', 'Toestemming');
          showError(
            'Geef éénmalig cameratoestemming in het geopende tabblad. Daarna start de camera automatisch.',
            true
          );
          openPermissionTab();
          return;
        }
      } catch {
        // Ignore if permissions API is unavailable
      }
    }

    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 480, height: 320, facingMode: 'user' },
      audio: false,
    });
    els.video.srcObject = stream;
    await els.video.play();
    els.videoPlaceholder.style.display = 'none';
    els.videoWrap.classList.add('is-live');

    await initFaceLandmarker();

    detector.reset();
    running = true;
    lastVideoTime = -1;
    els.toggleLabel.textContent = 'Stop camera';
    els.toggleIcon.innerHTML = ICON_STOP;
    els.toggleBtn.classList.add('is-running');
    setStatus('active', 'Actief');
    rafId = requestAnimationFrame(loop);
  } catch (err) {
    if (err?.name === 'NotAllowedError') {
      console.warn('EyeScroll camera permission needed:', err.message);
      stopTracking();
      showError(
        'Chrome staat geen webcam-prompt toe in de zijbalk. Klik op de knop hieronder om éénmalig toestemming te geven.',
        true
      );
    } else if (err?.name === 'NotFoundError') {
      console.warn('EyeScroll no webcam found:', err.message);
      stopTracking();
      showError('Geen webcam gevonden op dit apparaat.');
    } else {
      console.error('EyeScroll start error:', err);
      stopTracking();
      showError(`Kon camera/model niet starten: ${err?.message || err}`);
    }
  } finally {
    els.toggleBtn.disabled = false;
  }
}

function stopTracking() {
  running = false;
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  if (stream) {
    for (const track of stream.getTracks()) track.stop();
    stream = null;
  }
  els.video.srcObject = null;
  els.videoPlaceholder.style.display = 'flex';
  els.videoWrap.classList.remove('is-live');
  els.meterFill.style.width = '0%';
  els.meterFill.classList.remove('above');
  els.meterNumeric.textContent = '0%';
  els.meterTrack.setAttribute('aria-valuenow', '0');
  els.faceStatus.textContent = 'Geen gezicht';
  els.faceStatus.classList.remove('ok');
  els.toggleLabel.textContent = 'Start camera';
  els.toggleIcon.innerHTML = ICON_PLAY;
  els.toggleBtn.classList.remove('is-running');
  setStatus('idle', 'Uit');
}

// Event listeners
els.toggleBtn.addEventListener('click', () => {
  if (running) stopTracking();
  else startTracking();
});

els.permBtn.addEventListener('click', openPermissionTab);

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === 'EYESCROLL_CAMERA_GRANTED' && !running) {
    startTracking();
  }
});

for (const btn of els.gestureButtons) {
  btn.addEventListener('click', () => {
    settings.gestureMode = btn.dataset.mode;
    applySettingsToUI();
    saveSettings();
  });
}

els.scrollAmount.addEventListener('input', (e) => {
  settings.scrollAmount = Number(e.target.value);
  applySettingsToUI();
  saveSettings();
});

els.threshold.addEventListener('input', (e) => {
  settings.threshold = Number(e.target.value);
  applySettingsToUI();
  saveSettings();
});

els.cooldown.addEventListener('input', (e) => {
  settings.cooldown = Number(e.target.value);
  applySettingsToUI();
  saveSettings();
});

els.showPreview.addEventListener('change', (e) => {
  settings.showPreview = e.target.checked;
  applySettingsToUI();
  saveSettings();
});

window.addEventListener('unload', stopTracking);

loadSettings();
