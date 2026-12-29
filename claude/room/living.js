// AI가 그린 부위별 도형을 낮은 해상도로 한 번만 칠하고, 움직임은 기기에서 합성한다.
(() => {
  const {parse,layers,raster}=globalThis.ChewRender;
  const blank=[0,'egg','알'];
  let prior;
  const el=id=>document.getElementById(id);
  const portrait=el('portrait'), old=el('pet'), scene=el('meadow'), badge=el('identity');
  const effects=el('evolution'), fx=effects.getContext('2d');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const TAU=2*Math.PI;
  let outfit;
  const wardrobe=el('wear')?.getContext('2d');
  let visible, current, previous, idle, frame, timeout, waiting, animating=false;

  // 몸통과 각 부위가 맞닿는 쪽을 중심으로 움직인다. 큰 날개나 갓은 끝이 덜 흔들리게 한다.
  function pivot(ctx,part,body,angle) {
    const x=Math.round((part.x+body.x)/2), y=Math.round((part.y+body.y)/2);
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.translate(-x,-y);
  }

  function show(form) {
    clearInterval(idle);
    visible=form;
    const {art,level:[at,file,label]}=form;
    old.hidden=!!art;
    portrait.hidden=!art;
    if (!art) {
      old.src=file+'.gif';
      old.alt=at?'츄 · '+label:'츄의 알';
      return;
    }
    portrait.setAttribute('aria-label',label+' · '+art.title);
    const paints=Object.fromEntries(layers.map(key=>[key,raster(art[key],art.colors)]));
    const body=paints.body??{x:32,y:32};
    const floating=!paints.feet;
    const ctx=portrait.getContext('2d');
    ctx.imageSmoothingEnabled=false;
    function tick(){
      if(document.hidden&&!animating)return;
      const t=reduce.matches?0:performance.now()/1000;
      const breath=floating?Math.round(2*Math.sin(t*2)):Math.round(Math.sin(t*2.6));
      const sway=Math.sin(3*t);
      ctx.clearRect(0,0,64,64);
      for(const key of layers){
        const part=paints[key];
        if(!part)continue;
        ctx.save();
        if(floating)ctx.translate(Math.round(Math.sin(t*1.2)),0);
        if(key!=='feet')ctx.translate(0,breath);
        if(key==='tail'){
          pivot(ctx,part,body,sway*(part.height > 25 ? .04 : .095));
        }else if(key==='ears'){
          const flick=Math.max(0,Math.sin(t*2.3))**8;
          pivot(ctx,part,body,.05*flick);
        }else if(key==='eyes'&&t%4.7>4.52){
          const height=Math.max(1,Math.round(part.height*.2));
          ctx.drawImage(part.sheet,0,part.top,64,part.height,0,Math.round(part.y-height/2),64,height);
          ctx.restore();
          continue;
        }else if(key==='spark'){
          ctx.translate(0,Math.round(2*Math.cos(t*3.3)));ctx.globalAlpha=.72+.28*Math.cos(t*4);
        }else if(key==='charm'&&scene.classList.contains('evolving')){
          ctx.translate(0,-1);
        }
        ctx.drawImage(part.sheet,0,0);
        ctx.restore();
      }
      if(outfit){
        ctx.save();
        ctx.translate(floating?Math.round(Math.sin(t*1.2)):0,breath);
        globalThis.ChewWear.paint(ctx,outfit,body,paints.eyes);
        ctx.restore();
      }
    }
    tick();
    idle=setInterval(tick,100);
  }

  function burst(from, to) {
    clearTimeout(timeout);cancelAnimationFrame(frame);
    if(document.hidden){waiting=()=>burst(from,to);return;}
    waiting=null;
    animating=true;
    if(visible?.key!==from.key)show(from);
    const start=performance.now();
    const length=reduce.matches?1050:3900;
    const tag=el('evolveNote');
    scene.classList.add('evolving');
    effects.hidden=tag.hidden=false;
    let revealed=false;
    tag.textContent='✧ '+(from.level[0]?'츄가 자라고 있어요':'알이 깨어나요')+' ✧';
    const colors=['#fffceb','#ffdb68','#9cfaff','#ffd3f2','#ffffff'];
    const dot=(x,y,s,c)=>{
      x=Math.round(x);y=Math.round(y);
      fx.fillStyle=c;fx.fillRect(x-s,y,2*s+1,1);fx.fillRect(x,y-s,1,2*s+1);
      if(s>1){fx.fillStyle='#fff';fx.fillRect(x-1,y-1,3,3);}
    };
    function step(now){
      const t=Math.min(1,(now-start)/length);
      const k=Math.max(0,(t-.45)/.55);
      const power=Math.sin(Math.PI*Math.min(1,t/.9))**3;
      const actor=portrait.hidden?old:portrait;
      fx.clearRect(0,0,180,128);
      if(!reduce.matches) {
        fx.fillStyle='rgba(48,18,96,'+(power*.65)+')';fx.fillRect(0,0,180,128);
        for(let i=0;i<36;i++){
          const a=i*2.4+t*3, d=(i*7%19);
          const r=k?7+Math.sqrt(k)*(56+3*d):12+(1-t/.45)*(36+2*d);
          const x=90+Math.cos(a)*r, y=65+Math.sin(a)*r*.79-k*13;
          fx.globalAlpha=Math.min(1,t*7,Math.max(0,(1-t)*4));
          dot(x,y,1+Math.round(2*Math.abs(Math.sin(i+t*9))),colors[i%5]);
        }
        fx.globalAlpha=1;
        const flash=Math.max(0,1-Math.abs(t-.45)*9);
        if(flash>0){
          const glow=fx.createRadialGradient(90,67,24,90,67,103);
          glow.addColorStop(0,'rgba(255,255,245,'+flash+')');
          glow.addColorStop(1,'rgba(255,234,170,0)');
          fx.fillStyle=glow;fx.fillRect(0,0,180,128);
        }
        if(k>0&&k<.5){
          fx.strokeStyle='rgba(255,248,193,'+(1-k*2)+')';fx.lineWidth=2.5;
          fx.beginPath();fx.arc(90,64,20+160*k,0,TAU);fx.stroke();
        }
        const hold=Math.max(0,1-Math.abs(t-.45)*4.6);
        actor.style.filter='brightness('+(1+hold*5)+') drop-shadow(0 0 '+Math.round(12*power)+'px #fffac3)';
        actor.style.transform='translateY('+(-power*10)+'px) scale('+(1-.18*hold+.14*Math.sin(k*Math.PI*3)*Math.pow(1-k,2))+')';
      }
      if(!revealed&&t>=.45){
        revealed=true;
        actor.style.transform=actor.style.filter='';
        show(to);
        tag.textContent='✦ '+to.level[2]+' · '+(to.art?.title||'츄')+' ✦';
      }
      if(t<1)frame=requestAnimationFrame(step);
      else{
        for(const item of [old,portrait])item.style.filter=item.style.transform='';
        effects.hidden=tag.hidden=true;
        scene.classList.remove('evolving');
        animating=false;
      }
    }
    frame=requestAnimationFrame(step);
  }

  function formFor(stage,art,shell){
    if(!stage[0] && shell) return {level:stage,art:shell,key:"egg-"+JSON.stringify(shell)};
    return {level:stage,art,key:stage[0]+'-'+(art?JSON.stringify(art):'기본')};
  }
  function present(pet,look){
    outfit=globalThis.ChewWear&&pet?.outfit;
    wardrobe?.clearRect(0,0,64,64);
    if(wardrobe&&outfit)globalThis.ChewWear.paint(wardrobe,outfit);
    const xp=pet?.xp||0;
    const stage=pet?.stage??blank;
    prior=formFor(pet?.prior??blank,null,pet?.shell);
    if(!pet){
      current=previous=undefined;badge.hidden=true;
      clearTimeout(timeout);cancelAnimationFrame(frame);
      el('evolveNote').hidden=effects.hidden=true;
      scene.classList.remove('evolving');
      animating=false;waiting=null;
      show(formFor(blank));
      return;
    }
    const drawing=look?.stage===stage[0] && look.status==='drawing';
    const failed=look?.stage===stage[0] && look.status==='failed';
    let art;
    try{if(look?.art && look.at<=xp)art=parse(look.art);}catch{}
    let next=formFor(art&&look.at<stage[0]?pet.prior:stage,art,pet.shell);
    if(drawing||failed){
      const fallback=art?formFor(pet.prior,art):prior;
      next=current && current.level[0]<=stage[0]?current:fallback;
    }
    badge.hidden=!stage[0];
    badge.disabled=drawing||failed;
    badge.textContent=drawing?'✧ 새 모습을 그리는 중':failed?'도안 생성 대기':('✦ '+(art?.title||stage[2]+' 츄')+' ↻');
    if(!stage[0]&&next.art){
      badge.hidden=false;badge.disabled=true;
      badge.textContent=next.art.rarity+' · '+next.art.title;
      badge.title='부화까지 '+pet.remaining+' XP';
    }else badge.title='진화 장면 다시 보기';
    if(next.key===current?.key)return;
    const before=current;
    current=next;
    if(!before||stage[0]<before.level[0]||!stage[0]){
      clearTimeout(timeout);cancelAnimationFrame(frame);animating=false;waiting=null;
      scene.classList.remove('evolving');el('evolveNote').hidden=effects.hidden=true;
      previous=undefined;
      if(look?.previous?.at<stage[0]){
        try { previous=formFor(pet.prior,parse(look.previous.art)); } catch {}
      }
      show(next);
      return;
    }
    previous=before;
    badge.hidden=false;
    clearTimeout(timeout);
    const overlapsMeal=pet.lastMeal?.xp===xp && before.level[0]<stage[0] && !art;
    function reveal(){
      if(!el('feast').hidden) timeout=setTimeout(reveal,150);
      else burst(before,next);
    }
    timeout=setTimeout(reveal,overlapsMeal?350:60);
  }
  badge.onclick=()=>{
    if(!current||animating||!el('feast').hidden||badge.disabled)return;
    burst(previous||prior,current);
  };
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&waiting)waiting();});
  globalThis.presentForm=present;
})();
