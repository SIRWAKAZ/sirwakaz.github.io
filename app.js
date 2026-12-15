'use strict';
const $ = selector => document.querySelector(selector);
const root = document.documentElement;
const mobile = matchMedia('(max-width:700px)');
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
const systemDark = matchMedia('(prefers-color-scheme:dark)');
const theme = $('#theme'), menu = $('#menu'), nav = $('#nav');
function themeLabel(){
  const dark = root.dataset.theme ? root.dataset.theme==='dark' : systemDark.matches;
  theme.setAttribute('aria-pressed', String(dark));
  theme.title = dark ? 'Use light theme' : 'Use dark theme';
}
theme.hidden=menu.hidden=false;
themeLabel();
systemDark.addEventListener('change',themeLabel);
theme.onclick=()=>{
  root.dataset.theme=theme.getAttribute('aria-pressed')==='true'?'light':'dark';
  try { localStorage.setItem('kinetic-theme',root.dataset.theme); } catch {}
  themeLabel();
};
function setMenu(open){
  nav.classList.toggle('open',open);
  menu.setAttribute('aria-expanded',String(open));
}
menu.onclick=()=>setMenu(!nav.classList.contains('open'));
document.addEventListener('click',e=>{if(!menu.contains(e.target)) setMenu(false)});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && nav.classList.contains('open')){ setMenu(false);menu.focus() }
});

const zone='Africa/Harare';
const clockFmt=new Intl.DateTimeFormat('en-GB',{timeZone:zone,timeStyle:'medium',hourCycle:'h23'});
const dateFmt=new Intl.DateTimeFormat('en-GB',{timeZone:zone,day:'2-digit',month:'short',year:'numeric'});
function tick(){ $('#clock').textContent=clockFmt.format(new Date()); }
tick();setInterval(tick,1000);

const projects=['Lantern','LedgerLift','Tollgate','Procura','Tenancy','Taskline','Signalroom'];
const cacheKey='sirwakaz-recent-v1';
const saved={repo:'Taskline',hash:'c88834b',date:'2026-12-15T06:52:58+02:00',message:$('#message').textContent};
function paintCommit(item,source){
  const d=new Date(item.date);
  const date=dateFmt.format(d), time=clockFmt.format(d).slice(0,5);
  $('#stamp').textContent=mobile.matches?time+' CAT':source+' · '+date+' '+time+' CAT';
  $('#repo').textContent=item.repo;
  $('#hash').textContent=item.hash.slice(0,7);
  $('#message').textContent=item.message;
  $('.ticker').title=[source,date,time+' CAT',item.repo,item.hash,item.message].join(' · ');
}
let latest=saved, originLabel='Saved';
mobile.addEventListener('change',()=>paintCommit(latest,originLabel));
async function refreshFeed(){
  let cache;
  try {cache=JSON.parse(localStorage.getItem(cacheKey))} catch {}
  if(cache && projects.includes(cache.item?.repo) && typeof cache.item.hash==='string' && Date.parse(cache.item.date)){
    latest=cache.item;originLabel='Cached';
  }
  paintCommit(latest,originLabel);
  if(!navigator.onLine || Date.now()-cache?.checked<900000) return;
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),7000);
  const results=await Promise.allSettled(projects.map(async repo=>{
    const url='https://api.github.com/repos/SIRWAKAZ/'+repo.toLowerCase()+'/commits?per_page=1';
    const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if(!response.ok) throw Error('Feed unavailable');
    const [head]=await response.json();
    return {repo,hash:head.sha,date:head.commit.committer.date,message:head.commit.message.split('\n')[0]};
  }));
  clearTimeout(timer);
  const commits=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
  const fresh=commits.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))[0];
  if(fresh && (commits.length===projects.length || Date.parse(fresh.date)>=Date.parse(latest.date))){
    latest=fresh;originLabel='GitHub';
    paintCommit(latest,originLabel);
  }
  try {localStorage.setItem(cacheKey,JSON.stringify({item:latest,checked:Date.now()}))} catch {}
}
refreshFeed();
setInterval(()=>{if(!document.hidden)refreshFeed()}, 15*60*1000);

const scene=$('.scene'), strip=$('.strip'), cards=[...document.querySelectorAll('.card')];
const chips=[...document.querySelectorAll('.chip')];
const clamp=(a,x,b)=>Math.max(a,Math.min(x,b));
const dialog=$('dialog');
cards.forEach(card=>{
  card.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||!dialog.showModal)return;
    e.preventDefault();
    $('dialog img').src=card.href;
    $('dialog img').alt=card.querySelector('img').alt;
    dialog.showModal();
  };
});
dialog.onclick=e=>{if(e.target.tagName!=='IMG') dialog.close()};

// Each chip carries a local displacement relative to its responsive resting position.
const bodies=chips.map(el=>{
  const b={el,x:0,y:0,frame:0};
  el.setAttribute('aria-pressed','false');
  function move(x,y){
    const r=el.getBoundingClientRect(),s=scene.getBoundingClientRect();
    const cx=(r.left+r.right)/2-s.left-b.x,cy=(r.top+r.bottom)/2-s.top-b.y;
    b.x=clamp(r.width/2+5-cx,x,s.width-r.width/2-5-cx);
    b.y=clamp($('.ticker').getBoundingClientRect().bottom-s.top+r.height/2+5-cy,y,s.height-r.height/2-5-cy);
    el.style.translate='calc(-50% + '+b.x+'px) calc(-50% + '+b.y+'px)';
  }
  b.reset=()=>{cancelAnimationFrame(b.frame);b.x=b.y=0;el.style.translate='';};
  let pickup=null, pointer=null, vx=0,vy=0, then;
  function grab(){
    cancelAnimationFrame(b.frame);
    window.gsap?.killTweensOf(el);
    el.style.removeProperty('--fall');
    pickup={x:b.x,y:b.y};vx=vy=0;
    el.setAttribute('aria-pressed','true');
    $('#status').textContent=el.textContent+' picked up. Arrow keys move it. Space drops it.';
  }
  function drop(cancel=false){
    if(!pickup)return;
    if(cancel)move(pickup.x,pickup.y);
    pickup=null;pointer=null;el.setAttribute('aria-pressed','false');
    $('#status').textContent=el.textContent+(cancel?' restored':' dropped');
  }
  function coast(now){
    if(reduced.matches||pickup)return;
    const dt=clamp(1,now-then,32);then=now;
    const x=b.x+vx*dt,y=b.y+vy*dt;
    move(x,y);
    if(Math.abs(b.x-x)>.1)vx*=-.48;
    if(Math.abs(b.y-y)>.1)vy*=-.48;
    vx*=Math.exp(-dt/145);vy*=Math.exp(-dt/145);
    if(Math.hypot(vx,vy)>.015)b.frame=requestAnimationFrame(coast);
  }
  el.onpointerdown=e=>{
    if(e.button!==0||pointer!==null)return;
    el.focus({preventScroll:true});grab();el.setPointerCapture(e.pointerId);
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY};then=performance.now();
  };
  el.onpointermove=e=>{
    if(e.pointerId!==pointer?.id)return;
    const now=performance.now(),dt=Math.max(8,now-then);
    const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
    vx=clamp(-2,dx/dt,2);vy=clamp(-2,dy/dt,2);
    move(b.x+dx,b.y+dy);
    pointer.x=e.clientX;pointer.y=e.clientY;then=now;
  };
  el.onpointerup=e=>{
    if(e.pointerId!==pointer?.id)return;
    drop();
    if(!reduced.matches&&performance.now()-then<70)b.frame=requestAnimationFrame(coast);
  };
  el.onlostpointercapture=el.onpointercancel=()=>{if(pointer)drop(true)};
  el.onblur=()=>drop();
  el.onkeydown=e=>{
    if(pointer)return;
    if(e.key===' '||e.key==='Enter'){
      e.preventDefault();if(!e.repeat)pickup?drop():grab();return;
    }
    if(!pickup)return;
    if(e.key==='Escape'){e.preventDefault();drop(true);return}
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key];
    if(delta){e.preventDefault();const step=e.shiftKey?30:8;move(b.x+step*delta[0],b.y+step*delta[1])}
  };
  return b;
});

// Coordinates follow the approved load and scroll frames. Interpolate in design units.
let trigger, intro, drift;
function layout(p){
  const mob=mobile.matches, w=mob?390:1440,h=mob?844:900;
  const mix=(a,b)=>a+(b-a)*p;
  function pose(el,from,to,mid){
    // Shrink the two lines and separate them horizontally before joining their baselines.
    const [x,y,width,height]=from.map((n,i)=>!mid?mix(n,to[i]):
      p<.5?n+(mid[i]-n)*p*2:mid[i]+(to[i]-mid[i])*(2*p-1));
    Object.assign(el.style,{left:x/w*100+'%',top:y/h*100+'%',width:width/w*100+'%',height:height/h*100+'%'});
  }
  if(mob){
    pose($('#first'),[19,181,221,86],[17,115,123,45],[17,150,123,45]);
    pose($('#last'),[19,276,350,87],[149,115,221,45],[149,206,221,45]);
    pose($('.copy'),[17,381,360,87],[17,192,360,87]);
    pose($('.cta'),[17,488,172,46],[17,290,172,46]);
    pose($('.outline'),[-10,609,440,83],[-20,454,440,83]);
  }else{
    pose($('#first'),[52,159,529,176],[48,161,224,90],[48,161,224,90]);
    pose($('#last'),[52,349,918,180],[294,161,420,90],[294,266,420,90]);
    pose($('.copy'),[49,550,925,95],[755,170,440,81],[49,397,650,90]);
    $('.copy').style.fontSize=mix(2.52,1.28)+'vw';
    $('.copy p+p').style.fontSize=mix(1.86,1.34)+'vw';
    pose($('.cta'),[48,657,218,58],[1183,184,218,58],[49,490,218,58]);
    pose($('.outline'),[300,667,1170,137],[-45,409,1520,148]);
  }
  // Crossfade the detail blocks across the change from stacked to horizontal.
  if(!mob){
    const q=clamp(0,(p-.26)/.18,1);
    const alpha=Math.abs(q*2-1);
    for(const el of [$('.copy'),$('.cta')]){
      el.style.opacity=alpha;
      if(q>=.5) {
        el.style.left=(el.matches('.cta')?'82.15%':'52.43%');
        el.style.top=(el.matches('.cta')?'20.44%':'18.89%');
      }
    }
    if(q>=.5){
      $('.copy').style.width='30.56%';
      $('.copy').style.fontSize='1.28vw';
      $('.copy p+p').style.fontSize='1.34vw';
    }
  }
  const starts=mob?[[58,131],[302,133],[312,493],[253,561]]:[[866,207],[1237,235],[1159,415],[1199,602]];
  const ends=mob?[[56,395],[172,398],[302,318],[292,405]]:[[216,346],[532,337],[844,346],[1181,345]];
  chips.forEach((el,i)=>{
    const home=starts[i],target=ends[i];
    let x=mix(home[0],target[0]),y=mix(home[1],target[1]);
    if(mob && i<2){
      // Exit above the title, then rejoin the lower row without covering the copy.
      const leave=clamp(0,p/.18,1), enter=clamp(0,(p-.60)/.25,1);
      el.style.opacity=1-leave+enter;
      el.style.pointerEvents=leave===1 && !enter?'none':'';
      x=enter?target[0]:home[0];
      y=enter?target[1]+(1-p)*150:home[1]-leave*20;
    }else if(!mob){
      // Independent waypoints keep the four chips apart as the two title lines join.
      const mid=[[829,407],[1110,328],[956,462],[1257,463]][i];
      const t=clamp(0,(p-.5)*2,1);
      x=p<.5?home[0]+(mid[0]-home[0])*p*2:mid[0]+(target[0]-mid[0])*t;
      y=p<.5?home[1]+(mid[1]-home[1])*p*2:mid[1]+(target[1]-mid[1])*t;
    }
    el.style.left=x/w*100+'%';
    el.style.top=y/h*100+'%';
    el.style.scale=mix(1,mob ? .73 : .87);
  });
  strip.style.top=(mob?mix(79.5,57):mix(84,52.45))+'%';
  const start=mob?[[12,323,-3],[328,304,4],[650,304,6]]:[[-8,590,6.8],[415,610,0],[937,599,-6]];
  const end=mob?[[28,334,0],[374,334,0],[720,334,0]]:[[330,780,0],[-10,555,9],[1065,562,-9]];
  cards.forEach((el,i)=>{
    el.style.left=mix(start[i][0],end[i][0])/w*100+'%';
    el.style.width=mix(start[i][1],end[i][1])/w*100+'%';
    el.style.top=mob?'4%':mix([9,0,7][i],[0,7,8][i])+'%';
    el.style.transform='perspective(1400px) rotateY('+mix([9,0,-9][i],[0,15,-15][i])+'deg) rotate('+mix(start[i][2],end[i][2])+'deg)';
    el.style.zIndex=(i===(mob||p>.36?0:1))?'3':'1';
  });
  if(mob)strip.style.overflowX='auto';
}
function startScene(){
  trigger?.kill();intro?.kill();drift?.kill();
  const live=!reduced.matches && window.gsap && window.ScrollTrigger;
  root.style.setProperty('--height',scene.offsetHeight+'px');
  root.classList.toggle('live',!!live);
  bodies.forEach(b=>b.reset());
  for(const el of [$('#first'),$('#last'),$('.copy'),$('.copy p+p'),$('.cta'),$('.outline'),strip,...chips,...cards])el.removeAttribute('style');
  for(const el of document.querySelectorAll('h1 svg'))el.removeAttribute('style');
  if(!live)return;
  gsap.registerPlugin(ScrollTrigger);
  trigger=ScrollTrigger.create({trigger:'main',start:'top top',end:'bottom bottom',onUpdate:self=>layout(self.progress)});
  layout(trigger.progress);
  if(!scrollY && !scene.dataset.entered){
    scene.dataset.entered='true';
    intro=gsap.timeline().from('h1 svg',{yPercent:37,opacity:0,duration:.65,stagger:.08,ease:'power4.out'})
      .fromTo(chips,{'--fall':'-34svh'},{'--fall':'0svh',duration:1.2,stagger:.075,ease:'bounce.out'},.13)
      .from(strip,{y:75,duration:.95,ease:'power3.out'},.3);
  }
  drift=gsap.to('.outline',{xPercent:-4,duration:5,repeat:-1,yoyo:true,ease:'sine.inOut'});
}
startScene();
reduced.addEventListener('change',startScene);
let resizeTimer;
window.addEventListener('resize',()=>{
  clearTimeout(resizeTimer);
  resizeTimer=setTimeout(()=>{startScene();window.ScrollTrigger?.refresh()},140);
});
document.querySelectorAll('a[href="#work"]').forEach(link=>link.onclick=e=>{
  e.preventDefault();setMenu(false);
  if(root.classList.contains('live'))window.scrollTo({top:$('main').offsetHeight-innerHeight,behavior:'smooth'});
  else strip.scrollIntoView({block:'center'});
  strip.focus({preventScroll:true});
});
