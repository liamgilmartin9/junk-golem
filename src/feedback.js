/* feedback */
const parts=[],texts=[];let toastT=0;const hintT={};
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('on');toastT=FEEL.messageSeconds}
function hint(msg){const now=performance.now();if(hintT[msg]&&now-hintT[msg]<FEEL.repeatHintAfterSeconds*1000)return;hintT[msg]=now;toast(msg)}
function pop(x,y,txt,c){texts.push({x,y,txt,c:c||'#fff',life:1})}
function burst(x,y,c,n){for(let i=0;i<n;i++){const a=Math.random()*6.28,s=40+Math.random()*120;parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.6+Math.random()*.5,c,s:3+Math.random()*4})}}

function hud(){
  $('cubes').textContent=S.cubes;$('cubes2').textContent=S.cubes;
  $('belly').textContent=S.slots+'/'+cap();
  $('pct').textContent=totalPct()+'%';
  const segs=$('map').children;
  for(let z=0;z<ZONES.length;z++){const f=frac(z);segs[z].style.background=mix(f)}
}
function mix(f){const a=[138,106,74],b=[100,178,76];return'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*f)).join(',')+')'}
