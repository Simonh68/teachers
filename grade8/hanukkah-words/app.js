(() => {
  'use strict';
  const data=window.HANUKKAH_LESSON;
  const slides=data.slides;
  const $=id=>document.getElementById(id);
  const KEY='grade8-hanukkah-words-20261130';
  const practice=s=>['review','word-order','speaking'].includes(s.kind);
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const spoken=(s,group)=>String(s).split(/(\s+)/).map(w=>/^\s+$/.test(w)?w:`<span class="spoken-word" data-group="${group}">${esc(w)}</span>`).join('');
  const stored=(()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch{return {}}})();
  const hashIndex=()=>{const m=location.hash.match(/^#slide-(\d+)$/);return m?Math.min(slides.length-1,Math.max(0,Number(m[1])-1)):null};
  let index=hashIndex()??Math.min(slides.length-1,Math.max(0,Number(stored.index)||0));
  let showHe=Boolean(stored.showHe),rate=[.5,.6,.7,.85,1,1.25].includes(Number(stored.rate))?Number(stored.rate):.7;
  let autoAudio=stored.autoAudio!==false,revealed=false,unlocked=false,timer=null,audio=null,speech=null,epoch=0,playing=false,audioManifest=null,countdown=null,manifestReady=Promise.resolve(null);
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({index,showHe,rate,autoAudio}))}catch{}};
  const status=text=>{$('audioStatus').textContent=text};
  const clearHighlight=()=>document.querySelectorAll('.reading').forEach(e=>e.classList.remove('reading'));
  function stopAudio(message){
    epoch++;clearTimeout(timer);clearInterval(countdown);timer=null;countdown=null;
    if(audio){audio.pause();audio.removeAttribute('src');audio.load();audio=null}
    if('speechSynthesis' in window)window.speechSynthesis.cancel();
    speech=null;playing=false;$('audioBtn').textContent='השמע';clearHighlight();
    if(message)status(message);
  }
  function narrateText(answer=false){
    const s=slides[index];
    if(answer)return s.exampleEn;
    const first=s.termEn.replace(/[.!?]+$/,'');
    return `${first}. ${practice(s)?s.promptEn:s.exampleEn}`.replace(/_{2,}/g,'blank').replace(/\s*\/\s*/g,', ');
  }
  function targets(answer=false){
    const groups=answer?['answer']:practice(slides[index])?['term','prompt']:['term','example'];
    return [...document.querySelectorAll('.spoken-word')].filter(e=>groups.includes(e.dataset.group));
  }
  const norm=t=>String(t).toLowerCase().replace(/[^a-z0-9]/g,'');
  function alignWords(words,elements){
    let j=0;
    return words.map(w=>{
      const value=norm(w.word??w.text),start=Number(w.start??w.start_ts),end=Number(w.end??w.end_ts);
      let found=-1;
      for(let k=j;k<Math.min(elements.length,j+4);k++){if(norm(elements[k].textContent)===value){found=k;break}}
      if(found<0&&value==='blank')found=elements.findIndex((e,k)=>k>=j&&e.textContent.includes('___'));
      if(found>=0)j=found+1;
      return {start,end,el:found>=0?elements[found]:null};
    });
  }
  function finish(token){if(token!==epoch)return;playing=false;$('audioBtn').textContent='השמע שוב';clearHighlight();status('אפשר לחזור בקול ולהתקדם');}
  function browserVoice(answer,token){
    if(token!==epoch)return;
    if(!('speechSynthesis' in window)){playing=false;status('אין קול זמין במכשיר הזה');return}
    const text=narrateText(answer),utterance=new SpeechSynthesisUtterance(text);speech=utterance;
    utterance.lang='en-US';utterance.rate=rate;utterance.pitch=1;
    const voices=window.speechSynthesis.getVoices();
    utterance.voice=voices.find(v=>v.lang==='en-US'&&/Google|Natural|Samantha|Aria|Jenny/i.test(v.name))||voices.find(v=>v.lang.startsWith('en-US'))||voices.find(v=>v.lang.startsWith('en'))||null;
    const els=targets(answer);let cursor=0;
    utterance.onstart=()=>{if(token!==epoch)return;playing=true;$('audioBtn').textContent='עצירה';status('הקראה באנגלית · קול המכשיר')};
    utterance.onboundary=e=>{if(token!==epoch||e.name!=='word')return;const word=norm(text.slice(e.charIndex).match(/^\S+/)?.[0]);clearHighlight();for(let k=cursor;k<Math.min(cursor+5,els.length);k++){if(norm(els[k].textContent)===word){els[k].classList.add('reading');cursor=k+1;break}}};
    utterance.onend=()=>finish(token);
    utterance.onerror=e=>{if(token!==epoch||e.error==='canceled'||e.error==='interrupted')return;playing=false;$('audioBtn').textContent='השמע';status('לחצו על השמע להפעלת הקול')};
    window.speechSynthesis.speak(utterance);
  }
  async function speak(answer=revealed&&practice(slides[index])){
    unlocked=true;stopAudio();const token=epoch;
    if(!audioManifest){status('טוען הקראה מוקלטת…');await Promise.race([manifestReady,new Promise(resolve=>setTimeout(resolve,6000))]);if(token!==epoch)return}
    const key=String(index+1).padStart(2,'0')+(answer?'-answer':'');
    const meta=audioManifest?.clips?.[key];
    if(!meta){browserVoice(answer,token);return}
    const clip=new Audio('audio/'+meta.file);audio=clip;clip.playbackRate=rate;clip.preservesPitch=true;
    const times=alignWords(meta.words||[],targets(answer));
    clip.ontimeupdate=()=>{if(token!==epoch)return;clearHighlight();const word=times.find(w=>w.el&&clip.currentTime>=w.start&&clip.currentTime<=w.end);if(word)word.el.classList.add('reading')};
    clip.onended=()=>finish(token);
    let fellBack=false;const fallback=()=>{if(token===epoch&&!fellBack){fellBack=true;audio=null;browserVoice(answer,token)}};
    clip.onerror=fallback;
    try{await clip.play();if(token!==epoch){clip.pause();return}playing=true;$('audioBtn').textContent='עצירה';status('הקראה מוקלטת באנגלית · '+rate.toFixed(2).replace(/0$/,''));}
    catch(e){if(token!==epoch)return;audio=null;if(e.name==='NotAllowedError'){playing=false;status('לחצו על השמע להפעלת ההקראה')}else fallback()}
  }
  function scheduleAudio(answer=false){
    clearTimeout(timer);clearInterval(countdown);timer=null;countdown=null;
    if(!autoAudio){status('הקראה אוטומטית כבויה');return}
    if(!unlocked){status('התחילו בחץ למטה או לחצו השמע');return}
    let seconds=4;status('הקראה בעוד 4 שניות');
    countdown=setInterval(()=>{seconds--;if(seconds>0)status('הקראה בעוד '+seconds+' שניות')},1000);
    timer=setTimeout(()=>{clearInterval(countdown);countdown=null;speak(answer)},4000);
  }
  function sceneFor(s){if(s.id>=18&&s.id<=26||s.id===38)return 'food';if(s.id>=4&&s.id<=12)return 'objects';if(s.id>=27&&s.id<=35||s.id===37||s.id===39)return 'quiet';return 'hero'}
  function render(){
    stopAudio();revealed=false;const s=slides[index],isPractice=practice(s);
    document.body.classList.toggle('show-he',showHe);
    $('slide').className='slide active '+s.kind;
    $('slide').setAttribute('aria-label',`שקף ${index+1} מתוך ${slides.length}`);
    let html=`<div class="scene ${sceneFor(s)}" aria-hidden="true"></div><div class="lesson-section">${esc(s.section)}</div><div class="copy"><h1 class="term ${s.termEn.length>24?'long':''}" lang="en">${spoken(s.termEn,'term')}</h1><div class="term-he he-text" lang="he">${esc(s.termHe)}</div>`;
    if(s.alternateEn)html+=`<p class="alias" lang="en">${esc(s.alternateEn)}</p>`;
    if(isPractice){
      html+=`<p class="prompt" lang="en">${spoken(s.promptEn,'prompt')}</p><p class="prompt-he he-text" lang="he">${esc(s.promptHe)}</p>`;
      if(s.options)html+=`<div class="choices" aria-label="אפשרויות תשובה">${s.options.map(v=>`<button class="choice" type="button" data-choice="${esc(v)}" lang="en">${esc(v)}</button>`).join('')}</div>`;
      if(s.choices)html+=`<div class="choice-hints" lang="en">${s.choices.map(v=>`<span>${esc(v)}</span>`).join('')}</div>`;
      html+=`<div class="feedback" id="feedback" role="status">חשבו על תשובה, ואז לחצו חץ למטה.</div><div class="answer" id="answer" aria-hidden="true"><div class="answer-label" lang="en">${s.kind==='speaking'?'One example':'Answer'}</div><p class="sentence" lang="en">${spoken(s.exampleEn,'answer')}</p><p class="sentence-he he-text" lang="he">${esc(s.exampleHe)}</p></div>`;
    }else{
      html+=`<p class="sentence" lang="en">${spoken(s.exampleEn,'example')}</p><p class="sentence-he he-text" lang="he">${esc(s.exampleHe)}</p>`;
      if(s.noteEn&&!s.teacherOnlyNote)html+=`<p class="note" lang="en">${esc(s.noteEn)}</p>`;
      if(s.kind==='intro')html+=`<p class="intro-help">חפצים, מאכלים, פעולות וימי חופשה.<br><strong>לחצו חץ למטה כדי להתחיל.</strong><br>כפתור ״עברית״ מציג תרגום. מחכים 4 שניות ומאזינים.</p><button class="remote-launch" id="launchRemote" type="button">שלט טלפון · QR</button>`;
      if(s.kind==='worksheet')html+=`<p class="prompt" lang="en">${esc(s.promptEn)}</p><div class="sheet-actions"><a href="worksheet.pdf" target="_blank" rel="noopener">דף העבודה · 2 עמודים</a><a class="secondary" href="teacher-key.pdf" target="_blank" rel="noopener">מפתח למורה</a></div>`;
    }
    $('slide').innerHTML=html+'</div>';
    $('counter').textContent=`${index+1} / ${slides.length}`;
    $('next').textContent=isPractice?'חשיפת תשובה':index===0?'מתחילים':index===slides.length-1?'סיום השיעור':'השקף הבא';
    $('next').disabled=index===slides.length-1;
    $('prev').disabled=index===0;
    $('translate').setAttribute('aria-pressed',String(showHe));
    $('translate').textContent=showHe?'הסתרת עברית':'עברית';
    $('progressFill').style.width=((index+1)/slides.length*100)+'%';
    document.querySelector('.progress').setAttribute('aria-valuenow',String(index+1));
    $('jump').value=String(index);
    document.querySelectorAll('[data-choice]').forEach(b=>b.addEventListener('click',()=>{unlocked=true;if(b.dataset.choice===s.answer){b.classList.add('correct');reveal(true)}else{b.classList.add('try-again');$('feedback').textContent='נסו שוב. איזה פועל או חפץ מתאים למשפט?'}}));
    $('launchRemote')?.addEventListener('click',loadRemote);
    history.replaceState(null,'','#slide-'+(index+1));save();scheduleAudio();
  }
  function reveal(chosen=false){
    if(revealed||!practice(slides[index]))return;
    stopAudio();revealed=true;$('answer').classList.add('visible');$('answer').setAttribute('aria-hidden','false');
    $('feedback').textContent=chosen?'נכון! אמרו את המשפט בקול.':slides[index].kind==='speaking'?'זו דוגמה. גם רעיונות מתאימים אחרים אפשריים.':'קראו את המשפט המלא בקול.';
    $('next').textContent='השקף הבא';document.querySelectorAll('[data-choice]').forEach(b=>{b.disabled=true;if(b.dataset.choice===slides[index].answer)b.classList.add('correct')});scheduleAudio(true);
  }
  function go(n){unlocked=true;index=Math.max(0,Math.min(slides.length-1,n));render();window.scrollTo({top:0,behavior:'instant'})}
  function next(){unlocked=true;if(practice(slides[index])&&!revealed)reveal();else if(index<slides.length-1)go(index+1)}
  function previous(){go(index-1)}
  function loadRemote(){
    if(window.teachersPhoneRemote){document.querySelector('#teachers-qr-remote-host')?.shadowRoot?.querySelector('#launch')?.click();return}
    const script=document.createElement('script');script.src='../../shared/phone-remote/remote.js?v=20261102-qrfix3';
    script.onload=()=>{if(!new URLSearchParams(location.search).has('teacherRemote'))document.querySelector('#teachers-qr-remote-host')?.shadowRoot?.querySelector('#launch')?.click()};
    script.onerror=()=>{$('launchRemote')&&($('launchRemote').textContent='השלט אינו זמין כרגע');};document.body.appendChild(script);
  }
  $('next').addEventListener('click',next);$('prev').addEventListener('click',previous);
  $('translate').addEventListener('click',()=>{showHe=!showHe;document.body.classList.toggle('show-he',showHe);$('translate').setAttribute('aria-pressed',String(showHe));$('translate').textContent=showHe?'הסתרת עברית':'עברית';save()});
  $('audioBtn').addEventListener('click',()=>playing?stopAudio('ההקראה נעצרה'):speak());
  $('settingsBtn').addEventListener('click',()=>{stopAudio('ההקראה מושהית');$('settings').showModal()});
  $('closeSettings').addEventListener('click',()=>$('settings').close());
  $('settings').addEventListener('close',()=>scheduleAudio(revealed&&practice(slides[index])));
  $('rate').value=String(rate);$('autoAudio').checked=autoAudio;
  $('rate').addEventListener('change',()=>{rate=Number($('rate').value);stopAudio('מהירות ההקראה עודכנה');save()});
  $('autoAudio').addEventListener('change',()=>{autoAudio=$('autoAudio').checked;stopAudio(autoAudio?'הקראה אוטומטית פעילה':'הקראה אוטומטית כבויה');save()});
  $('jump').innerHTML=slides.map((s,i)=>`<option value="${i}">${i+1}. ${esc(s.titleEn)}</option>`).join('');
  $('jump').addEventListener('change',()=>{const n=Number($('jump').value);$('settings').close();go(n)});
  $('restart').addEventListener('click',()=>{$('settings').close();go(0)});
  $('copyLink').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(location.href);$('settingsStatus').textContent='הקישור לשקף הועתק.'}catch{$('settingsStatus').textContent='אפשר להעתיק את הקישור משורת הכתובת.'}});
  $('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();$('settings').close()}catch{$('settingsStatus').textContent='במכשיר הזה אפשר להגדיל דרך תפריט הדפדפן.'}});
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||$('settings').open||e.target.matches('input,select,textarea,[contenteditable=true]'))return;
    if(['ArrowDown','ArrowRight','PageDown'].includes(e.key)||([' ','Enter'].includes(e.key)&&!e.target.closest('button,a'))){e.preventDefault();next()}
    else if(['ArrowUp','ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();previous()}
    else if(e.key.toLowerCase()==='h'){$('translate').click()}
    else if(e.key.toLowerCase()==='r'){$('audioBtn').click()}
  });
  let touch=null;
  $('stage').addEventListener('touchstart',e=>{if(e.touches.length===1&&!e.target.closest('a,button,select,input'))touch={x:e.touches[0].clientX,y:e.touches[0].clientY,scroll:window.scrollY};else touch=null},{passive:true});
  $('stage').addEventListener('touchend',e=>{if(!touch||!e.changedTouches.length)return;const p=e.changedTouches[0],dx=p.clientX-touch.x,dy=p.clientY-touch.y;if(Math.abs(window.scrollY-touch.scroll)<30&&Math.abs(dy)>55&&Math.abs(dy)>Math.abs(dx)*1.3){if(dy<0)next();else previous()}touch=null},{passive:true});
  $('stage').addEventListener('touchcancel',()=>{touch=null},{passive:true});
  window.addEventListener('hashchange',()=>{const n=hashIndex();if(n!==null&&n!==index)go(n)});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAudio('לחצו השמע להמשך')});
  window.addEventListener('pagehide',()=>{save();stopAudio()});
  manifestReady=fetch('audio/manifest.json?v=20261130b',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(m=>{audioManifest=m}).catch(()=>{});
  render();
  if(new URLSearchParams(location.search).has('teacherRemote'))loadRemote();
})();
