/* Watch only the selected class. An unselected home page is never a broadcast. */
(() => {
  if (self !== top || window.teachersFollowing) return;
  window.teachersFollowing = true;
  const fixed = document.currentScript.dataset.class;
  const fixedLesson = document.currentScript.dataset.lesson;
  const root = new URL('.', document.currentScript.src);
  const room = () => fixed || (/^#grade(7|8|9|10|11|12four|12speakers)$/.exec(location.hash)?.[1] || '');
  let timer, generation = 0;
  function refresh() {
    const thisCall = ++generation;
    clearTimeout(timer);
    const key = room();
    if (!key || document.hidden) return;
    timer = setTimeout(async () => {
      try {
        const res = await fetch('https://teachers-class-live.simonhalevi.chatgpt.site/sync/state?room='+key, {
          credentials:'omit', cache:'no-store', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(9000)
        });
        if (res.ok && (await res.json()).live && key === room() && thisCall === generation && !document.hidden) {
          const target=new URL('?class='+key,root);
          if(fixedLesson)target.searchParams.set('lesson',fixedLesson);
          location.replace(target);
          return;
        }
      } catch {} // A disconnected live service must not prevent independent study.
      if (thisCall === generation) timer = setTimeout(refresh,5500);
    },40);
  }
  for (const type of ['teachers:grade','hashchange','popstate','pageshow','online']) addEventListener(type,refresh);
  document.addEventListener('visibilitychange',refresh);
  refresh();
})();
