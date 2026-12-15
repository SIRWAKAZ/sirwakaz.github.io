'use strict';
const $ = selector => document.querySelector(selector);
const root = document.documentElement;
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

if($('.scene')){
const projects=['Lantern','LedgerLift','Tollgate','Procura','Tenancy','Taskline','Signalroom'];
const cacheKey='sirwakaz-recent-v2';
const saved={repo:'Taskline',date:$('#stamp').dateTime,message:$('#message').textContent};
let latest=saved;
function paintCommit(){
  const seconds=Math.max(0,(Date.now()-Date.parse(latest.date))/1000);
  const unit=seconds>=86400?'day':seconds>=3600?'hour':'minute';
  const count=Math.floor(seconds/({day:86400,hour:3600,minute:60}[unit]));
  const stamp=$('#stamp');
  stamp.textContent='updated '+(count?count+' '+unit+(count===1?'':'s')+' ago':'just now');
  stamp.dateTime=latest.date;
  stamp.title=dateFmt.format(new Date(latest.date))+' · '+clockFmt.format(new Date(latest.date))+' CAT';
  $('#repo').textContent=latest.repo;
  $('#message').textContent=latest.message;
}
function subject(text){
  const line=text.split('\n')[0].trim();
  if(/^(?:docs?|documentation|readme|document|update (?:the )?(?:readme|docs))\b/i.test(line))return '';
  const title=line.replace(/^[\w-]+(?:\([^)]+\))?!?:\s*/,'');
  return title.charAt(0).toUpperCase()+title.slice(1);
}
async function refreshFeed(){
  let cache;
  try {cache=JSON.parse(localStorage.getItem(cacheKey))} catch {}
  if(projects.includes(cache?.item?.repo) && typeof cache.item.message==='string' && Date.parse(cache.item.date)>=Date.parse(latest.date)){
    latest=cache.item;
  }
  paintCommit();
  if(!navigator.onLine || Date.now()-cache?.checked<900000)return;
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),7000);
  const results=await Promise.allSettled(projects.map(async repo=>{
    const url='https://api.github.com/repos/SIRWAKAZ/'+repo.toLowerCase()+'/commits?per_page=10';
    const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if(!response.ok) throw Error('Feed unavailable');
    const history=await response.json();
    return history.map(({commit})=>({repo,date:commit.committer.date,message:subject(commit.message)}))
      .filter(item=>item.message && Number.isFinite(Date.parse(item.date)));
  }));
  clearTimeout(timer);
  for(const result of results){
    if(result.status!=='fulfilled')continue;
    for(const item of result.value){
      if(Date.parse(item.date)>Date.parse(latest.date))latest=item;
    }
  }
  paintCommit();
  try {localStorage.setItem(cacheKey,JSON.stringify({item:latest,checked:Date.now()}))} catch {}
}
refreshFeed();
setInterval(paintCommit,60000);
setInterval(()=>{if(!document.hidden)refreshFeed()}, 15*60*1000);

const scene=$('.scene'), cards=[...document.querySelectorAll('.card')];
const chips=[...document.querySelectorAll('.chip')];
const clamp=(a,x,b)=>Math.max(a,Math.min(x,b));
const dialog=$('#zoom');
cards.forEach(card=>{
  card.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||!dialog.showModal)return;
    e.preventDefault();
    $('#zoom img').src=card.href;
    $('#zoom img').alt=card.querySelector('img').alt;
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
    const previousX=b.x,previousY=b.y;
    b.x=clamp(r.width/2+5-cx,x,s.width-r.width/2-5-cx);
    b.y=clamp($('.ticker').getBoundingClientRect().bottom-s.top+r.height/2+5-cy,y,s.height-r.height/2-5-cy);
    // Keep the rotated chip and its idle travel clear of the reading area.
    for(const target of document.querySelectorAll('#first,#last,.copy,.cta,.strip')){
      const box=target.getBoundingClientRect();
      const left=box.left-s.left-r.width/2-8, right=box.right-s.left+r.width/2+8;
      const top=box.top-s.top-r.height/2-8, bottom=box.bottom-s.top+r.height/2+8;
      if(cx+b.x>left && cx+b.x<right && cy+b.y>top && cy+b.y<bottom){
        b.x=previousX;b.y=previousY;
        break;
      }
    }
    el.style.translate='calc(-50% + '+b.x+'px) calc(-50% + '+b.y+'px)';
  }
  b.reset=()=>{cancelAnimationFrame(b.frame);b.x=b.y=0;el.style.translate='';};
  let pickup=null, pointer=null, vx=0,vy=0, then;
  function grab(){
    cancelAnimationFrame(b.frame);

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

function resetChips(){bodies.forEach(b=>b.reset())}
window.addEventListener('resize',resetChips);
document.fonts.ready.then(resetChips);
reduced.addEventListener('change',resetChips);
}
