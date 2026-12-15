/* Lesson-specific configuration for the shared deck: narrated clips and local resume.
   The shared standard owns slide state, fitting, navigation and progress. */
(() => {
  const key='teachers-grade9-what-happened-v1';
  const remote=new URLSearchParams(location.search).has('teacherRemote');
  const slides=[...document.querySelectorAll('.slide')];
  if(!location.hash&&!remote){try{const saved=Number(localStorage.getItem(key));if(saved>=1&&saved<=slides.length)history.replaceState(null,'','#slide-'+saved)}catch{}}
  const button=document.getElementById('play'),signal=document.getElementById('signal'),levelText=document.getElementById('level-text');
  const player=new Audio();player.preload='auto';player.playbackRate=1;
  let timer=null,epoch=0,active=null;
  function stop(){epoch++;clearTimeout(timer);timer=null;player.pause();button.textContent='▶'}
  function play(token){if(token!==epoch||document.hidden||remote||!active?.dataset.audio)return;player.src='audio/'+active.dataset.audio;player.playbackRate=1;player.play().then(()=>{if(token===epoch)button.textContent='Ⅱ';else player.pause()}).catch(()=>{if(token===epoch)button.textContent='▶'})}
  function schedule(){if(active?.dataset.audio&&!document.hidden&&!remote){const token=epoch;timer=setTimeout(()=>{timer=null;play(token)},4000)}}
  function sync(){const next=document.querySelector('.slide.active:not([hidden])');if(!next||next===active)return;stop();active=next;
    const level=Number(next.dataset.level||0);signal.dataset.level=String(level);signal.setAttribute('aria-label',['שקף מעבר','A2.2','A2.3','B1.1'][level]);levelText.textContent=['','A2.2','A2.3','B1.1'][level];
    button.disabled=!next.dataset.audio;try{if(!remote)localStorage.setItem(key,String(slides.indexOf(next)+1))}catch{}schedule();}
  player.addEventListener('ended',()=>button.textContent='▶');
  button.addEventListener('click',()=>{if(!player.paused){stop();return}stop();play(epoch)});
  document.addEventListener('visibilitychange',()=>{stop();if(!document.hidden)schedule()});
  window.addEventListener('pagehide',stop);
  new MutationObserver(sync).observe(document.querySelector('.stage'),{subtree:true,attributes:true,attributeFilter:['class','hidden']});
  // Limit the older common runtime's horizontal keyboard/swipe behavior for the current vertical-only classroom standard.
  document.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation()}},true);
  let origin=null;document.addEventListener('touchstart',e=>{origin=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null},{capture:true,passive:true});
  document.addEventListener('touchend',e=>{if(!origin)return;const t=e.changedTouches[0],dx=t.clientX-origin[0],dy=t.clientY-origin[1];origin=null;if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>45)e.stopImmediatePropagation()},{capture:true,passive:true});
  document.addEventListener('touchcancel',()=>origin=null,{capture:true,passive:true});
})();
