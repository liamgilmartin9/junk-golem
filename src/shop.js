/* shop */
/* names and costs come from data/upgrades.json */
const next=(id,l,say,top)=>l<topLevel(DATA,id)?say(powerOfUpgrade(DATA,G.save,id,l),powerOfUpgrade(DATA,G.save,id,l+1)):top(powerOfUpgrade(DATA,G.save,id,l));
const times=n=>'×'+(n<100?Math.round(n*10)/10:shortNumber(n));
const items=[
  {g:'Your gear (you keep it on every planet)'},
  {id:'scoop',desc:l=>{
    const tier=toolFor(l+1),opens=REGIONS.find(r=>r.needsScoop===l+1);
    return next('scoop',l,(a,b)=>'Every bite takes '+shortNumber(b)+' junk, not '+shortNumber(a),a=>'Every bite takes '+shortNumber(a)+' junk')+(tier>toolFor(l)?'. New tool: '+TOOLS[tier].name+(opens?', opens '+opens.name:''):'');
  }},
  {id:'belly',desc:l=>next('belly',l,(a,b)=>'Crunches '+shortNumber(b)+' junk into a cube, not '+shortNumber(a),a=>'Crunches '+shortNumber(a)+' junk into a cube')},
  {id:'squish',desc:l=>next('squish',l,(a,b)=>'Junk sells for '+times(b)+' its worth, not '+times(a),a=>'Junk sells for '+times(a)+' its worth')},
  {id:'wheels',desc:l=>next('wheels',l,(a,b)=>'Walk '+Math.round(100*b/a-100)+'% faster',()=>'As fast as they go')},
  {g:'Your Junk Golem (comes along to every planet)'},
  {id:'golem',desc:l=>next('golem',l,(a,b)=>'Hauls '+shortNumber(b)+' junk, not '+shortNumber(a)+', and a bit faster',a=>'Hauls '+shortNumber(a)+' junk')},
  {g:'Your vehicles'},
  ...Object.keys(DATA.vehicles.kinds).map(id=>({garage:id})),
  {g:'Rusty only (builds up the planet)'},
  {id:'wind',desc:()=>'Free cubes over time'+(unlocked()?', and '+AUTO.shopWindmillMakes+' power for machines':', and a windmill goes up')},
  {id:'magnet',desc:()=>'Pulls nearby metal junk to you'},
  {g:'Looks'},
  {make:'astronaut',name:'Your astronaut',button:'Change'},
  {make:'golem',name:'Your Junk Golem',button:'Restyle'}
];
function renderShop(){
  const {big,every}=UP.steps;
  $('rows').innerHTML=items.map(it=>{
    if(it.g)return'<h3>'+it.g+'</h3>';
    if(it.garage){const id=it.garage,all=partsFor(DATA,id).length,has=all-missingParts(DATA,G.save,id).length;return'<div class="row"><div class="t"><div class="n">'+DATA.vehicles.kinds[id].name+'</div><div class="d">'+(G.save.vehicles[id]?'Upgrade its '+Object.values(DATA.vehicles.kinds[id].tracks).map(t=>t.name.toLowerCase()).join(', '):has+' of '+all+' parts found. Build it at your Garage')+'</div></div><button type="button" data-garage="'+id+'">Garage</button></div>'}
    if(it.make){const home=nearBase(DATA,G);return'<div class="row"><div class="t"><div class="n">'+it.name+'</div><div class="d">'+(home?(it.make==='golem'?'Body, paint, eyes, and something on top. Free.':'Species, body, suit, helmet and backpack. Free.'):'Go to your base to change this')+'</div></div><button type="button" data-make="'+it.make+'"'+(home?'':' disabled')+'>'+it.button+'</button></div>'}
    const l=upgradeLevel(G.save,it.id),max=topLevel(DATA,it.id),c=upgradeCost(DATA,G.save,it.id),long=max>=every;
    // A long ladder shows the way to its next big jump, and a short one all its levels.
    const pips='<span class="pips">'+Array.from({length:long?every:max},(_,i)=>'<i class="'+(i<(long&&l<max?l%every:l)?'f':'')+(long&&i===every-1?' big':'')+'"></i>').join('')+'</span>';
    const enough=canBuy(DATA,G.save,it.id),first=enough&&saveUpFor(DATA,G,it.id),ok=enough&&!first,most=ok&&max>1?buyMax(DATA,G,it.id):null,jump=long&&c!==null&&isBigLevel(DATA,l+1)&&it.id!=='wheels';
    return'<div class="row"><div class="t"><div class="n">'+UP[it.id].name+' <small>'+l+'/'+max+'</small>'+pips+'</div><div class="d">'+(first?'Save up for '+UP[first].name+' first. It opens new junk.':(jump?'<b>Big jump, ×'+big+'!</b> ':'')+it.desc(l))+'</div>'+lookLine(it.id)+'</div><div class="buys"><button type="button" data-id="'+it.id+'"'+(ok?'':' disabled')+'>'+(c===null?'Maxed':shortNumber(c)+' cubes')+'</button>'
      +(max>1&&c!==null?'<button type="button" class="ghost" data-max="'+it.id+'"'+(most?.levels>1?'':' disabled')+'>Buy max'+(most?.levels>1?' +'+most.levels:'')+'</button>':'')+'</div></div>';
  }).join('');
}
/* Buys one level, or as many as there are cubes for. For the Shop and for the button on the main screen. */
function buy(id,all=false){
  const from=G.save[id],tier=toolNow(),game=all?buyMax(DATA,G,id).game:buyUpgrade(DATA,G,id);
  if(!game||game.save[id]===from)return false;
  G=game;const to=G.save[id],big=UP[id].levels>=UP.steps.every&&Math.floor(to/UP.steps.every)>Math.floor(from/UP.steps.every);
  if(toolNow()>tier){$('shop').classList.remove('on');showUnlock(tier,toolNow())}
  else if(big){toast(UP[id].name+': big jump, ×'+UP.steps.big+'!');bigSound();burst(G.player.at,'#f2b632',18)}
  else{toast(UP[id].name+' level '+to);buySound()}
  if(id==='scoop'&&toolNow()===tier&&toolHasPart(DATA,G.save)&&!toolHasPart(DATA,{scoop:from}))toast('A new part for your '+(tier?TOOLS[tier].name:'hands')+'!');
  newLookFar(id,from,to);showFactoryButtons();hud();renderShop();save();return true;
}
$('rows').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  const {garage,id,make,max}=b.dataset;
  if(garage){openGarage();return}
  if(make){if(nearBase(DATA,G)){$('shop').classList.remove('on');openCreator(make)}return}
  buy(id??max,Boolean(max));
});
$('shopBtn').onclick=()=>{$('shop').classList.add('on');renderShop()};
$('closeShop').onclick=()=>$('shop').classList.remove('on');
$('shop').addEventListener('click',e=>{if(e.target.id==='shop')$('shop').classList.remove('on')});
let resetArm=0;
$('reset').onclick=()=>{
  if(!resetArm){resetArm=1;$('reset').textContent='Tap again to start over';setTimeout(()=>{resetArm=0;$('reset').textContent='Start over'},FEEL.startOverConfirmSeconds*1000);return}
  keepBackup('starting over');closeBuild();
  const {zoom}=G.save;G=startOver(DATA,G);G={...G,save:{...G.save,zoom}};lookAhead();resetLooks(); // the zoom is how you like to play, not progress
  resetPatches();showFactoryButtons();hud();renderShop();save();$('shop').classList.remove('on');toast('Fresh start on Rusty');creatorIfNew();resetArm=0;$('reset').textContent='Start over';
};
$('go').onclick=()=>{G={...G,save:{...G.save,seen:1}};$('intro').classList.remove('on');save()};
$('keep').onclick=()=>$('win').classList.remove('on');
