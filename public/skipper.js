// YT Auto Skip (observer-first) - standalone content script
(function () {
  'use strict';

  const PT_BR_NEEDLES = ['pular', 'pular anúncio', 'pular anúncios', 'ignorar'];
  const SKIP_CANDIDATES = [
    '.ytp-ad-skip-button.ytp-button',
    '.ytp-ad-skip-button-modern',
    'button.ytp-ad-skip-button',
    'button[aria-label*="Pular"]',
    'button[aria-label*="Ignorar"]'
  ];
  const OVERLAY_CLOSE = [
    '.ytp-ad-overlay-close-button',
    '.ytp-ad-overlay-close-container button'
  ];

  function safeClick(el) {
    if (!el) return false;
    try {
      el.click();
      el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      el.dispatchEvent(new MouseEvent('mouseup',   { bubbles: true }));
      return true;
    } catch {
      return false;
    }
  }

  function findSkipButton(root = document) {
    for (const sel of SKIP_CANDIDATES) {
      const btn = root.querySelector(sel);
      if (btn) return btn;
    }
    const buttons = root.querySelectorAll('button, .ytp-button, [role="button"]');
    for (const el of buttons) {
      const aria = (el.getAttribute('aria-label') || '').toLowerCase();
      const txt  = (el.textContent || '').toLowerCase();
      if (PT_BR_NEEDLES.some(n => aria.includes(n) || txt.includes(n))) return el;
    }
    return null;
  }

  function closeOverlays(root = document) {
    OVERLAY_CLOSE.forEach(sel => {
      root.querySelectorAll(sel).forEach(btn => safeClick(btn));
    });
  }

  function scan(root = document) {
    closeOverlays(root);
    const btn = findSkipButton(root);
    if (btn) safeClick(btn);
  }

  let playerObserver, adClassObserver, navAbort;
  function setupAdClassObserver(playerEl) {
    if (!playerEl) return;
    let wasAd = playerEl.classList.contains('ad-showing');
    const obs = new MutationObserver(mutations => {
      for (const m of mutations) {
        if (m.type === 'attributes' && m.attributeName === 'class') {
          const isAd = playerEl.classList.contains('ad-showing');
          if (isAd !== wasAd) {
            wasAd = isAd;
            try { playerEl.setVolume?.(isAd ? 0 : 100); } catch {}
          }
        }
      }
    });
    obs.observe(playerEl, { attributes: true, attributeFilter: ['class'] });
    return obs;
  }

  function stopObservers() {
    try { playerObserver?.disconnect(); } catch {}
    try { adClassObserver?.disconnect?.(); } catch {}
    try { navAbort?.abort(); } catch {}
  }

  function startObservers() {
    stopObservers();
    navAbort = new AbortController();

    const player = document.querySelector('#movie_player, .html5-video-player') || document.body;

    playerObserver = new MutationObserver(muts => {
      let relevant = false;
      for (const m of muts) {
        if (m.type === 'childList') {
          if (m.addedNodes.length || m.removedNodes.length) { relevant = true; break; }
        } else if (m.type === 'attributes') {
          if (m.attributeName === 'class' || m.attributeName === 'aria-label') { relevant = true; break; }
        }
      }
      if (relevant) scan(player);
    });

    playerObserver.observe(player, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'aria-label']
    });

    adClassObserver = setupAdClassObserver(document.querySelector('.html5-video-player'));
    scan(player);

    window.addEventListener('yt-navigate-finish', () => setTimeout(startObservers, 100), { signal: navAbort.signal });
    window.addEventListener('yt-page-data-updated', () => setTimeout(startObservers, 100), { signal: navAbort.signal });

    const id = setInterval(() => scan(player), 2000);
    navAbort.signal.addEventListener('abort', () => clearInterval(id));
  }

  startObservers();
  window.addEventListener('beforeunload', stopObservers);
})();