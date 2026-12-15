const statusEl = document.getElementById('status');
const retryBtn = document.getElementById('retryBtn');

async function requestCamera() {
  statusEl.className = 'status';
  statusEl.textContent = 'Klik linksboven in Chrome op "Toestaan" voor de camera...';

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    // Permission granted — stop the temporary preview immediately
    for (const track of stream.getTracks()) track.stop();

    statusEl.className = 'status ok';
    statusEl.textContent = 'Toestemming gegeven! Dit tabblad sluit zo automatisch...';

    chrome.runtime.sendMessage({ type: 'EYESCROLL_CAMERA_GRANTED' }).catch(() => {});

    setTimeout(() => {
      window.close();
    }, 600);
  } catch (err) {
    statusEl.className = 'status err';
    if (err?.name === 'NotAllowedError') {
      statusEl.textContent =
        'Camera is geblokkeerd. Klik op het camera- of instellingen-icoontje links in de adresbalk, zet Camera op "Toestaan" en klik op de knop hieronder.';
    } else if (err?.name === 'NotFoundError') {
      statusEl.textContent = 'Geen webcam gevonden op dit apparaat.';
    } else {
      statusEl.textContent = `Fout: ${err?.message || err}`;
    }
  }
}

retryBtn.addEventListener('click', requestCamera);
requestCamera();
