/* Build mode: pick a piece, see it on the grid before it is built, turn it, place it or take it away.
   Mouse and fingers both end up in `building`, and the rules in src/logic/building.js decide. */
let building=null;
/* building: {
     kind: the piece to place, 'remove', or null
     dir: the side it points to, turn: which corner a belt takes
     point: where the mouse or finger is, {x, y} on the screen, or null. square: what is under it
     press: {id, from: the square where it went down}, or null
     two: two fingers that look around and zoom, turning: the right mouse button that does that
     note: {text, left: seconds} about what just happened, was: the camera to go back to } */
const BUILD_KEYS=['extractor','belt','compactor','windmill','remove'];
const PROBLEMS={
  locked:'Building is not open yet',taken:'Something already stands here',closed:'This region is still closed',base:'Keep the base and its windmills clear',rock:'Something big is in the way',
  far:'Too far away. Build near your base, or near something you built',noPile:'Needs a big pile of junk your tool can lift',junk:'Junk is in the way. Clear this spot first',
  tooMany:'That is the most you can build',cubes:'Not enough cubes',headOn:'Two belts can\'t run into each other',noRoom:'No room for a belt here',
};
const TOOL_ICONS={
  extractor:'<path d="M12 2 5 20h2l5-13 5 13h2zM10.5 12h3l-1.5 9z"/>',belt:'<path d="M2 7h20v10H2zM5 9l3 3-3 3h3l3-3-3-3zM13 9l3 3-3 3h3l3-3-3-3z" fill-rule="evenodd"/>',
  compactor:'<path d="M4 3h16v5H4zM10.5 8h3v4h4v3h-11v-3h4zM6 17h12v4H6z"/>',windmill:'<path d="M11 11h2l1 11h-4zM12 10 9 1h3zM12.5 9.5l8.5 4-1.5 2.5zM11.5 9.5l-8.5 4 1.5 2.5z"/>',
  remove:'<path d="M5 3 12 10l7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7z"/>',
};

function openBuild(){
  if(building||!view3d||!unlocked()||menuOpen())return;
  leaveVehicle();letGo();building={kind:null,dir:0,turn:0,point:null,square:null,press:null,two:null,turning:null,note:null,was:{zoom:G.save.zoom,pitch:look.pitch}};
  const{zoom,pitch}=VIEW.buildMode;setZoom(Math.max(zoom,G.save.zoom));look={...look,pitch:Math.min(pitch,look.pitch)};
  if(captured){captureAgain=true;document.exitPointerLock()}
  document.body.classList.add('building');renderTools();
}
function closeBuild(){
  if(!building)return;
  const{zoom,pitch}=building.was;building=null;setZoom(zoom);look={...look,pitch};letGo();
  document.body.classList.remove('building');drawGhost(null,null);
}
function setZoom(zoom){zoomExact=zoom;G={...G,save:{...G.save,zoom:Math.round(zoom)}}}
function pickTool(kind){if(!building)return;Object.assign(building,{kind:building.kind===kind?null:kind,press:null,note:null});renderTools()}
/* One step back: the belt being drawn, then the piece, then build mode. */
function cancelBuild(){if(!building)return;if(building.press)building.press=null;else if(building.kind)pickTool(building.kind);else closeBuild()}
function rotateBuild(){if(!building)return;if(building.kind==='belt'&&building.press)building.turn=1-building.turn;else building.dir=turnRight(building.dir)}
const say=text=>{building.note={text,left:VIEW.buildMode.noteSeconds}};

/* The square under a point on the screen, or null when that is the sky. */
const rayFrom=new THREE.Vector3(),rayTo=new THREE.Vector3();
function squareUnder({x,y}){
  const{camera,width,height}=view,r=RUSTY.radius+4;
  rayFrom.setFromMatrixPosition(camera.matrixWorld);rayTo.set(x/width*2-1,1-y/height*2,.5).unproject(camera).sub(rayFrom).normalize();
  const along=rayFrom.dot(rayTo),inside=along*along-rayFrom.lengthSq()+r*r;if(inside<0)return null;
  const far=-along-Math.sqrt(inside);if(far<0)return null;
  return squareAt(DATA,rayTo.multiplyScalar(far).add(rayFrom).normalize().toArray());
}

/* What pressing here would do: {pieces, plates, ok, text}. Worked out again only when something changed, or now and then. */
let planned={key:'',left:0,plan:null};
function buildPlan(dt){
  const{kind,dir,turn,square,press}=building,{built,cubes}=G.save,from=press?.from??square,key=[kind,dir,turn,square,from].join();
  planned.left-=dt;
  if(planned.key===key&&planned.built===built&&planned.left>0)return planned.plan;
  planned={key,built,left:.3,plan:square===null||from===null?null:planFor(kind,from,square,{dir,turn},cubes)};
  return planned.plan;
}
function planFor(kind,from,square,way){
  const{built}=G.save,{bySquare}=factoryNet(DATA,built),here=bySquare.get(square);
  if(kind===null)return here===undefined?null:{pieces:[],plates:[square],ok:true,text:aboutPiece(here)};
  if(kind==='remove'){
    const gone=squarePath(DATA,from,square).filter(s=>bySquare.has(s)),back=gone.reduce((sum,s)=>sum+costHere(DATA,built[bySquare.get(s)].kind,s),0);
    return{pieces:[],plates:gone.length?gone:[square],gone,ok:!gone.length,text:gone.length?'Remove '+(gone.length>1?gone.length+' pieces':AUTO.pieces[built[bySquare.get(square)]?.kind]?.name??'1 piece')+' and get '+shortNumber(back)+' cubes back':'Tap what you want to take away. Drag to take away more'};
  }
  if(kind==='belt'){
    const{pieces,cost,problem}=planBelt(DATA,G,from,square,way);
    return{pieces,plates:pieces.map(p=>p.square),ok:!problem,problem,text:problem?PROBLEMS[problem]:pieces.length+(pieces.length===1?' belt: ':' belts: ')+shortNumber(cost)+' cubes'};
  }
  const problem=buildProblem(DATA,G,kind,square),{uses=0}=AUTO.pieces[kind],{makes,uses:used}=powerOf(DATA,G.save);
  const pile=kind==='extractor'?pileAround(DATA,G,squarePlace(DATA,square)).length:0;
  return{pieces:[{kind,square,dir:way.dir}],plates:[square],reach:kind==='extractor'?square:undefined,ok:!problem,problem,
    text:problem?PROBLEMS[problem]:used+uses>makes?'Careful: this needs '+(used+uses-makes)+' more power than you make, and trips it':shortNumber(costHere(DATA,kind,square))+' cubes'+(pile?', with '+pile+' pieces in reach':uses?', uses '+uses+' power':', makes '+AUTO.pieces[kind].makes+' power')};
}
function aboutPiece(i){
  const{kind}=G.save.built[i],{in:came,out}=itemsPerMinute(DATA,G,i),{makes}=AUTO.pieces[kind];
  return AUTO.pieces[kind].name+': '+WHY[statusOf(DATA,G,i).why]+(makes?', '+makes:kind==='compactor'?', '+perMin(came)+' in and '+perMin(out)+' cubes a minute':', '+perMin(out)+' a minute');
}

/* Lets go over a square: build or remove what the preview shows. */
function buildHere(){
  const{kind,square,press,dir,turn}=building,from=press?.from??null;building.press=null;
  if(square===null||from===null)return;
  planned.left=0;
  if(kind===null){const plan=planFor(null,from,square);if(plan)say(plan.text);return}
  const at=squarePlace(DATA,square),before=G.save.cubes;
  if(kind==='remove'){
    const{gone,text}=planFor('remove',from,square);if(!gone.length){say(text);return}
    for(const s of gone)G=removePiece(DATA,G,s)?.game??G;
  }else{
    const made=kind==='belt'?layBelt(DATA,G,from,square,{dir,turn}):buildPiece(DATA,G,kind,square,dir);
    if(!made){say(planFor(kind,from,square,{dir,turn}).text);return}
    G=made;
  }
  const change=G.save.cubes-before;
  pop(at,(change>0?'+':'-')+shortNumber(Math.abs(change)),change>0?'#f2b632':'#f6f0e1');burst(at,'#c9b79a',8);hud();showFactoryButtons();renderTools();save();
}

/* fingers and mouse, from src/input3d.js */
const overStick=e=>{const r=$('stick').getBoundingClientRect();return Math.hypot(e.clientX-(r.left+r.width/2),e.clientY-(r.top+r.height/2))<r.width/2+14};
function pointAt(e){const r=$('cv3').getBoundingClientRect();building.point={x:e.clientX-r.left,y:e.clientY-r.top};building.square=squareUnder(building.point)}
function buildDown(e){
  const b=building;e.preventDefault?.();$('cv3').setPointerCapture(e.pointerId);
  if(e.pointerType==='mouse'){
    if(e.button===2)b.turning={x:e.clientX,y:e.clientY,far:0};
    if(e.button!==0)return;
  }else if(!stick&&!b.press&&!b.two&&overStick(e)){stick=newFinger(e,{move:{x:0,y:0}});return}
  else if(b.two)return;
  else if(b.press){b.two=[b.press.finger,newFinger(e)];b.press=b.point=b.square=null;return} // a second finger means looking, not building
  pointAt(e);b.press={id:e.pointerId,from:b.square,finger:newFinger(e)};
}
function buildMove(e){
  const b=building;
  if(stick&&e.pointerId===stick.id){stick.move=moveFromDrag(e.clientX-stick.ox,e.clientY-stick.oy,FEEL.joystickRadius);return}
  const finger=b.two?.find(f=>f.id===e.pointerId);
  if(finger){
    const[one,two]=b.two,gap=()=>Math.hypot(one.x-two.x,one.y-two.y),before=gap(),dx=e.clientX-finger.x,dy=e.clientY-finger.y;
    finger.x=e.clientX;finger.y=e.clientY;lookBy(dx/2,dy/2,VIEW.touchRadiansPerPixel);zoomBy(before?pinchZoom(DATA,gap()/before):0);return;
  }
  if(e.pointerType==='mouse'){
    if(b.turning){const dx=e.clientX-b.turning.x,dy=e.clientY-b.turning.y;lookBy(dx,dy,VIEW.mouseRadiansPerPixel*1.6);b.turning={x:e.clientX,y:e.clientY,far:b.turning.far+Math.hypot(dx,dy)}}
    if(b.press&&e.buttons&2)b.press=null; // right click while drawing a belt
    pointAt(e);
  }else if(b.press?.id===e.pointerId){b.press.finger.x=e.clientX;b.press.finger.y=e.clientY;pointAt(e)}
}
function buildUp(e){
  const b=building,touch=e.pointerType!=='mouse';
  if(stick&&e.pointerId===stick.id){stick=null;return}
  if(b.two?.some(f=>f.id===e.pointerId)){b.two=null;return}
  if(b.turning){const{far}=b.turning;b.turning=null;if(far<6&&e.type!=='pointercancel')cancelBuild();return}
  if(b.press?.id===e.pointerId){if(e.type==='pointercancel')b.press=null;else{pointAt(e);buildHere()}}
  if(touch&&building)building.point=building.square=null;
}

/* the bar at the bottom */
let toolsShown='';
function renderTools(){
  const{kind}=building,{cubes}=G.save,here=squareAt(DATA,G.player.at),cost=id=>costHere(DATA,id,here),shown=BUILD_KEYS.map(id=>(kind===id)+','+(id==='remove'||cubes>=cost(id)+','+cost(id))).join();
  if(shown===toolsShown)return;toolsShown=shown; // a button that is replaced under a finger would miss the tap
  $('tools').innerHTML=BUILD_KEYS.map(id=>{
    const piece=AUTO.pieces[id];
    return'<button type="button" data-tool="'+id+'" aria-pressed="'+(kind===id)+'" class="tool'+(kind===id?' on':'')+(piece&&cubes<cost(id)?' poor':'')+'"><svg viewBox="0 0 24 24" aria-hidden="true">'+TOOL_ICONS[id]+'</svg>'+(piece?.name??'Remove')+'<small>'+(piece?shortNumber(cost(id)):'full refund')+'</small></button>';
  }).join('');
}
$('tools').addEventListener('click',e=>{const tool=e.target.closest('button')?.dataset.tool;if(tool)pickTool(tool)});
$('rotateBuild').addEventListener('pointerdown',e=>{e.preventDefault?.();rotateBuild()}); // also for a second finger, while the first draws a belt
$('rotateBuild').addEventListener('click',e=>{if(!e.detail)rotateBuild()}); // from the keyboard
$('cancelBuild').onclick=cancelBuild;
$('doneBuild').onclick=closeBuild;
$('buildBtn').onclick=openBuild;

const TOOL_HELP={
  extractor:['Point at a big pile and click','Tap a big pile. The arrow shows where junk comes out'],belt:['Hold and drag from the extractor to the compactor','Drag from the extractor to the compactor'],
  compactor:['Click a clear spot for it','Tap a clear spot for it'],windmill:['Click a clear spot for it','Tap a clear spot for it'],remove:['Click what you want to take away, or drag','Tap what you want to take away, or drag'],
};
function buildText(plan){
  const{kind,note,square}=building,touch=document.body.classList.contains('touch')?1:0;
  if(note)return note.text;
  if(plan)return plan.text;
  return kind?TOOL_HELP[kind][touch]:['Pick something to build. Right button: look around. Esc: done','Pick something to build. Two fingers: look around and zoom'][touch];
}
function drawBuild(dt){
  if(!building)return;
  if(making||!unlocked()){closeBuild();return}
  const b=building;
  if(b.note&&(b.note.left-=dt)<0)b.note=null;
  if(b.point)b.square=squareUnder(b.point); // the player may be walking
  const plan=buildPlan(dt),{makes,uses}=powerOf(DATA,G.save);
  drawGhost(plan,b.square??(b.kind&&!b.point?squareAt(DATA,G.player.at):null));
  renderTools();
  setText('buildText',buildText(plan));setClass('buildText','bad',plan?.problem&&!b.note);
  setText('buildPower','Power '+uses+' / '+makes);setClass('buildPower','bad',uses>makes||G.save.tripped);
  const turns=b.kind==='extractor'||b.kind==='belt';$('rotateBuild').disabled=!turns;$('cancelBuild').disabled=!b.kind;
  // The arrow on the button points the way the piece would, as seen on the screen.
  const ahead=fromPlayer(squarePlace(DATA,nextSquare(DATA,b.square??squareAt(DATA,G.player.at),b.dir))),here=fromPlayer(squarePlace(DATA,b.square??squareAt(DATA,G.player.at)));
  $('rotateArrow').style.transform='rotate('+(Math.atan2(ahead.y-here.y,ahead.x-here.x)-look.yaw).toFixed(2)+'rad)';
}
