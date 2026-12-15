// First-screen layout check across widths: overlap, overflow, tap targets, text size, header clipping.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const home=os.homedir();
const pw=[process.env.PLAYWRIGHT_PATH,home+'/Desktop/sabi-pos-handoff(Claude)/sabi-pos-handoff/node_modules/playwright',home+'/.cache/sabi-video-work/pw/node_modules/playwright','playwright'].filter(Boolean).map(p=>{try{return require(p)}catch{return null}}).find(Boolean);
const assert=require('node:assert/strict');
(async()=>{
 const local=home+'/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell';
 const browser=await pw.chromium.launch(fs.existsSync(local)?{executablePath:local}:{});
 try{
 for(const name of ['index','ledgerlift','procura']){
  const page=await browser.newPage({reducedMotion:'reduce'});
  await page.route('https://api.github.com/**',r=>r.abort());
  await page.goto('http://127.0.0.1:8731/'+name+'.html');
  await page.evaluate(()=>document.fonts.ready);
  for(const width of [320,360,390,430,600,760,761,900,1023,1024,1280,1366,1440,1920]){
   await page.setViewportSize({width,height:900});
   await page.evaluate(()=>scrollTo(0,0));
   const issues=await page.evaluate(()=>{
    const errors=[],box=e=>e.getBoundingClientRect();
    const hit=(a,b,pad=0)=>a.left<b.right+pad&&a.right>b.left-pad&&a.top<b.bottom+pad&&a.bottom>b.top-pad;
    for(const chip of document.querySelectorAll('.chip')){
      if(!chip.checkVisibility())continue;
      for(const t of document.querySelectorAll('.hero h1 .line>span,.under>div,.rail,.ticker,.top'))
        if(hit(box(chip),box(t),2))errors.push(chip.textContent+' overlaps '+t.className);
    }
    for(const el of document.querySelectorAll('a,button,input,summary,[role=tab]')){
      if(!el.checkVisibility()||el.closest('.ticker,dialog:not([open]),.sr'))continue;
      if(el.matches('.item h3 a')){if(box(el.closest('.item')).height<44)errors.push('row target');continue;} // stretched link covers the row
      const r=box(el);
      if(r.width&&(r.width<44||r.height<44)&&!el.closest('p'))errors.push((el.textContent.trim()||el.getAttribute('aria-label'))+' tap target '+Math.round(r.width)+'x'+Math.round(r.height));
    }
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    for(let n;n=walker.nextNode();){
      const el=n.parentElement;
      if(!n.textContent.trim()||!el.checkVisibility()||el.closest('.sr,dialog:not([open]),.slides,.peek,.frame,.chrome'))continue;
      const size=parseFloat(getComputedStyle(el).fontSize);
      if(size<14)errors.push('text '+size+'px: '+n.textContent.trim().slice(0,30));
    }
    const top=box(document.querySelector('.top .bar'));
    for(const el of document.querySelectorAll('.top .bar>*'))if(el.checkVisibility()&&(box(el).right>innerWidth+1||box(el).top<top.top-1))errors.push('header clipped: '+el.className);
    if(document.documentElement.scrollWidth>innerWidth)errors.push('overflow '+document.documentElement.scrollWidth);
    return [...new Set(errors)];
   });
   assert.deepEqual(issues,[],name+' '+width+'px: '+issues.join('; '));
  }
  await page.close();
  console.log(name,'passed 14 widths');
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
