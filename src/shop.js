/* shop */
/* names and costs come from data/upgrades.json */
const items=[
  {g:'Your bot (keeps upgrades on every planet)'},
  {id:'scoop',lvl:()=>S.scoop,desc:()=>S.scoop<topLevel('scoop')?'Pick up '+TIERNAME[S.scoop+1]:'Picks up everything',buy:()=>S.scoop++},
  {id:'belly',lvl:()=>S.belly,desc:()=>S.belly<topLevel('belly')?'Carry '+UP.belly.capacity[S.belly+1]+' space instead of '+cap():'Carries '+cap(),buy:()=>S.belly++},
  {id:'wheels',lvl:()=>S.wheels,desc:()=>'Drive faster, fewer slow trips',buy:()=>S.wheels++},
  {id:'squish',lvl:()=>S.squish,desc:()=>'50% more cubes from every load',buy:()=>S.squish++},
  {id:'helper',lvl:()=>S.helpers,desc:()=>'Cleans small junk for you',buy:()=>{S.helpers++;syncHelpers()}},
  {g:'Rusty only (builds up the planet)'},
  {id:'wind',lvl:()=>S.wind,desc:()=>'Free cubes over time, and a windmill goes up',buy:()=>S.wind++},
  {id:'magnet',lvl:()=>S.magnet,desc:()=>'Pulls nearby metal junk to you',buy:()=>S.magnet=1}
].map(it=>it.g?it:{...it,name:UP[it.id].name,max:topLevel(it.id),cost:()=>UP[it.id].costs[it.lvl()]});
function renderShop(){
  $('rows').innerHTML=items.map(it=>{
    if(it.g)return'<h3>'+it.g+'</h3>';
    const l=it.lvl(),mx=l>=it.max,c=mx?0:it.cost();
    const pips='<span class="pips">'+Array.from({length:it.max},(_,i)=>'<i class="'+(i<l?'f':'')+'"></i>').join('')+'</span>';
    return'<div class="row"><div class="t"><div class="n">'+it.name+pips+'</div><div class="d">'+it.desc()+'</div></div><button type="button" data-id="'+it.id+'"'+(mx||S.cubes<c?' disabled':'')+'>'+(mx?'Maxed':c+' cubes')+'</button></div>';
  }).join('');
}
$('rows').addEventListener('click',e=>{
  const b=e.target.closest('button[data-id]');if(!b)return;
  const it=items.find(i=>i.id===b.dataset.id);if(!it||it.lvl()>=it.max)return;
  const c=it.cost();if(S.cubes<c)return;
  S.cubes-=c;it.buy();toast(it.name+' upgraded!');hud();renderShop();save();
});
$('shopBtn').onclick=()=>{renderShop();$('shop').classList.add('on')};
$('closeShop').onclick=()=>$('shop').classList.remove('on');
$('shop').addEventListener('click',e=>{if(e.target.id==='shop')$('shop').classList.remove('on')});
let resetArm=0;
$('reset').onclick=()=>{
  if(!resetArm){resetArm=1;$('reset').textContent='Tap again to start over';setTimeout(()=>{resetArm=0;$('reset').textContent='Start over'},FEEL.startOverConfirmSeconds*1000);return}
  keepBackup('starting over');
  junk.forEach(j=>j.alive=1);S=fresh();S.seen=1;p={x:S.px,y:S.py,a:0};hs=[];countZones();cleared=perZone();
  hud();renderShop();save();$('shop').classList.remove('on');toast('Fresh start on Rusty');resetArm=0;$('reset').textContent='Start over';
};
$('go').onclick=()=>{S.seen=1;$('intro').classList.remove('on');save()};
$('keep').onclick=()=>$('win').classList.remove('on');
