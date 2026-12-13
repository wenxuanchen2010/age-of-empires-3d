/**
 * Cross-Platform True Fullscreen Controller (F11-equivalent + iPadOS Safari fallback)
 * + Anti-Virtual-Keyboard-Spoofing Shield for Tablet Fullscreen:
 *   - Shields off-screen Menu/Lobby <input>/<select> elements with `inert` + `disabled`
 *     while in-game so mobile/tablet browsers never detect stray inputs inside fullscreen.
 *   - Clears active element focus & text selections before entering fullscreen.
 *   - Smoothly exits native fullscreen into CSS immersive mode whenever a text input
 *     is tapped/focused on touch devices, preventing browser "virtual keyboard spoofing" prompts.
 */
window.AOE_FULLSCREEN = (function () {
  const listeners = new Set();
  let immersiveFallback = false;
  let gameplayShieldActive = false;
  let resumeNativeOnBattle = false;
  let toastTimer = null;

  const SHIELD_CONTAINER_IDS = [
    'menu-screen',
    'lobby-screen',
    'join-code-modal',
    'rules-modal',
    'release-notes-modal',
  ];

  const ICON_ENTER = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>`;
  const ICON_EXIT = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"></polyline><polyline points="20 10 14 10 14 4"></polyline><line x1="14" y1="10" x2="21" y2="3"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>`;

  function getNativeFsElement() {
    return (
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement ||
      null
    );
  }

  function isNativeSupported() {
    const el = document.documentElement;
    return Boolean(
      document.fullscreenEnabled ||
        document.webkitFullscreenEnabled ||
        (el && (el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen))
    );
  }

  function isFullscreen() {
    return Boolean(getNativeFsElement()) || immersiveFallback;
  }

  function isCoarseOrTouch() {
    return Boolean(
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
        navigator.maxTouchPoints > 0
    );
  }

  function isEditableElement(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    if (tag === 'TEXTAREA') return true;
    if (tag === 'INPUT') {
      const t = (el.type || 'text').toLowerCase();
      return !['button', 'submit', 'reset', 'checkbox', 'radio', 'range'].includes(t);
    }
    return Boolean(el.isContentEditable);
  }

  function clearFocusAndSelection() {
    try {
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
    } catch (_) {}
    try {
      const sel = window.getSelection && window.getSelection();
      if (sel && sel.rangeCount > 0) sel.removeAllRanges();
    } catch (_) {}
  }

  /**
   * Shield ALL off-screen containers & inputs outside #game-screen during active gameplay
   * so tablet browsers never detect hidden inputs or focus shifts as "virtual keyboard spoofing".
   */
  function setGameplayShield(active) {
    gameplayShieldActive = Boolean(active);
    const gameScreen = document.getElementById('game-screen');
    if (gameplayShieldActive) {
      clearFocusAndSelection();
      const keepInteractive = new Set([
        'game-screen',
        'exit-modal',
        'gameover-modal',
        'game-over-modal',
        'match-stats-modal',
        'net-diag-modal',
        'fs-toast',
        'audit-overlay',
      ]);
      Array.from(document.body.children).forEach((el) => {
        if (!el || el === gameScreen || keepInteractive.has(el.id)) return;
        if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
        el.dataset.aoeContainerShielded = '1';
        el.setAttribute('inert', '');
      });
      document.querySelectorAll('input, textarea, select').forEach((field) => {
        if (gameScreen && gameScreen.contains(field)) return;
        if (!field.dataset.aoeShielded) {
          field.dataset.aoeShielded = '1';
          field.dataset.aoePrevDisabled = field.disabled ? '1' : '0';
          field.dataset.aoePrevTabindex = field.hasAttribute('tabindex')
            ? field.getAttribute('tabindex')
            : '';
        }
        field.disabled = true;
        field.setAttribute('tabindex', '-1');
      });
    } else {
      document.querySelectorAll('[data-aoe-container-shielded="1"]').forEach((el) => {
        el.removeAttribute('inert');
        el.removeAttribute('aria-hidden');
        delete el.dataset.aoeContainerShielded;
      });
      document.querySelectorAll('[data-aoe-shielded="1"]').forEach((field) => {
        field.disabled = field.dataset.aoePrevDisabled === '1';
        if (field.dataset.aoePrevTabindex) {
          field.setAttribute('tabindex', field.dataset.aoePrevTabindex);
        } else {
          field.removeAttribute('tabindex');
        }
        delete field.dataset.aoeShielded;
        delete field.dataset.aoePrevDisabled;
        delete field.dataset.aoePrevTabindex;
      });
      resumeNativeOnBattle = false;
    }
  }

  function showToast(msg) {
    let el = document.getElementById('fs-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'fs-toast';
      el.className = 'fs-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('visible');
    }, 3600);
  }

  function notify() {
    const active = isFullscreen();
    document.body.classList.toggle('is-fullscreen', active);
    document.body.classList.toggle('immersive-fs', immersiveFallback && !getNativeFsElement());
    syncButtons();
    listeners.forEach((fn) => {
      try {
        fn(active);
      } catch (_) {}
    });
  }

  function syncButtons() {
    const active = isFullscreen();
    const I18N = window.AOE_I18N;
    const label = I18N
      ? I18N.t(active ? 'exit_fullscreen' : 'fullscreen')
      : active
      ? 'Exit Fullscreen'
      : 'Fullscreen';
    document.querySelectorAll('.btn-fullscreen').forEach((btn) => {
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
      btn.setAttribute('title', label);
      const iconHost = btn.querySelector('.fs-icon');
      const textHost = btn.querySelector('.fs-label');
      if (iconHost) iconHost.innerHTML = active ? ICON_EXIT : ICON_ENTER;
      if (textHost) textHost.textContent = label;
    });
  }

  function withTimeout(promise, ms) {
    let timer;
    return Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('fullscreen-timeout')), ms);
      }),
    ]).finally(() => clearTimeout(timer));
  }

  async function enter() {
    // Always clear focus & selections BEFORE entering native fullscreen
    clearFocusAndSelection();

    // Target #game-screen directly during active battles when possible, else documentElement.
    // On tablet browsers, isolating the fullscreen root to the input-free game screen eliminates
    // false-positive "virtual keyboard spoofing" prompts!
    const gameScreen = document.getElementById('game-screen');
    const inActiveGame = Boolean(gameScreen && !gameScreen.classList.contains('hidden'));
    const targetEl = inActiveGame ? gameScreen : document.documentElement;
    const req =
      targetEl.requestFullscreen ||
      targetEl.webkitRequestFullscreen ||
      targetEl.msRequestFullscreen ||
      document.documentElement.requestFullscreen ||
      document.documentElement.webkitRequestFullscreen ||
      document.documentElement.msRequestFullscreen;

    if (req && isNativeSupported()) {
      try {
        const host =
          targetEl.requestFullscreen || targetEl.webkitRequestFullscreen || targetEl.msRequestFullscreen
            ? targetEl
            : document.documentElement;
        const p = req.call(host, { navigationUI: 'hide' });
        if (p && typeof p.then === 'function') {
          await withTimeout(p, 500);
        } else {
          await new Promise((r) => setTimeout(r, 80));
        }
        if (getNativeFsElement()) {
          immersiveFallback = false;
          notify();
          return { ok: true, mode: 'native' };
        }
      } catch (_) {
        // Fallback smoothly (e.g., iPadOS Safari, embedded webview, or iframe restriction)
      }
    }
    immersiveFallback = true;
    notify();
    const I18N = window.AOE_I18N;
    showToast(
      I18N
        ? I18N.t('fs_ios_hint')
        : 'Immersive view enabled · On iPad Safari, use Share → Add to Home Screen for full screen'
    );
    return { ok: true, mode: 'immersive' };
  }

  async function exit() {
    const nativeEl = getNativeFsElement();
    if (nativeEl) {
      const ex = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      if (ex) {
        try {
          const p = ex.call(document);
          if (p && typeof p.then === 'function') await withTimeout(p, 400);
        } catch (_) {}
      }
    }
    immersiveFallback = false;
    notify();
    return { ok: true };
  }

  async function toggle() {
    if (isFullscreen()) return exit();
    return enter();
  }

  /**
   * Anti-Keyboard-Spoofing Guard:
   * On tablet/touch browsers, focusing a text <input> inside native Fullscreen triggers
   * the browser's "virtual keyboard spoofing / exit fullscreen" warning.
   * Gracefully step out of native fullscreen into CSS immersive mode before the IME opens.
   */
  function handleEditableAttempt(e) {
    if (!isEditableElement(e.target)) return;
    if (!getNativeFsElement()) return;
    if (e.pointerType && e.pointerType === 'mouse' && !isCoarseOrTouch()) return;
    resumeNativeOnBattle = true;
    immersiveFallback = true;
    const ex = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
    if (ex) {
      try {
        const p = ex.call(document);
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (_) {}
    }
    notify();
  }

  document.addEventListener('pointerdown', handleEditableAttempt, true);
  document.addEventListener('focusin', handleEditableAttempt, true);

  // Prevent accidental text selection / OS copy-paste / IME bar during active battle
  document.addEventListener(
    'selectstart',
    (e) => {
      if (gameplayShieldActive && !isEditableElement(e.target)) {
        e.preventDefault();
      }
    },
    true
  );

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function bindAll() {
    document.querySelectorAll('.btn-fullscreen').forEach((btn) => {
      if (btn.dataset.fsBound) return;
      btn.dataset.fsBound = '1';
      btn.setAttribute('tabindex', '-1');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.currentTarget.blur();
        if (window.AOE_AUDIO) window.AOE_AUDIO.play('click');
        toggle();
      });
    });
    syncButtons();
  }

  ['fullscreenchange', 'webkitfullscreenchange', 'MSFullscreenChange'].forEach((ev) => {
    document.addEventListener(ev, () => {
      if (!getNativeFsElement() && !resumeNativeOnBattle) {
        immersiveFallback = false;
      }
      notify();
    });
  });

  // Intercept F11 on desktop so the in-app fullscreen state & canvas stay 100% synchronized
  document.addEventListener('keydown', (e) => {
    if (e.key === 'F11') {
      e.preventDefault();
      toggle();
    } else if (e.key === 'Escape' && immersiveFallback && !getNativeFsElement()) {
      resumeNativeOnBattle = false;
      exit();
    }
  });

  if (window.AOE_I18N) {
    window.AOE_I18N.subscribe(syncButtons);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindAll);
  } else {
    setTimeout(bindAll, 0);
  }

  return {
    isFullscreen,
    isNativeSupported,
    isGameplayShielded: () => gameplayShieldActive,
    setGameplayShield,
    enter,
    exit,
    toggle,
    subscribe,
    syncButtons,
    bindAll,
  };
})();
