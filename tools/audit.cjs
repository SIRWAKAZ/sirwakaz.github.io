const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const home=os.homedir();
const pw= [process.env.PLAYWRIGHT_PATH,home+'/Desktop/sabi-pos-handoff(Claude)/sabi-pos-handoff/node_modules/playwright',home+'/.cache/sabi-video-work/pw/node_modules/playwright','playwright'].filter(Boolean).map(p=>{try{return require(p)}catch{return null}}).find(Boolean);
const dir=path.resolve(__dirname,'../../portfolio/previews/site-check');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const local=home+'/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell';
 const browser=await pw.chromium.launch(fs.existsSync(local)?{executablePath:local}:{});
 try{
 const results=[];
 const site='http://127.0.0.1:8731/';
 const pages=['index','lantern','ledgerlift','tollgate','procura','tenancy','taskline','signalroom','404'];
 const axe=process.env.AXE_PATH || '/tmp/llcheck/node_modules/axe-core/axe.min.js';
 for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:width===390?844:900},hasTouch:width===390,reducedMotion:'reduce'});
   page.setDefaultTimeout(3500);
   await page.route('https://api.github.com/**',r=>r.abort());
   let errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   for(const name of pages){
     await page.goto(site+name+'.html');
     await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(i=>i.src).map(i=>{i.loading='eager';return i.decode()}))});
     if(fs.existsSync(axe))await page.addScriptTag({path:axe});
     for(const colorScheme of ['light','dark']){
       await page.emulateMedia({colorScheme});
       const label=[name,width,colorScheme].join('-');
       await page.screenshot({path:path.join(dir,label+'.jpg'),quality:80,fullPage:true});
       const report=await page.evaluate(async()=>{
         const violations=window.axe?(await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)]):null;
         return {width:document.documentElement.scrollWidth,violations};
       });
       results.push({label,...report,errors});errors=[];
       fs.writeFileSync(path.join(dir,'audit.json'),JSON.stringify(results,null,2));
     }
     if(name==='index'){
       if(width===1440)await page.pdf({format:'A4',path:path.join(dir,'summary.pdf')});
       await page.locator('[data-filter="python"]').click();
       if(await page.locator('.tile:visible').count()!==1)errors.push('filter');
       await page.keyboard.press('Control+k');await page.locator('#palette input').fill('tenancy');
       if(await page.locator('.results a:visible').count()!==1) errors.push('search');
       await page.keyboard.press('Escape');
       await page.locator('#palette').waitFor({state:'hidden'});
     }
     if(name==='index'||name==='ledgerlift'){
       await page.locator('.run').click();
       if(await page.locator('.outcome strong').textContent()!=='$300')errors.push('lock');
       await page.locator('.run').click();
       if(await page.locator('.outcome strong').textContent()!=='$600')errors.push('unlock');
     }
   }
   await page.close();
 }
 console.log('Review files saved in',dir);
 } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
