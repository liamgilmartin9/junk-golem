/* the Production screen: power, cubes per minute, and every machine and belt. Plus the buttons that come with building. */
const AUTO=DATA.automation;
/* what each `why` from statusOf in src/logic/factory.js means */
const WHY={
  digging:'Digging',moving:'Moving',squishing:'Squishing',power:'Making power',emptyBelt:'Empty',
  noPower:'No power',
  fullAhead:'Backed up: the way ahead is full',noEnd:'Backed up: this belt leads nowhere',noBelt:'Backed up: no belt in front of it',
  emptyPile:'Done: nothing left in reach',tooHeavy:'Starved: what is left needs a better tool',nothingComes:'Starved: no junk is coming',noInput:'Starved: no belt leads here',
};
const STATE_ICONS={
  backedUp:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 3h3v10H1zM5.5 3h3v10h-3zM10 3h2v10h-2zM13.5 1H16v14h-2.5z"/></svg>',
  starved:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 6h14l-2 8H3zM3.4 7.6l1.1 4.8h7l1.1-4.8zM7 1h2v3h-2z"/></svg>',
  off:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9 0 3 9h4l-1 7 7-10H8.5z"/></svg>',
};
const perMin=n=>n<9.95?String(Math.round(n*10)/10):shortNumber(Math.round(n));
const unlocked=()=>canBuild(DATA,G.save);
/* too much used: the grid can't come back yet */
const powerShort=()=>{const{makes,uses}=powerOf(DATA,G.save);return Math.max(0,uses-makes)};

/* The buttons under the game, and the warning when the power is out. */
function showFactoryButtons(){
  const on=unlocked();
  setClass('buildBtn','hidden',!on||!view3d);setClass('productionBtn','hidden',!on);document.body.classList.toggle('builds',on);
  const out=Boolean(G.save.tripped),short=powerShort();
  setClass('powerAlert','on',out);
  if(out)setText('powerAlert',short?'Power out: '+short+' too little':'Switch the power back on');
}
function switchPower(){
  const back=resetPower(DATA,G);if(!back)return;
  G=back;toast('Power is back on');hud();save();if(menuOpen())renderProduction();
}
$('powerAlert').onclick=()=>{if(powerShort())openProduction();else switchPower()};

function rowOf({kind,square,long,in:came,out,state,why},n){
  const{name}=AUTO.pieces[kind],where=REGIONS[regionAt(DATA,squarePlace(DATA,square))].name,bad=STATE_ICONS[state];
  const flow=kind==='extractor'?'<b>'+perMin(out)+'</b> out':'<b>'+perMin(came)+'</b> in, <b>'+perMin(out)+'</b> '+(kind==='compactor'?'cubes':'out');
  return'<div class="row line"><div class="t"><div class="n">'+name+' '+n+'</div><div class="d">'+where+(kind==='belt'?', '+long+' long':'')+'</div></div><div class="flow">'+flow+'<div class="state'+(bad?' bad':'')+'">'+(bad??'')+WHY[why]+'</div></div></div>';
}
function renderProduction(){
  const{makes,uses}=powerOf(DATA,G.save),cubes=cubesPerMinute(DATA,G),out=Boolean(G.save.tripped),short=powerShort();
  setText('madeByMachines',perMin(cubes.machines));setText('madeByHand',perMin(cubes.hand));setText('madeByWind',perMin(cubes.windmills));
  setText('powerText',uses+' used of '+makes+' made');
  $('powerBar').style.width=Math.min(100,makes?uses/makes*100:uses?100:0)+'%';
  setClass('powerBox','out',out);
  setText('powerWhy',out?short?'The power is out, so everything stands still. Remove a machine or build a windmill: '+short+' more is needed. Then switch it back on.':'There is enough power again. Switch it back on.'
    :uses===makes&&uses?'All of it is in use. One more machine trips the power.':'Every machine uses power all the time. Use more than you make, and everything stops.');
  setClass('resetPower','hidden',!out);$('resetPower').disabled=short>0;
  const count={};
  $('lines').innerHTML=productionLines(DATA,G).map(line=>rowOf(line,count[line.kind]=(count[line.kind]??0)+1)).join('')||'<p>Nothing built yet. Press Build, put an extractor on a big pile, and lead a belt from it to a compactor. Windmills power them.</p>';
}
function openProduction(){renderProduction();$('production').classList.add('on')}
function closeProduction(){$('production').classList.remove('on')}
$('resetPower').onclick=switchPower;
$('productionBtn').onclick=openProduction;
$('closeProduction').onclick=closeProduction;
$('production').addEventListener('click',e=>{if(e.target.id==='production')closeProduction()});
let productionWait=0;
function keepProductionFresh(dt){productionWait-=dt;if(productionWait<=0){productionWait=.5;showFactoryButtons();if($('production').classList.contains('on'))renderProduction()}}
