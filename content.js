// Content script: handles smooth scrolling on the active webpage (including Ultimate Guitar)
(() => {
  if (window.__eyeScrollInjected) return;
  window.__eyeScrollInjected = true;

  /**
   * Finds the best scrollable target on the page.
   * Most sites (including Ultimate Guitar) scroll window/documentElement,
   * but some apps use an inner scrollable container.
   */
  function findScrollContainer() {
    const docEl = document.scrollingElement || document.documentElement;
    if (docEl.scrollHeight > window.innerHeight + 20) {
      return window;
    }

    // Fallback: look for the largest visibly scrollable container
    let best = null;
    let bestArea = 0;
    const candidates = document.querySelectorAll('main, article, section, div');
    for (const el of candidates) {
      const style = window.getComputedStyle(el);
      if (style.overflowY !== 'auto' && style.overflowY !== 'scroll') continue;
      if (el.scrollHeight <= el.clientHeight + 20) continue;
      const area = el.clientWidth * el.clientHeight;
      if (area > bestArea) {
        bestArea = area;
        best = el;
      }
    }
    return best || window;
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type !== 'EYESCROLL_SCROLL') return;

    const direction = msg.direction === 'up' ? 'up' : 'down';
    const percent = Math.max(5, Math.min(90, Number(msg.amountPercent) || 30));
    const target = findScrollContainer();

    const viewportHeight =
      target === window ? window.innerHeight : target.clientHeight;
    const delta = Math.round((viewportHeight * percent) / 100) * (direction === 'up' ? -1 : 1);

    target.scrollBy({
      top: delta,
      behavior: 'smooth',
    });

    sendResponse({ ok: true, delta });
  });
})();
