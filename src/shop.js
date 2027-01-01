/* shop */
/* names and costs come from data/upgrades.json */
const items=[
  {g:'Your bot (keeps upgrades on every planet)'},
  {id:'scoop',desc:l=>l<topLevel(DATA,'scoop')?'Pick up '+TIERNAME[l+1]+(REGIONS.find(r=>r.needsScoop===l+1)?', and opens '+REGIONS.find(r=>r.needsScoop===l+1).name:''):'Picks up everything'},
  {id:'belly',desc:l=>l<topLevel(DATA,'belly')?'Carry '+UP.belly.capacity[l+1]+' space instead of '+cap():'Carries '+cap()},
  {id:'wheels',desc:()=>'Drive faster, fewer slow trips'},
  {id:'squish',desc:l=>l<topLevel(DATA,'squish')?'Every load makes '+UP.squish.multiplier[l+1]+' times its worth, not '+UP.squish.multiplier[l]:'Every load makes '+UP.squish.multiplier[l]+' times its worth'},
  {id:'helper',desc:()=>'Cleans small junk for you'},
  {g:'Rusty only (builds up the planet)'},
  {id:'wind',desc:()=>'Free cubes over time, and a windmill goes up'},
  {id:'magnet',desc:()=>'Pulls nearby metal junk to you'}
];
function renderShop(){
  $('rows').innerHTML=items.map(it=>{
    if(it.g)return'<h3>'+it.g+'</h3>';
    const l=upgradeLevel(G.save,it.id),max=topLevel(DATA,it.id),c=upgradeCost(DATA,G.save,it.id);
    const pips='<span class="pips">'+Array.from({length:max},(_,i)=>'<i class="'+(i<l?'f':'')+'"></i>').join('')+'</span>';
    const enough=canBuy(DATA,G.save,it.id),first=enough&&saveUpFor(DATA,G,it.id),ok=enough&&!first;
    return'<div class="row"><div class="t"><div class="n">'+UP[it.id].name+pips+'</div><div class="d">'+(first?'Save up for '+UP[first].name+' first. It opens new junk.':it.desc(l))+'</div></div><button type="button" data-id="'+it.id+'"'+(ok?'':' disabled')+'>'+(c===null?'Maxed':c+' cubes')+'</button></div>';
  }).join('');
}
$('rows').addEventListener('click',e=>{
  const b=e.target.closest('button[data-id]');if(!b)return;
  const id=b.dataset.id,bought=buyUpgrade(DATA,G,id);if(!bought)return;
  G=bought;toast(UP[id].name+' upgraded!');hud();renderShop();save();
});
$('shopBtn').onclick=()=>{renderShop();$('shop').classList.add('on')};
$('closeShop').onclick=()=>$('shop').classList.remove('on');
$('shop').addEventListener('click',e=>{if(e.target.id==='shop')$('shop').classList.remove('on')});
let resetArm=0;
$('reset').onclick=()=>{
  if(!resetArm){resetArm=1;$('reset').textContent='Tap again to start over';setTimeout(()=>{resetArm=0;$('reset').textContent='Start over'},FEEL.startOverConfirmSeconds*1000);return}
  keepBackup('starting over');
  const {zoom}=G.save;G=startOver(DATA,G);G={...G,save:{...G.save,zoom}};lookAhead(); // the zoom is how you like to play, not progress
  hud();renderShop();save();$('shop').classList.remove('on');toast('Fresh start on Rusty');resetArm=0;$('reset').textContent='Start over';
};
$('go').onclick=()=>{G={...G,save:{...G.save,seen:1}};$('intro').classList.remove('on');save()};
$('keep').onclick=()=>$('win').classList.remove('on');
