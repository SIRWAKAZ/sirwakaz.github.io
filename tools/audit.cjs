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
 const axe=process.env.AXE_PATH || path.join(__dirname,'../.review/axe.min.js');
 if(!fs.existsSync(axe))throw Error('Set AXE_PATH to a local axe.min.js');
 for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:width===390?844:900},hasTouch:width===390,reducedMotion:'reduce'});
   page.setDefaultTimeout(20000);
   await page.route('https://api.github.com/**',r=>r.abort());
   let errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   for(const name of pages){
     await page.goto(site+name+'.html');
     await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(i=>i.src).map(i=>{i.loading='eager';return i.decode()}))});
     await page.addScriptTag({path:axe});
     for(const colorScheme of ['light','dark']){
       await page.emulateMedia({colorScheme});
       const label=[name,width,colorScheme].join('-');
       await page.screenshot({path:path.join(dir,label+'.jpg'),quality:80,fullPage:true});
       const report=await page.evaluate(async()=>{
         const violations=(await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)]);
         return {width:document.documentElement.scrollWidth,violations};
       });
       results.push({label,...report,errors:errors.splice(0)});
       fs.writeFileSync(path.join(dir,'audit.json'),JSON.stringify(results,null,2));
     }
     if(name==='index'){
       if(width===1440)await page.pdf({format:'A4',path:path.join(dir,'summary.pdf')});
       await page.keyboard.press('Control+k');await page.locator('#palette input').fill('tenancy');
       if(await page.locator('.results a:visible').count()!==1) errors.push('search');
       await page.keyboard.press('Escape');
       await page.locator('#palette').waitFor({state:'hidden'});
       if(width===390){
         await page.locator('#menu').click();
         if(!await page.locator('#nav a').first().isVisible())errors.push('mobile menu');
         await page.keyboard.press('Escape');
         if(!await page.locator('#menu:focus').count())errors.push('menu focus');
       }
       await page.locator('#tab-lantern').focus();await page.keyboard.press('ArrowRight');
       if(await page.locator('.tab[aria-selected=true]').getAttribute('id')!=='tab-tollgate')errors.push('showcase arrows');
     }
     if(name==='ledgerlift'){
       await page.locator('.run').click();
       if(await page.locator('.outcome strong').textContent()!=='$300')errors.push('lock');
       const walk=async(expected)=>{
         for(const [total,second] of expected){
           await page.locator('.step').click();
           if(await page.locator('.outcome strong').textContent()!==total ||
              await page.locator('.lanes div:last-child span').textContent()!==second)
             errors.push('Expected '+total+' and '+second);
         }
       };
       await walk([['$0','Waiting'],['$300','Read $200'],['$300','Refused']]);
       await page.locator('.run').click();
       if(await page.locator('.outcome strong').textContent()!=='$600')errors.push('unlock');
       await walk([['$0','Read $500'],['$300','Read $500'],['$600','Paid $300']]);
     }
     results.at(-1).errors.push(...errors.splice(0));
   }
   await page.close();
   const plain=await browser.newPage({viewport:{width,height:844},javaScriptEnabled:false});
   for(const name of pages){
     await plain.goto(site+name+'.html');
     if(!await plain.locator('#nav a').first().isVisible() || (name==='index' && !await plain.locator('.slide img').first().isVisible()) || await plain.locator('html').evaluate(el=>el.scrollWidth)>width)
       throw Error('No-script navigation or layout on '+name+' at '+width);
   }
   await plain.close();
 }
 fs.writeFileSync(path.join(dir,'audit.json'),JSON.stringify(results,null,2));
 const failed=results.filter(r=>r.width!==Number(r.label.split('-')[1]) || r.violations.length || r.errors.length);
 if(failed.length)throw Error(JSON.stringify(failed));
 console.log(results.length,'layouts passed. Review files saved in',dir);
 } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
