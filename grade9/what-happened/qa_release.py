"""Quality gate for the Grade 9 What Happened classroom release."""
import http.server, threading, pathlib, json, re, time
from playwright.sync_api import sync_playwright
root=pathlib.Path.cwd()
lesson=root/'grade9/what-happened'
source=(lesson/'index.html').read_text()
plan=json.loads((lesson/'audio-plan.json').read_text())
assert len(plan['slides'])==70
assert len(re.findall(r'<section class="slide ',source))==120
assert len(set(re.findall(r'data-pair="(\d+)"',source)))==57
parts=json.loads((lesson/'lesson-source.json').read_text())
assert [item['l'] for _,_,entries in parts for item in entries]==([1,1,2,2,3]*12)[:57]
assert [len(entries) for _,_,entries in parts]==[15,15,15,12]
assert 'A2.1' in (lesson/'lesson-config.js').read_text() and 'A2.3' not in (lesson/'lesson-config.js').read_text()
assert all((lesson/'audio'/s['file']).stat().st_size>1000 for s in plan['slides'])
assert all((lesson/p).read_bytes().startswith(b'%PDF-') for p in ['Grade9_The_Dark_Side_of_Being_Famous.pdf','Grade9_Unseen_and_Translation_A2.pdf'])
assert [x['id'] for x in json.loads((root/'grade9/manifest.json').read_text())['materials'][:3]]==['grade9-what-happened','grade9-famous-unseen-20261215','grade9-room-unseen-20261215']
assert 'what-happened-material' in (root/'grade9/index.html').read_text()
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/grade9/what-happened/'
out=pathlib.Path('/tmp/grade9-what-happened-qa');out.mkdir(exist_ok=True)
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 for w,h in [(1366,768),(390,844),(780,360)]:
  c=browser.new_context(viewport={'width':w,'height':h},has_touch=w!=1366)
  c.add_init_script("""const NativeAudio=window.Audio;window.Audio=function(...args){const player=new NativeAudio(...args);(window.__qaAudio ||= []).push(player);return player};window.Audio.prototype=NativeAudio.prototype;""")
  page=c.new_page();errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  # QR dependencies are the site's existing shared service, not a dependency of slide layout.
  page.route('https://**/*',lambda route:route.abort())
  page.goto(url+'#slide-1',wait_until='domcontentloaded')
  page.evaluate("document.fonts.ready")
  page.wait_for_selector('.slide.active')
  page.wait_for_selector('#teachers-qr-remote-host',state='attached')
  if w>=900:
   page.wait_for_timeout(1000)
   close=page.locator('#teachers-qr-remote-host').locator('#close')
   if close.is_visible():close.click()
  failures=[]
  for i in range(120):
   if i:page.locator('[data-step="1"]').click()
   assert page.locator('body > nav.nav #counter').inner_text()==f'{i+1} / 120',(i,page.locator('body > nav.nav #counter').inner_text())
   page.wait_for_function("document.querySelector('#signal').dataset.level === document.querySelector('.slide.active').dataset.level")
   # Verify the visible level is not under the fixed QR remote or another control.
   if page.locator('.slide.active').get_attribute('data-level')!='0':
    assert page.evaluate("""() => {const el=document.querySelector('.lesson-level'),r=el.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&(t===el||el.contains(t))}"""),(w,h,i+1,'difficulty signal occluded')
   b=page.evaluate("""() => {const s=document.querySelector('.slide.active'),f=s.querySelector('.frame'),r=f.getBoundingClientRect(),a=s.getBoundingClientRect(),cs=getComputedStyle(s);return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,max:a.bottom-parseFloat(cs.paddingBottom),min:a.top+parseFloat(cs.paddingTop),scroll:s.scrollHeight-s.clientHeight,text:f.innerText}}""")
   if b['left']<-2 or b['right']>w+2 or b['bottom']>b['max']+5 or b['top']<b['min']-5:
    failures.append((i+1,b));page.screenshot(path=str(out/f'{w}x{h}-issue-{i+1:03}.png'),animations='disabled')
   if w==1366 or i in [0,1,2,3,8,9,10,11,25,26,28,30,31,42,53,54,55,64,67,68,89,90,91,92,114,118,119]:page.screenshot(path=str(out/f'{w}x{h}-{i+1:03}.png'),animations='disabled')
  print(w,h,'layout issues',len(failures),'JS errors',errors[:3],flush=True)
  assert not failures,failures[:8]
  assert not errors,errors
  assert page.locator('[data-step="1"]').is_disabled()
  page.goto(url+'#slide-10',wait_until='domcontentloaded');page.locator('[data-step="1"]').click();page.reload(wait_until='domcontentloaded');assert page.locator('body > nav.nav #counter').inner_text()=='11 / 120'
  page.goto(url+'?resume=1',wait_until='domcontentloaded');assert page.locator('body > nav.nav #counter').inner_text()=='11 / 120'
  page.keyboard.press('ArrowUp');assert page.locator('body > nav.nav #counter').inner_text()=='10 / 120'
  page.keyboard.press('ArrowRight');assert page.locator('body > nav.nav #counter').inner_text()=='10 / 120'
  if w!=1366:
   page.evaluate("""() => {const s=document.querySelector('.stage');s.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[new Touch({identifier:1,target:s,clientX:100,clientY:250})]}));s.dispatchEvent(new TouchEvent('touchend',{bubbles:true,changedTouches:[new Touch({identifier:1,target:s,clientX:100,clientY:130})]}));}""")
   assert page.locator('body > nav.nav #counter').inner_text()=='11 / 120'
  # Every viewport verifies delayed actual MP3 playback, cancellation and manual replay.
  page.goto(url+'#slide-2',wait_until='domcontentloaded')
  start=time.monotonic()
  page.locator('[data-step="1"]').click()
  page.wait_for_timeout(3300)
  assert page.evaluate("window.__qaAudio?.[0].paused")
  page.wait_for_function("window.__qaAudio?.[0].currentTime > 0.05",timeout=12000)
  assert time.monotonic()-start>=3.8
  page.locator('[data-step="1"]').click()
  assert page.evaluate("window.__qaAudio?.[0].paused")
  page.locator('#play').click()
  page.wait_for_function("window.__qaAudio?.[0].currentTime > 0.05 && !window.__qaAudio?.[0].paused",timeout=12000)
  c.close()
 browser.close()
print('PASS: every slide in 3 viewports, three difficulty states, navigation, local resume, actual recorded audio and vertical swipe.',flush=True)
