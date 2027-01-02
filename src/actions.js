/* The buttons that come up on the main screen when there is something to do: buy an upgrade, hand the load to the golem, and build a sell pad. On a PC they also have keys: Q, G and E. The buttons for vehicles are in garage-screen.js. */
let offered=null; // the upgrade on the buy button
/* the region whose sell pad can be built from here, or null */
function padHere(){const z=padToBuild(DATA,G);return z!==null&&atPadSpot(DATA,G,z)?z:null}
function showActions(){
  offered=menuOpen()?null:bestBuy(DATA,G);
  setClass('buyBtn','on',offered!==null);
  if(offered!==null){
    const level=G.save[offered]+1,tier=offered==='scoop'&&toolFor(level)>toolNow();
    setText('buyName',tier?'New: '+TOOLS[toolFor(level)].name:UP[offered].name+(topLevel(DATA,offered)>1?' '+level:''));setText('buyCost',shortNumber(upgradeCost(DATA,G.save,offered)));setClass('buyBtn','new',tier);
  }
  setClass('golemBtn','on',!handOverProblem(DATA,G));
  const z=padHere(),problem=z===null?null:padProblem(DATA,G,z);
  setClass('padBtn','on',z!==null);setClass('padBtn','later',nearestThing(DATA,G)?.kind!=='pad'); // E is for the nearest thing
  if(z!==null){setText('padCost',problem==='saveUp'?'Save up for Tool power':shortNumber(REGIONS[z].pad.cost)+' cubes');$('padBtn').disabled=Boolean(problem)}
}
function buyOffered(){if(offered!==null&&!menuOpen()&&!building)buy(offered)}
function giveToGolem(){if(!menuOpen()&&!building)play(handOver(DATA,G))}
function buildPadHere(){
  const z=menuOpen()||building?null:padHere(),next=z===null?null:buildPad(DATA,G,z);if(!next)return false;
  G=next;const {at}=padSpot(DATA,z);toast('Sell pad built! Step on it to sell');padSound();burst(at,'#f2b632',24);nudge(FEEL.shake.crunch);hud();save();return true;
}
/* These work for a second finger too, while the first one sweeps. */
for(const [id,act] of[['buyBtn',buyOffered],['golemBtn',giveToGolem],['padBtn',buildPadHere],['useBtn',useNearest],['exitBtn',useNearest],['callBtn',callLast],['resetBtn',resetRide],['home',swingHome]]){
  let finger=null;const b=$(id);
  b.addEventListener('pointerdown',e=>{e.preventDefault?.();finger=e.pointerId;b.setPointerCapture?.(e.pointerId)});
  b.addEventListener('pointerup',e=>{
    if(e.pointerId!==finger)return;finger=null;
    const r=b.getBoundingClientRect();if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)act();
  });
  b.addEventListener('pointercancel',()=>{finger=null});
  b.addEventListener('click',e=>{if(!e.detail)act()}); // from the keyboard
}

/* ---- the moment a new tool is unlocked ---- */
let unlocking=null; // {tier, age}
function showUnlock(from,to){
  const was=TOOLS[from],now=TOOLS[to],opens=REGIONS.find(r=>r.needsScoop===to*DATA.tools.levelsEach),{every}=UP.steps,before=toolPower(DATA,G.save,to*every-1);
  unlocking={tier:to,age:0};toolSound(to);nudge(FEEL.shake.patch);
  $('unlock').style.setProperty('--tool',now.color);setText('unlockName',now.name);setText('unlockTier','New tool, tier '+(to+1)+' of '+TOOLS.length);
  $('unlockStats').innerHTML=[['Junk a bite',shortNumber(before),shortNumber(toolPower(DATA,G.save,to*every))],['Width',was.degrees+'°',now.degrees+'°'],['Reach',was.range,now.range],['Bites a second',was.bites,now.bites]]
    .map(([name,a,b])=>'<div><span>'+name+'</span><i>'+a+'</i><b>'+b+'</b></div>').join('');
  setText('unlockOpens',opens?opens.name+' is open now!'+(opens===REGIONS[AUTO.unlockRegion]?' And you can build machines: press Build.':''):'');
  setClass('unlock','on',true);setClass('app','unlocking',true);
}
function keepUnlock(dt){if(!unlocking)return;unlocking.age+=dt;if(unlocking.age>FEEL.unlock.seconds){unlocking=null;setClass('unlock','on',false);setClass('app','unlocking',false)}}
