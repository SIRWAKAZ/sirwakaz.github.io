(() => {
  const find = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const zoom = find('#zoom');
  zoom.querySelector('button').onclick = () => zoom.close();
  zoom.onclick = e => { if(e.target === zoom) zoom.close() };
  all('.enlarge').forEach(button => button.onclick = () => {
    const thumb=button.querySelector('img'), full=zoom.querySelector('img');
    full.src=button.dataset.full || thumb.src;
    full.alt=thumb.alt;
    zoom.showModal();
  });

  const palette=find('#palette'), field=palette.querySelector('input');
  const items=all('.results a'), launcher=find('.jump');
  function search(){
    const q=field.value.trim().toLowerCase();
    items.forEach(a=>a.hidden=!a.textContent.toLowerCase().includes(q));
    find('.results p').hidden=items.some(a=>!a.hidden);
  }
  function openPalette(){
    if(zoom.open)zoom.close();
    field.value='';search();
    palette.showModal();field.focus();
    find('.results').scrollTop=0;
  }
  launcher.hidden=false;
  launcher.onclick=openPalette;
  const mobileSearch=document.createElement('button');
  mobileSearch.className='mobile-search';
  mobileSearch.textContent='Search';
  mobileSearch.onclick=()=>{
    find('#menu').focus();
    openPalette();
  };
  find('#nav').append(mobileSearch);
  palette.querySelector('button').onclick=()=>palette.close();
  palette.onclick=e=>{if(e.target===palette||e.target.closest('a'))palette.close()};
  field.oninput=search;
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
      e.preventDefault();palette.open?palette.close():openPalette();
    }else if(palette.open){
      if(e.key==='Escape'){
        e.preventDefault();
        palette.close();
        return;
      }
      const visible=items.filter(a=>!a.hidden);
      if(!visible.length)return;
      if(e.key==='Enter'&&e.target===field){e.preventDefault();visible[0].click()}
      if(['ArrowUp','ArrowDown'].includes(e.key)){
        e.preventDefault();
        const i=visible.indexOf(document.activeElement),dir=e.key==='ArrowDown'?1:-1;
        visible[i<0?(dir===1?0:visible.length-1):(i+dir+visible.length)%visible.length].focus();
      }
    }
  });
  if(location.protocol!=='file:'){
    fetch('cv.pdf',{method:'HEAD'}).then(r=>{
      if(r.ok && r.headers.get('content-type')?.includes('application/pdf'))find('#cv').hidden=false;
    }).catch(()=>{});
  }

  const filters=all('[data-filter]'),tiles=all('.tile');
  if(filters.length)find('.filters').hidden=false;
  filters.forEach(b=>b.onclick=()=>{
    const key=b.dataset.filter;
    const change=()=>{
      filters.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      tiles.forEach(t=>t.hidden=key!=='all'&&!t.dataset.tags.split(' ').includes(key));
      find('.tiles').classList.toggle('filtered',key!=='all');
      find('#rebuilt').hidden=!tiles.some(t=>!t.hidden&&!t.classList.contains('feature'));
      const count=tiles.filter(t=>!t.hidden).length;
      find('#count').textContent=count===1?'1 project shown':count+' projects shown';
    };
    if(!motion.matches && document.startViewTransition)document.startViewTransition(change);
    else change();
  });
  tiles.forEach(t=>t.onpointermove=e=>{
    if(motion.matches||e.pointerType==='touch')return;
    const r=t.getBoundingClientRect();
    t.style.setProperty('--x',(e.clientX-r.left)+'px');
    t.style.setProperty('--y',(e.clientY-r.top)+'px');
  });

  const sections=all('.home main > section:not(.printonly),.home footer');
  function blendSections(){
    for(const section of sections){
      const y=section.getBoundingClientRect().top;
      const visible=Math.max(0,1-Math.abs(2*y/innerHeight-1));
      const depth=Math.min(56,innerWidth*.05)*visible;
      section.style.setProperty('--blend',depth.toFixed(1)+'px');
    }
  }
  if(sections.length){
    blendSections();
    addEventListener('scroll',blendSections,{passive:true});
    addEventListener('resize',blendSections);
  }

  const progress=find('.progress');
  if(progress){
    const chapters=find('.chapters');
    function trackReading(){
      const box=chapters.getBoundingClientRect();
      const fraction=(innerHeight*.5-box.top)/box.height;
      progress.style.setProperty('--read',Math.min(1,Math.max(0,fraction)));
    }
    trackReading();
    addEventListener('scroll',trackReading,{passive:true});
    addEventListener('resize',trackReading);
  }
  if(window.gsap&&window.ScrollTrigger){
    const mm=gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)',()=>{
      for(const item of all('.display,.chapter h3')){
        gsap.from(item,{y:25,opacity:.84,duration:.52,ease:'power3.out',scrollTrigger:{trigger:item,start:'top 97%',once:true}});
      }
      for(const el of all('.counter')){
        const obj={number:0},value=+el.textContent;
        gsap.to(obj,{number:value,duration:.65,onUpdate:()=>el.textContent=Math.round(obj.number),onComplete:()=>el.textContent=value,scrollTrigger:{trigger:el,start:'top 92%',once:true}});
      }
    });
    mm.add('(min-width:901px) and (prefers-reduced-motion:no-preference)',()=>{
      for(const el of all('.chapter .pill')){
        el.onpointermove=e=>{
          if(motion.matches||e.pointerType==='touch')return;
          const r=el.getBoundingClientRect();
          el.style.translate=(e.clientX-r.left-r.width/2)*.1+'px '+(e.clientY-r.top-r.height/2)*.18+'px';
        };
        el.onpointerleave=()=>el.style.translate='';
      }
    });
  }
  if(location.hash==='#record'&&find('#record')) find('#record').open=true;
  all('a[href="#record"]').forEach(a=>a.onclick=()=>find('#record').open=true);

  // The two orders model the lab schedule. All money is counted in cents.
  const lab=find('.lab');
  if(!lab)return;
  const modes=all('.modes button'),lanes=all('.lanes div'),run=find('.run');
  const step=find('.step');
  find('.controls').hidden=run.hidden=false;
  const invoice=50000, amount=30000, money=cents=>'$'+(cents/100).toFixed(0);
  let timer, frames, locked=false;
  function setLane(index,label,done){
    lanes[index].querySelector('span').textContent=label;
    lanes[index].style.setProperty('--done',done+'%');
  }
  function total(paid,label){
    find('.meter').style.setProperty('--cut',(100-paid/(2*amount)*100)+'%');
    find('.outcome strong').textContent=money(paid);
    find('.outcome span').textContent=label;
  }
  function* schedule(lock){
    const explain=text=>find('.reason').textContent=text;
    let paid=0;
    const firstRead=invoice-paid;
    let secondRead=lock?null:invoice-paid;
    total(paid,'Reading balance');
    setLane(0,'Read '+money(firstRead),35);setLane(1,lock?'Waiting':'Read '+money(secondRead),lock?0:35);
    explain(lock?'Clerk A locks the invoice. Clerk B waits.':'In this example, both clerks read $500 due before either writes.');
    yield;
    if(firstRead>=amount)paid+=amount;
    total(paid,money(invoice-paid)+' due');
    setLane(0,'Paid '+money(amount),100);
    if(lock)secondRead=invoice-paid;
    setLane(1,'Read '+money(secondRead),65);
    explain(lock?'Clerk A commits. Clerk B reads the new balance.':'Clerk B still has the old $500 balance.');
    yield;
    const approved=secondRead>=amount;
    if(approved)paid+=amount;
    setLane(1,approved?'Paid '+money(amount):'Refused',100);
    total(paid,paid>invoice?money(paid-invoice)+' overpaid':money(invoice-paid)+' due');
    explain(approved?'Both $300 payments went through using the same balance.':'The second $300 payment exceeds the $200 left to pay.');
  }
  function advance(auto){
    clearTimeout(timer);
    if(!frames)frames=schedule(locked);
    const {done}=frames.next();
    step.textContent=done?'Step through':'Next step';
    if(done)frames=null;
    else if(auto){
      if(motion.matches)advance(true);
      else timer=setTimeout(()=>advance(true),660);
    }
  }
  function play(lock){
    locked=lock;
    modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(Boolean(i)===lock)));
    run.textContent=lock?'Replay without lock':'Replay with lock';
    lab.classList.toggle('safe',lock);
    frames=schedule(lock);
    advance(true);
  }
  step.onclick=()=>advance(false);
  modes.forEach((b,i)=>b.onclick=()=>play(Boolean(i)));
  run.onclick=()=>play(!locked);
})();
