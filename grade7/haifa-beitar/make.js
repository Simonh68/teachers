(() => {
  'use strict';
  const base = new URL('./live/', document.currentScript.src);
  window.makeHaifaPair = async function () {
    const response = await fetch('https://teachers-class-live.simonhalevi.chatgpt.site/sync/pair7haifa', {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
      redirect: 'error', signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error('Could not create a pair');
    const {room,token} = await response.json();
    if (typeof room!=='string'||!/^pair7haifa-[a-f0-9]{32}$/.test(room)||
        typeof token!=='string'||!(/^[a-f0-9]{64}$/.test(token))) throw new Error('Invalid room');
    const student = new URL(base), teacher = new URL('teacher/',base);
    for (const url of [teacher, student]) url.searchParams.set('pair', room.slice('pair7haifa-'.length));
    teacher.hash = token;
    return {teacher: teacher.href, student: student.href};
  };
})();
