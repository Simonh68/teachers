/* Remember only this course's last visible slide, in this browser/device.
   No names, answers, visit history or cross-device synchronization are used. */
(() => {
  'use strict';
  const requestedCourse = document.documentElement.dataset.civicsCourse || 'full';
  const course = /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(requestedCourse) ? requestedCourse : 'full';
  const key = 'teachers:bagrut-ac9ede0015a1eaef:civics-34271:' + course + ':last-slide';
  let slideCount = 0, stage = null, observer = null, lastStored = null;

  function validSlide(value) {
    if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
    const number = Number(value);
    return Number.isSafeInteger(number) && number >= 1 && number <= slideCount ? number : null;
  }

  function clear() {
    lastStored = null;
    try { window.localStorage.removeItem(key); } catch (_) { /* Storage is optional. */ }
  }

  function savedSlide() {
    try {
      const value = window.localStorage.getItem(key);
      const number = validSlide(value);
      if (value !== null && number === null) clear();
      return number;
    } catch (_) { return null; }
  }

  function setInitialHash(number) {
    const hash = '#slide-' + number;
    if (window.location.hash === hash) return;
    try {
      window.history.replaceState(window.history.state, '', hash);
    } catch (_) {
      // Even when history updates are restricted, the shared deck can read a hash.
      try { window.location.hash = hash; } catch (_) { /* Keep ordinary navigation available. */ }
    }
  }

  function prepare(count) {
    slideCount = Number.isSafeInteger(count) && count > 0 ? count : 0;
    if (!slideCount) return 1;
    const match = window.location.hash.match(/^#slide-(\d+)$/);
    // A valid direct link always wins. Invalid links/bookmarks fall back safely.
    const number = (match && validSlide(match[1])) || savedSlide() || 1;
    setInitialHash(number);
    return number;
  }

  function rememberVisibleSlide() {
    if (!stage || !slideCount) return;
    const active = stage.querySelector('.slide.active:not([hidden])');
    const match = active && active.id.match(/^slide-(\d+)$/);
    const number = match && validSlide(match[1]);
    if (!number || number === lastStored) return;
    try {
      window.localStorage.setItem(key, String(number));
      lastStored = number;
    } catch (_) { /* A blocked/full store must never interrupt a lesson. */ }
  }

  function observe(element) {
    if (observer) observer.disconnect();
    stage = element;
    if (!stage || typeof stage.querySelectorAll !== 'function') return;
    // Shared show() changes class/hidden and calls replaceState, not hashchange.
    // Observe only slide elements, avoiding mutations inside lesson content.
    if (typeof window.MutationObserver === 'function') {
      observer = new window.MutationObserver(rememberVisibleSlide);
      stage.querySelectorAll('.slide').forEach(slide => observer.observe(slide, {
        attributes: true,
        attributeFilter: ['class', 'hidden']
      }));
    }
    rememberVisibleSlide();
  }

  // Flush a last navigation before the tab is left; no polling or history is stored.
  window.addEventListener('pagehide', rememberVisibleSlide);
  window.CivicsResume = Object.freeze({ prepare, observe, clear });
})();
