/* The Garage: a blueprint for every vehicle with its parts, building it, its upgrades, and its paint. Also getting in and out, calling and resetting. */
const VEHICLES=DATA.vehicles,KINDS=VEHICLES.kinds,PARTS_TO_FIND=VEHICLES.parts;
const vehicleName=id=>KINDS[id].name.toLowerCase();
/* One drawing for each part, and the frame that holds them together. Parts that are missing are dotted lines. */
const BLUEPRINTS={
  rover:{frame:'<path d="M22 50h112M34 50l8-16h30l8 16M78 50V22h6M96 50V36h34v14M130 50l12-4v-8h-20"/><path d="M42 34l10-20h22l6 20"/>',parts:{
    wheels:'<circle cx="40" cy="70" r="15"/><circle cx="40" cy="70" r="5"/><circle cx="122" cy="70" r="15"/><circle cx="122" cy="70" r="5"/>',
    engine:'<path d="M100 20h22v14h-22zM104 20v-6h5v6M113 20v-6h5v6M122 25h8v5h-8"/>',
    springs:'<path d="M40 54l5-3-10-3 10-3-10-3 5-3M122 54l5-3-10-3 10-3-10-3 5-3"/>',
  }},
};
const TRACK_TEXT={
  speed:(a,b)=>'Drives '+Math.round(100*b/a-100)+'% faster',
  cargo:(a,b)=>'While you drive, the bed adds '+Math.round(100*b)+'% room, not '+Math.round(100*a)+'%',
  power:(a,b)=>'The boost is '+times(Math.round(b*100)/100)+' as fast, not '+times(Math.round(a*100)/100),
};
function partRow(id){
  const part=PARTS_TO_FIND[id],has=G.save.parts.includes(id),left=patchesToGo(DATA,G,id),where=REGIONS[part.region].name;
  return'<li class="'+(has?'has':'')+'"><b>'+part.name+'</b> '+(has?'Found':'In '+where+'. Clear the pile that glints, or any '+left+' more patch'+(left===1?'':'es')+' there')+'</li>';
}
function renderGarage(){
  const word={parts:'Parts missing',far:'Build it at the Garage',saveUp:'Save up for Tool power'};
  $('garageRows').innerHTML=Object.entries(KINDS).map(([id,kind])=>{
    const own=G.save.vehicles[id],problem=vehicleProblem(DATA,G,id),{frame,parts:drawn}=BLUEPRINTS[id],home=nearBase(DATA,G)||atGarage(DATA,G);
    const plan='<svg class="plan" viewBox="0 0 164 92" role="img" aria-label="Blueprint of the '+vehicleName(id)+'"><g>'+frame+'</g>'+partsFor(DATA,id).map(part=>'<g class="'+(own||G.save.parts.includes(part)?'has':'missing')+'">'+drawn[part]+'</g>').join('')+'</svg>';
    const top='<div class="vehicle">'+plan+'<div><div class="n">'+kind.name+'</div><div class="d">'+kind.about+'</div></div></div>';
    if(!own)return top+'<ul class="found">'+partsFor(DATA,id).map(partRow).join('')+'</ul><div class="btns"><button type="button" data-build="'+id+'"'+(problem?' disabled':'')+'>'+(problem&&problem!=='cubes'?word[problem]+(problem==='far'?', '+shortNumber(kind.cost)+' cubes':''):'Build it, '+shortNumber(kind.cost)+' cubes')+'</button></div>';
    return top+Object.entries(kind.tracks).map(([track,{levels,name}])=>{
      const level=own[track],cost=trackCost(DATA,G.save,id,track),why=trackProblem(DATA,G,id,track),power=n=>trackPower(DATA,G.save,id,track,n),grows=cost!==null&&Math.floor(3*(level+1)/levels)>Math.floor(3*level/levels);
      return'<div class="row"><div class="t"><div class="n">'+name+' <small>'+level+'/'+levels+'</small></div><div class="d">'+(why==='saveUp'?'Save up for Tool power first. It opens new junk.':cost===null?'As good as it gets':(grows?'<b>New look!</b> ':'')+TRACK_TEXT[track](power(level),power(level+1)))+'</div></div><button type="button" data-vehicle="'+id+'" data-track="'+track+'"'+(why?' disabled':'')+'>'+(cost===null?'Maxed':shortNumber(cost)+' cubes')+'</button></div>';
    }).join('')+'<div class="row"><div class="t"><div class="n">Paint and extras</div><div class="d">'+(home?'Colors, a decal, and something on the hood. Free.':'Go to your base to change this')+'</div></div><button type="button" data-make="'+id+'"'+(home?'':' disabled')+'>Restyle</button></div>';
  }).join('');
}
function openGarage(){renderGarage();setText('cubes3',shortNumber(G.save.cubes));$('shop').classList.remove('on');$('garage').classList.add('on')}
const closeGarage=()=>$('garage').classList.remove('on');
$('closeGarage').onclick=closeGarage;
$('garage').addEventListener('click',e=>{if(e.target.id==='garage')closeGarage()});
$('garageRows').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  const {build,make,track,vehicle}=b.dataset;
  if(make){closeGarage();openCreator(make);return}
  const next=build?buildVehicle(DATA,G,build):buyTrack(DATA,G,vehicle,track);if(!next)return;
  const looks=()=>track?trackLooks(DATA,G.save,vehicle,track):0,was=looks();G=next;
  if(build){closeGarage();toast('Your '+vehicleName(build)+' is ready!');padSound();burst(G.parked[build].at,'#eee4cf',26);nudge(FEEL.shake.crunch);dropIn(build)}
  else if(looks()>was){toast(KINDS[vehicle].tracks[track].name+': new look!');bigSound()}
  else{toast(KINDS[vehicle].tracks[track].name+' level '+G.save.vehicles[vehicle][track]);buySound()}
  hud();renderGarage();setText('cubes3',shortNumber(G.save.cubes));save();
});

/* One thing at a time, the nearest (src/logic/nearest-thing.js). For E on a PC, and the Use button on a phone. */
const USE_TEXT={shop:()=>'Open Shop',garage:()=>'Open Garage',vehicle:({id})=>'Get in the '+vehicleName(id),pad:()=>'Build sell pad',exit:()=>'Get out'};
function useNearest(){
  const thing=menuOpen()||building?null:nearestThing(DATA,G);if(!thing)return;
  if(thing.kind==='pad')buildPadHere();
  if(thing.kind==='shop')$('shopBtn').onclick();
  if(thing.kind==='garage')openGarage();
  if(thing.kind==='vehicle')ride(enterVehicle(DATA,G,thing.id));
  if(thing.kind==='exit')ride(exitVehicle(DATA,G));
}
function ride(result){play(result);hud();save()}
const callLast=()=>{if(!menuOpen()&&!building)ride(callVehicle(DATA,G))},resetRide=()=>{if(!menuOpen()&&!building)ride(resetVehicle(DATA,G))};
function leaveVehicle(){if(G.save.driving)ride(exitVehicle(DATA,G))}

/* the prompt and the buttons for vehicles, every frame */
function showRideButtons(){
  const thing=menuOpen()||building?null:nearestThing(DATA,G),touch=document.body.classList.contains('touch'),{driving,last}=G.save,id=driving||last;
  document.body.classList.toggle('driving',Boolean(driving));
  setClass('useText','on',thing&&!touch);if(thing){const words='<kbd>E</kbd> '+USE_TEXT[thing.kind](thing);if($('useText').innerHTML!==words)$('useText').innerHTML=words}
  const big=touch&&(thing?.kind==='garage'||thing?.kind==='vehicle');setClass('useBtn','on',big);if(big)setText('useName',thing.kind==='vehicle'?'Enter '+vehicleName(thing.id).split(' ').at(-1):'Open Garage');
  const call=canCall(DATA,G);setClass('callBtn','on',call);if(call)setText('callName','Call '+vehicleName(id).split(' ').at(-1));
  if(driving)$('boostBtn').style.setProperty('--fuel',Math.round(G.drive.fuel*100)+'%');
}

/* what the game rules say about parts and vehicles */
Object.assign(SHOW,{
  partFound({part,at}){
    const id=PARTS_TO_FIND[part].for,all=partsFor(DATA,id),has=all.length-missingParts(DATA,G.save,id).length;
    toast('Found: '+PARTS_TO_FIND[part].name+'! '+(has===all.length?'All parts for the '+vehicleName(id)+'. Build it at your Garage':has+' of '+all.length+' parts for the '+vehicleName(id)));
    partSound();burst(at,'#fff6df',22);nudge(FEEL.shake.patch);regionMeter();save();
  },
  gotIn(){engineStart();showControls();holdCollect(false)},
  gotOut(){showControls();holdCollect(false)},
  vehicleCame({at,vehicle}){dropIn(vehicle);engineStart();burst(at,'#d9c8ae',18)},
  vehicleReset(){toast('Back on its wheels');layerSound()},
  noRoom:()=>hint('No room for it here. Try a more open spot'),
});
