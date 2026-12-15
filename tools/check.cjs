const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const home=os.homedir();
const pw= [process.env.PLAYWRIGHT_PATH,home+'/Desktop/sabi-pos-handoff(Claude)/sabi-pos-handoff/node_modules/playwright',home+'/.cache/sabi-video-work/pw/node_modules/playwright','playwright'].filter(Boolean).map(p=>{try{return require(p)}catch{return null}}).find(Boolean);
const assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'../../portfolio/previews/first-screen');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const local=home+'/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell';
 const browser=await pw.chromium.launch(fs.existsSync(local)?{executablePath:local}:{});
 try{
 const results=[];
 const layout=await browser.newPage();
 await layout.route('https://api.github.com/**',route=>route.fulfill({json:[
   {commit:{message:'docs: guide',committer:{date:'2030-04-01T01:00:00Z'}}},
   {commit:{message:'fix(ui): repair input',committer:{date:'2030-04-01T00:00:00Z'}}}
 ]}));
 await layout.goto('http://127.0.0.1:8731/');
 await layout.evaluate(()=>document.fonts.ready);
 await layout.waitForFunction(()=>document.querySelector('#message').textContent==='Repair input');
 for(const width of [320,360,390,430,510,600,700,701,740,800,900,951,1024,1200,1280,1366,1440,1920]){
   await layout.setViewportSize({width,height:900});
   const issues=await layout.evaluate(()=>{
     const errors=[];
     const box=e=>e.getBoundingClientRect();
     const rect=s=>box(document.querySelector(s));
     const first=rect('#first'),last=rect('#last');
     if(Math.abs(first.left-last.left)>1 || first.bottom>last.top+1 || last.bottom>rect('.copy').top)errors.push('name alignment');
     if(last.width<innerWidth*.83 || last.width>innerWidth*.94)errors.push('name width');
     for(const chip of document.querySelectorAll('.chip')){
       const c=box(chip);
       for(const target of document.querySelectorAll('#first,#last,.copy,.cta,.ticker,.card')){
         const t=box(target);
         if(c.left<t.right && c.right>t.left && c.top<t.bottom+3 && c.bottom>t.top-3)errors.push(chip.innerText+' overlaps '+(target.id||target.className));
       }
     }
     for(const el of document.querySelectorAll('a,button,input,summary')){
       const r=box(el);
       if(r.width && (r.width<44 || r.height<44))errors.push(el.innerText+' tap target');
     }
     if(document.documentElement.scrollWidth>innerWidth)errors.push('overflow');
     return errors;
   });
   assert.deepEqual(issues,[],String(width)+'px '+issues.join(', '));
 }
 await layout.close();
 for(const width of [1440,390]){
 const height=width===390?844:900;
 const page=await browser.newPage({viewport:{width,height},colorScheme:'light',hasTouch:width===390,deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 await page.route('https://api.github.com/**',route=>route.abort());
 await page.goto('http://127.0.0.1:8731/');
 await page.evaluate(()=>document.fonts.ready);
 await page.waitForTimeout(2050);
 const snap=name=>page.screenshot({path:path.join(dir,width+'-'+name+'.png')});
 await snap('light');
 const checks=await page.evaluate(()=>({size:performance.getEntriesByType('navigation').concat(performance.getEntriesByType('resource')).filter(e=>e.name.startsWith(location.origin)).map(e=>[e.name.split('/').pop(),e.encodedBodySize]),clock:document.querySelector('#clock').textContent,bg:getComputedStyle(document.body.parentNode).backgroundColor,docWidth:document.documentElement.scrollWidth}));
 await page.click('#theme',{timeout:2500});await page.mouse.move(1,1);await snap('dark');
 const chip=page.locator('.chip').first();
 const initial=await chip.boundingBox();
 await chip.focus();await page.keyboard.press('Space');await page.keyboard.press('ArrowRight');
 const moved=await chip.boundingBox();await page.keyboard.press('Escape');
 const restored=await chip.boundingBox();
 await page.mouse.move(initial.x+initial.width/2,initial.y+initial.height/2);
 await page.mouse.down();await page.mouse.move(initial.x+initial.width/2+30,initial.y+initial.height/2+12,{steps:6});await page.waitForTimeout(110);await page.mouse.up();
 const dragged=await chip.boundingBox();
 await page.evaluate(()=>scrollTo(0,document.querySelector('.hero').offsetHeight-innerHeight));await page.waitForTimeout(400);
 await snap('scroll');
 await page.reload();
 await page.evaluate(()=>document.fonts.ready);
 const aligned=await page.evaluate(()=>{
   const rect=s=>document.querySelector(s).getBoundingClientRect();
   return rect('#first').left===rect('#last').left && rect('#first').bottom<=rect('#last').top+1 && rect('#last').bottom<rect('.copy').top;
 });
 assert.ok(aligned,'stacked name after scroll restoration');
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(250);
 const reduced=await page.evaluate(()=>({live:document.documentElement.classList.contains('live'),idle:getComputedStyle(document.querySelector('.chip')).animationName}));
 assert.equal(reduced.idle,'none');
 assert.deepEqual(errors,[]);
 assert.ok(moved.x-initial.x>5 && Math.abs(restored.x-initial.x)<2 && dragged.x-initial.x>25);
 results.push({width,errors,checks,keyboard:moved.x-initial.x,escape:restored.x-initial.x,drag:dragged.x-initial.x,reduced});
 await page.close();
 }
 fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(results,null,2));
 console.log(results,'Saved in',dir);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
