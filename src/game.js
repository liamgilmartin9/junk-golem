function syncHelpers(){while(hs.length<S.helpers)hs.push({x:BASE.x,y:BASE.y,t:null,carry:0,a:0})}

/* game logic */
let rain=0,windAcc=0,saveAcc=0,lastZone=-1,time=0;
function take(j){j.alive=0;countZones();checkZone(j.zone)}
function checkZone(z){
  if(!cleared[z]&&zoneLeft[z]===0){
    cleared[z]=1;toast(ZONES[z].name+' is clean!');
    for(let i=0;i<6;i++)burst(z*ZW+ZW/2+(Math.random()-.5)*300,H/2+(Math.random()-.5)*400,'#9be36a',10);
    if(cleared.every(Boolean)&&!S.done){S.done=1;rain=FEEL.rainSeconds;setTimeout(()=>$('win').classList.add('on'),FEEL.winMessageDelaySeconds*1000)}
  }
  hud();
}

function update(dt){
  const {golem,helper}=BOTS,magnet=UP.magnet;
  time+=dt;
  let ix=0,iy=0;
  if(keys.arrowleft||keys.a)ix--;if(keys.arrowright||keys.d)ix++;if(keys.arrowup||keys.w)iy--;if(keys.arrowdown||keys.s)iy++;
  if(ix||iy){const m=Math.hypot(ix,iy);ix/=m;iy/=m}
  if(joy){ix=joy.dx;iy=joy.dy}
  const sp=UP.wheels.speed[S.wheels];
  if(ix||iy){p.x+=ix*sp*dt;p.y+=iy*sp*dt;const ta=Math.atan2(iy,ix);let da=ta-p.a;da=Math.atan2(Math.sin(da),Math.cos(da));p.a+=da*Math.min(1,dt*golem.turnSpeed)}
  p.x=Math.max(golem.bodyRadius,Math.min(W-golem.bodyRadius,p.x));p.y=Math.max(golem.bodyRadius,Math.min(H-golem.bodyRadius,p.y));

  const z=Math.min(ZONES.length-1,Math.floor(p.x/ZW));
  if(z!==lastZone){if(lastZone>=0)toast(ZONES[z].name);lastZone=z}

  const reach=golem.reach+(S.magnet?magnet.extraReach:0),near=Math.max(reach,magnet.range);
  for(const j of junk){
    if(!j.alive)continue;
    const t=T[j.type];let dx=j.x-p.x,dy=j.y-p.y,d=Math.hypot(dx,dy)||1;
    if(d>j.r+near)continue;
    const can=t.tier<=S.scoop,fits=S.slots+t.space<=cap();
    if(S.magnet&&t.metal&&can&&fits&&d<j.r+magnet.range&&d>j.r+reach-2){j.x-=dx/d*magnet.pullSpeed*dt;j.y-=dy/d*magnet.pullSpeed*dt;dx=j.x-p.x;dy=j.y-p.y;d=Math.hypot(dx,dy)||1}
    if(d<j.r+reach){
      if(can&&fits){S.cargo+=t.value;S.slots+=t.space;pop(j.x,j.y-10,'+'+t.value,'#ffe08a');burst(j.x,j.y,'#c9b79a',5);take(j)}
      else{
        if(!can)hint('Need a bigger scoop for '+TIERNAME[t.tier]);else hint('Belly full! Drive home to squish');
        if(d<j.r+golem.bodyRadius){p.x=j.x-dx/d*(j.r+golem.bodyRadius);p.y=j.y-dy/d*(j.r+golem.bodyRadius)}
      }
    }
  }

  if(Math.hypot(p.x-BASE.x,p.y-BASE.y)<BASE.squishRadius&&S.cargo>0){
    const g=Math.max(1,Math.round(S.cargo*mult()));S.cubes+=g;pop(BASE.x,BASE.y-50,'+'+g+' cubes','#f2b632');burst(BASE.x,BASE.y,'#f2b632',16);
    S.cargo=0;S.slots=0;hud();renderShop();
  }

  const hTier=Math.min(S.scoop,helper.maxTier);
  for(const h of hs){
    let tx,ty;
    if(h.carry){tx=BASE.x;ty=BASE.y}
    else{
      if(!h.t||!h.t.alive){
        let best=null,bd=1e9;
        for(const j of junk){if(!j.alive||T[j.type].tier>hTier||hs.some(o=>o!==h&&o.t===j))continue;const dd=Math.hypot(j.x-h.x,j.y-h.y);if(dd<bd){bd=dd;best=j}}
        h.t=best;
      }
      if(h.t){tx=h.t.x;ty=h.t.y}else{tx=BASE.x+Math.cos(time+hs.indexOf(h))*helper.waitingCircle;ty=BASE.y+Math.sin(time+hs.indexOf(h))*helper.waitingCircle}
    }
    const dx=tx-h.x,dy=ty-h.y,d=Math.hypot(dx,dy)||1;
    if(d>4){h.x+=dx/d*helper.speed*dt;h.y+=dy/d*helper.speed*dt;h.a=Math.atan2(dy,dx)}
    if(!h.carry&&h.t&&h.t.alive&&d<h.t.r+helper.reach){h.carry=T[h.t.type].value;burst(h.t.x,h.t.y,'#c9b79a',4);take(h.t);h.t=null}
    else if(h.carry&&Math.hypot(h.x-BASE.x,h.y-BASE.y)<helper.dropOffRadius){const g=Math.max(1,Math.round(h.carry*mult()));S.cubes+=g;pop(BASE.x+20,BASE.y-30,'+'+g,'#f2b632');h.carry=0;hud();renderShop()}
  }

  if(S.wind){windAcc+=dt*S.wind*UP.wind.cubesPerSecond;if(windAcc>=1){const n=Math.floor(windAcc);windAcc-=n;S.cubes+=n;hud();if(Math.random()<.3)renderShop()}}

  for(const q of parts){q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=.92;q.vy*=.92;q.life-=dt}
  for(let i=parts.length-1;i>=0;i--)if(parts[i].life<=0)parts.splice(i,1);
  for(const t of texts){t.y-=30*dt;t.life-=dt*.8}
  for(let i=texts.length-1;i>=0;i--)if(texts[i].life<=0)texts.splice(i,1);
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').classList.remove('on')}
  if(rain>0)rain-=dt;
  saveAcc+=dt;if(saveAcc>FEEL.autosaveSeconds){saveAcc=0;save()}
  $('dot').style.left=(p.x/W*100)+'%';
}
