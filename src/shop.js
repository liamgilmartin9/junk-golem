/* shop */
/* names and costs come from data/upgrades.json */
const items=[
  {g:'Your gear (you keep it on every planet)'},
  {id:'scoop',desc:l=>l<topLevel(DATA,'scoop')?'Sweep wider and faster, and pick up '+TIERNAME[l+1]+(REGIONS.find(r=>r.needsScoop===l+1)?', and opens '+REGIONS.find(r=>r.needsScoop===l+1).name:''):'Picks up everything'},
  {id:'belly',desc:l=>l<topLevel(DATA,'belly')?'Carry '+UP.belly.capacity[l+1]+' space instead of '+cap()+', and crunch bigger cubes':'Carries '+cap()},
  {id:'wheels',desc:()=>'Walk faster, so trips take less time'},
  {id:'squish',desc:l=>l<topLevel(DATA,'squish')?'Every load makes '+UP.squish.multiplier[l+1]+' times its worth, not '+UP.squish.multiplier[l]:'Every load makes '+UP.squish.multiplier[l]+' times its worth'},
  {g:'Your Junk Golem (comes along to every planet)'},
  {id:'golemTier',desc:l=>{const next=UP.golemTier.tier[l+1];return next===undefined?'Fetches '+TIERNAME.slice(0,UP.golemTier.tier[l]+1).join(', '):'Also fetches '+TIERNAME[next]+(G.save.scoop<next?', once your Scoop can lift them':'')}},
  {id:'golemCarry',desc:l=>l<topLevel(DATA,'golemCarry')?'Carries '+UP.golemCarry.pieces[l+1]+' pieces instead of '+UP.golemCarry.pieces[l]:'Carries '+UP.golemCarry.pieces[l]+' pieces'},
  {id:'golemSpeed',desc:l=>l<topLevel(DATA,'golemSpeed')?'Hauls junk home '+Math.round(100*UP.golemSpeed.speed[l+1]/UP.golemSpeed.speed[l]-100)+'% faster':'Hauls as fast as it can'},
  {g:'Rusty only (builds up the planet)'},
  {id:'wind',desc:()=>'Free cubes over time'+(unlocked()?', and '+AUTO.shopWindmillMakes+' power for machines':', and a windmill goes up')},
  {id:'magnet',desc:()=>'Pulls nearby metal junk to you'},
  {g:'Looks'},
  {make:'astronaut',name:'Your astronaut',button:'Change'},
  {make:'golem',name:'Your Junk Golem',button:'Restyle'}
];
function renderShop(){
  $('rows').innerHTML=items.map(it=>{
    if(it.g)return'<h3>'+it.g+'</h3>';
    if(it.make){const home=nearBase(DATA,G);return'<div class="row"><div class="t"><div class="n">'+it.name+'</div><div class="d">'+(home?(it.make==='golem'?'Body, paint, eyes, and something on top. Free.':'Species, body, suit, helmet and backpack. Free.'):'Go to your base to change this')+'</div></div><button type="button" data-make="'+it.make+'"'+(home?'':' disabled')+'>'+it.button+'</button></div>'}
    const l=upgradeLevel(G.save,it.id),max=topLevel(DATA,it.id),c=upgradeCost(DATA,G.save,it.id);
    const pips='<span class="pips">'+Array.from({length:max},(_,i)=>'<i class="'+(i<l?'f':'')+'"></i>').join('')+'</span>';
    const enough=canBuy(DATA,G.save,it.id),first=enough&&saveUpFor(DATA,G,it.id),ok=enough&&!first;
    return'<div class="row"><div class="t"><div class="n">'+UP[it.id].name+pips+'</div><div class="d">'+(first?'Save up for '+UP[first].name+' first. It opens new junk.':it.desc(l))+'</div></div><button type="button" data-id="'+it.id+'"'+(ok?'':' disabled')+'>'+(c===null?'Maxed':c+' cubes')+'</button></div>';
  }).join('');
}
$('rows').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const {id,make}=b.dataset;
  if(make){if(nearBase(DATA,G)){$('shop').classList.remove('on');openCreator(make)}return}
  const bought=buyUpgrade(DATA,G,id),could=unlocked();if(!bought)return;
  G=bought;toast(unlocked()&&!could?'You can build machines now! Press Build':UP[id].name+' upgraded!');showFactoryButtons();hud();renderShop();save();
});
$('shopBtn').onclick=()=>{renderShop();$('shop').classList.add('on')};
$('closeShop').onclick=()=>$('shop').classList.remove('on');
$('shop').addEventListener('click',e=>{if(e.target.id==='shop')$('shop').classList.remove('on')});
let resetArm=0;
$('reset').onclick=()=>{
  if(!resetArm){resetArm=1;$('reset').textContent='Tap again to start over';setTimeout(()=>{resetArm=0;$('reset').textContent='Start over'},FEEL.startOverConfirmSeconds*1000);return}
  keepBackup('starting over');closeBuild();
  const {zoom}=G.save;G=startOver(DATA,G);G={...G,save:{...G.save,zoom}};lookAhead(); // the zoom is how you like to play, not progress
  resetPatches();showFactoryButtons();hud();renderShop();save();$('shop').classList.remove('on');toast('Fresh start on Rusty');creatorIfNew();resetArm=0;$('reset').textContent='Start over';
};
$('go').onclick=()=>{G={...G,save:{...G.save,seen:1}};$('intro').classList.remove('on');save()};
$('keep').onclick=()=>$('win').classList.remove('on');
