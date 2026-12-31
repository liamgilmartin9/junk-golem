/* drawing */
let cw=0,ch=0,dpr=1;
function resize(){const r=cv.getBoundingClientRect();dpr=Math.min(2,devicePixelRatio||1);cw=r.width;ch=r.height;cv.width=Math.round(cw*dpr);cv.height=Math.round(ch*dpr)}
const ro=new ResizeObserver(resize);ro.observe(cv);

function drawJunk(j){
  cx.save();cx.translate(j.x,j.y);cx.rotate(j.rot);
  const t=j.type;
  if(t==='can'){cx.fillStyle='#9aa3a6';cx.fillRect(-5,-8,10,16);cx.fillStyle='#c4683a';cx.fillRect(-5,-3,10,5);cx.fillStyle='#6d7477';cx.fillRect(-5,-8,10,2)}
  else if(t==='box'){cx.fillStyle='#b48a55';cx.fillRect(-12,-12,24,24);cx.strokeStyle='#7d5c33';cx.lineWidth=2;cx.strokeRect(-12,-12,24,24);cx.beginPath();cx.moveTo(-12,0);cx.lineTo(12,0);cx.stroke()}
  else if(t==='tire'){cx.strokeStyle='#26221f';cx.lineWidth=7;cx.beginPath();cx.arc(0,0,11,0,6.28);cx.stroke();cx.strokeStyle='#4a4440';cx.lineWidth=2;cx.beginPath();cx.arc(0,0,11,0,6.28);cx.stroke()}
  else if(t==='bike'){cx.strokeStyle='#3d3d3d';cx.lineWidth=3;cx.beginPath();cx.arc(-10,4,7,0,6.28);cx.moveTo(17,4);cx.arc(10,4,7,0,6.28);cx.stroke();cx.strokeStyle='#c4683a';cx.beginPath();cx.moveTo(-10,4);cx.lineTo(-2,-6);cx.lineTo(10,4);cx.moveTo(-2,-6);cx.lineTo(8,-6);cx.lineTo(10,4);cx.stroke()}
  else if(t==='car'){cx.fillStyle='#a35a34';rr(-28,-15,56,30,7);cx.fill();cx.fillStyle='#7f8f94';rr(-12,-11,22,22,4);cx.fill();cx.fillStyle='#6b3a22';cx.fillRect(14,-13,8,26);cx.fillStyle='#1f1c1a';cx.fillRect(-22,-18,9,4);cx.fillRect(10,-18,9,4);cx.fillRect(-22,14,9,4);cx.fillRect(10,14,9,4)}
  else{cx.fillStyle='#6f6253';cx.beginPath();for(let i=0;i<9;i++){const a=i/9*6.28,r=34+((i*37)%11);i?cx.lineTo(Math.cos(a)*r,Math.sin(a)*r):cx.moveTo(Math.cos(a)*r,Math.sin(a)*r)}cx.closePath();cx.fill();cx.fillStyle='#8d7d69';cx.fillRect(-14,-10,16,10);cx.fillStyle='#a35a34';cx.fillRect(4,2,14,9);cx.fillStyle='#5a5047';cx.beginPath();cx.arc(-6,12,7,0,6.28);cx.fill()}
  cx.restore();
}
function rr(x,y,w,h,r){cx.beginPath();cx.moveTo(x+r,y);cx.arcTo(x+w,y,x+w,y+h,r);cx.arcTo(x+w,y+h,x,y+h,r);cx.arcTo(x,y+h,x,y,r);cx.arcTo(x,y,x+w,y,r);cx.closePath()}

function drawBot(x,y,a,s,main){
  cx.save();cx.translate(x,y);cx.rotate(a);cx.scale(s,s);
  cx.fillStyle='#2b2a28';cx.fillRect(-14,-19,26,7);cx.fillRect(-14,12,26,7);
  cx.strokeStyle='#8d9599';cx.lineWidth=5;cx.beginPath();cx.arc(10,0,11,-1.2,1.2);cx.stroke();
  cx.fillStyle=main?'#f2b632':'#7fd0c8';cx.beginPath();cx.arc(0,0,14,0,6.28);cx.fill();
  cx.strokeStyle='#5c4510';cx.lineWidth=2;cx.stroke();
  cx.fillStyle='#fff8d8';cx.beginPath();cx.arc(6,0,4.5,0,6.28);cx.fill();
  cx.fillStyle='#3b3a36';cx.beginPath();cx.arc(-5,0,3,0,6.28);cx.fill();
  cx.restore();
}

function draw(){
  const {save:S,golem:p,helpers:hs,junk,cleared,time}=G;
  cx.setTransform(dpr,0,0,dpr,0,0);
  const zm=Math.max(.7,Math.min(1.25,ch/560));
  const vw=cw/zm,vh=ch/zm;
  const camX=Math.max(0,Math.min(W-vw,p.x-vw/2)),camY=vh>=H?(H-vh)/2:Math.max(0,Math.min(H-vh,p.y-vh/2));
  cx.fillStyle='#2a2018';cx.fillRect(0,0,cw,ch);
  cx.save();cx.scale(zm,zm);cx.translate(-camX,-camY);

  for(let z=0;z<ZONES.length;z++){cx.fillStyle=mix(frac(z));cx.fillRect(z*ZW,0,ZW,H)}
  cx.strokeStyle='#00000030';cx.lineWidth=3;cx.setLineDash([10,10]);
  for(let z=1;z<ZONES.length;z++){cx.beginPath();cx.moveTo(z*ZW,0);cx.lineTo(z*ZW,H);cx.stroke()}
  cx.setLineDash([]);

  for(const d of deco){
    const f=frac(d.z);if(f<d.th)continue;
    if(d.k===0){cx.strokeStyle='#3f8f36';cx.lineWidth=2;cx.beginPath();cx.moveTo(d.x-4,d.y);cx.lineTo(d.x-1,d.y-8);cx.moveTo(d.x,d.y);cx.lineTo(d.x+2,d.y-9);cx.moveTo(d.x+4,d.y);cx.lineTo(d.x+5,d.y-6);cx.stroke()}
    else if(d.k===1){cx.fillStyle=d.c;for(let i=0;i<5;i++){const a=i*1.257;cx.beginPath();cx.arc(d.x+Math.cos(a)*3.5,d.y+Math.sin(a)*3.5,2.6,0,6.28);cx.fill()}cx.fillStyle='#f2b632';cx.beginPath();cx.arc(d.x,d.y,2,0,6.28);cx.fill()}
    else{cx.fillStyle='#00000025';cx.beginPath();cx.ellipse(d.x+4,d.y+6,16*d.s,8*d.s,0,0,6.28);cx.fill();cx.fillStyle='#2f7a32';cx.beginPath();cx.arc(d.x,d.y,15*d.s,0,6.28);cx.fill();cx.fillStyle='#45a046';cx.beginPath();cx.arc(d.x-4*d.s,d.y-4*d.s,9*d.s,0,6.28);cx.fill()}
  }

  cx.font='800 22px "Baloo 2",sans-serif';cx.textAlign='center';
  for(let z=0;z<ZONES.length;z++){cx.fillStyle='#00000055';cx.fillText(ZONES[z].name+(cleared[z]?'  (clean)':''),z*ZW+ZW/2,34)}

  cx.fillStyle='#7c7a70';cx.beginPath();cx.arc(BASE.x,BASE.y,66,0,6.28);cx.fill();
  cx.strokeStyle='#f2b632';cx.lineWidth=4;cx.setLineDash([12,8]);cx.stroke();cx.setLineDash([]);
  cx.fillStyle='#4d5a52';rr(BASE.x-26,BASE.y-30,52,44,8);cx.fill();
  cx.fillStyle='#f2b632';for(let i=0;i<4;i++)cx.fillRect(BASE.x-22+i*12,BASE.y-26,6,8);
  cx.fillStyle='#2a2f2b';cx.fillRect(BASE.x-16,BASE.y-12,32,18);
  cx.fillStyle='#fff';cx.font='700 13px "Baloo 2",sans-serif';cx.fillText('SQUISH',BASE.x,BASE.y+32);

  for(let i=0;i<S.wind;i++){const m=MILLS[i];cx.fillStyle='#d9d4c3';cx.fillRect(m.x-3,m.y-2,6,30);cx.save();cx.translate(m.x,m.y);cx.rotate(time*3+i);cx.fillStyle='#f6f0e1';for(let k=0;k<3;k++){cx.rotate(2.094);cx.beginPath();cx.ellipse(0,-14,4,14,0,0,6.28);cx.fill()}cx.restore();cx.fillStyle='#c4683a';cx.beginPath();cx.arc(m.x,m.y,4,0,6.28);cx.fill()}

  const L=camX-60,Rr=camX+vw+60,Tt=camY-60,B=camY+vh+60;
  for(const j of junk)if(j.alive&&j.x>L&&j.x<Rr&&j.y>Tt&&j.y<B)drawJunk(j);

  for(const h of hs){drawBot(h.x,h.y,h.a,.6,0);if(h.carry){cx.fillStyle='#c9b79a';cx.fillRect(h.x-4,h.y-16,8,6)}}

  if(S.magnet){cx.strokeStyle='#9ad7ff44';cx.lineWidth=2;cx.beginPath();cx.arc(p.x,p.y,70+Math.sin(time*4)*4,0,6.28);cx.stroke()}
  drawBot(p.x,p.y,p.a,1,1);
  const fill=S.slots/cap();cx.fillStyle='#00000066';cx.fillRect(p.x-18,p.y-30,36,6);cx.fillStyle=fill>=1?'#ff7a5a':'#f2b632';cx.fillRect(p.x-18,p.y-30,36*Math.min(1,fill),6);

  for(const q of parts){cx.globalAlpha=Math.max(0,q.life);cx.fillStyle=q.c;cx.fillRect(q.x-q.s/2,q.y-q.s/2,q.s,q.s)}
  cx.globalAlpha=1;
  cx.font='800 17px "Baloo 2",sans-serif';
  for(const t of texts){cx.globalAlpha=Math.max(0,Math.min(1,t.life));cx.fillStyle='#000a';cx.fillText(t.txt,t.x+1,t.y+1);cx.fillStyle=t.c;cx.fillText(t.txt,t.x,t.y)}
  cx.globalAlpha=1;
  cx.restore();

  if(S.cargo>0&&Math.hypot(p.x-BASE.x,p.y-BASE.y)>vw*.5){
    const a=Math.atan2(BASE.y-p.y,BASE.x-p.x),px=(p.x-camX)*zm,py=(p.y-camY)*zm;
    const ax=Math.max(24,Math.min(cw-24,px+Math.cos(a)*90)),ay=Math.max(24,Math.min(ch-24,py+Math.sin(a)*90));
    cx.save();cx.translate(ax,ay);cx.rotate(a);cx.fillStyle='#f2b632';cx.beginPath();cx.moveTo(12,0);cx.lineTo(-8,-9);cx.lineTo(-8,9);cx.closePath();cx.fill();cx.restore();
  }

  if(joy){cx.strokeStyle='#ffffff55';cx.lineWidth=3;cx.beginPath();cx.arc(joy.ox,joy.oy,FEEL.joystickRadius,0,6.28);cx.stroke();cx.fillStyle='#ffffff66';cx.beginPath();cx.arc(joy.ox+joy.move.x*FEEL.joystickRadius,joy.oy+joy.move.y*FEEL.joystickRadius,20,0,6.28);cx.fill()}

  if(rain>0){cx.strokeStyle='rgba(170,210,255,'+Math.min(.6,rain/3)+')';cx.lineWidth=1.5;cx.beginPath();for(let i=0;i<120;i++){const x=(i*97+time*60)%cw,y=(i*53+time*700)%ch;cx.moveTo(x,y);cx.lineTo(x-4,y+14)}cx.stroke()}
}
