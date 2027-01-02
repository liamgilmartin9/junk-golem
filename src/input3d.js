/* 3D controls. Mouse, keys and touch end up as the same three things:
   where the player looks, one move, how far the camera zooms, and whether to collect or sweep. */
let look={yaw:0,pitch:VIEW.startPitch};
let stick=null,lookFinger=null,pinch=null; // touch: fingers from newFinger; the stick also has a move, and pinch is two fingers
let camFollow=newFollow(); // the camera turning by itself, see src/logic/camera-follow.js
let zoomExact=0,zoomHeld=null; // zoomHeld: {by: -1 or 1, wait: seconds}
let boostHeld=false; // the Boost button. On a PC it is Shift
const readBoost=()=>!menuOpen()&&!building&&(boostHeld||Boolean(keys.shift));
let collectHeld=false,collectTap=false,heldFor=0;
let captured=false,everCaptured=false,captureFailed=false,captureAgain=false; // the mouse

const MENUS=['creator','intro','shop','garage','settings','production','saves','win'];
const menuOpen=()=>MENUS.some(id=>$(id).classList.contains('on'));

/* Look towards the crashed ship on the far side. The player faces that way, with the camera right behind it. */
function lookAhead(){const ship=landmarkSpot(DATA,G.player);look={yaw:Math.atan2(ship.y,ship.x),pitch:VIEW.startPitch};G={...G,player:{...G.player,a:look.yaw}};view.cam=null;camFollow=newFollow()}
function lookBy(dx,dy,perPixel,mouse=false){camFollow=handMoved(DATA,camFollow,{dx,dy,mouse});look=turnLook(DATA,look,dx*perPixel,-dy*perPixel)}
const screenMove=()=>menuOpen()?{x:0,y:0}:stick?stick.move:moveFromKeys(keys);
const readMove3d=()=>moveWhereLooking(screenMove(),look.yaw);
/* Turns the camera by itself: behind the player while it moves, and towards home after a tap on the arrow. */
function followPlayer(dt){
  const{driving}=G.save,free=!menuOpen()&&!building;
  const next=stepFollow(DATA,camFollow,{yaw:look.yaw,move:screenMove(),dt,on:feel.follow&&free&&!firstPerson(),speed:feel.followSpeed,calm:feel.calm,
    sweep:sweeping&&(sweeping.free?'touch':'mouse'),vehicle:driving?G.drive.speed/topSpeed(DATA,G.save,driving):null,home:camFollow.swing!==null&&free?turnToHome(DATA,G,look.yaw):null});
  camFollow=next.follow;if(next.yaw!==look.yaw)look={...look,yaw:next.yaw};
}
/* The Home arrow, or H. In a menu or without an arrow, followPlayer stops it right away. */
function swingHome(){camFollow=startSwing(camFollow)}

/* The save keeps whole zoom steps. zoomExact adds up smaller ones. */
function zoomBy(change){
  if(Math.round(zoomExact)!==G.save.zoom)zoomExact=G.save.zoom;
  zoomExact=Math.max(building?VIEW.buildMode.nearestZoom:0,limitZoom(zoomExact+change));
  const zoom=Math.round(zoomExact);if(zoom!==G.save.zoom)G={...G,save:{...G.save,zoom}};
}
/* Holding + or - goes on zooming after a moment. */
function holdZoom(dt){
  if(!zoomHeld)return;
  zoomHeld.wait-=dt;if(zoomHeld.wait<0)zoomBy(zoomHeld.by*VIEW.camera.buttonZoomPerSecond*dt);
}

/* A tap collects one piece. Holding sweeps, after a moment. */
function wantsCollect(){const now=collectTap&&!menuOpen()&&!building;collectTap=false;return now}
/* The sweep for src/logic/sweeping.js, or null. */
function readSweep(dt){
  heldFor=collectHeld&&!menuOpen()&&!building?heldFor+dt:0;
  return heldFor>DATA.cleaning.sweep.holdSeconds?{yaw:look.yaw,free:document.body.classList.contains('touch')&&!firstPerson()}:null;
}
function holdCollect(on){collectHeld=on;if(on)collectTap=true;$('collectBtn').classList.toggle('on',on)}
function letGo(){for(const k in keys)keys[k]=0;stick=lookFinger=pinch=zoomHeld=null;holdCollect(false);holdBoost(false)}
function holdBoost(on){boostHeld=on;$('boostBtn').classList.toggle('on',on)}

const newFinger=(e,more)=>({id:e.pointerId,ox:e.clientX,oy:e.clientY,x:e.clientX,y:e.clientY,at:performance.now(),...more});
const fingersApart=()=>Math.hypot(pinch[0].x-pinch[1].x,pinch[0].y-pinch[1].y);
function startPinch(one,two){pinch=[one,two];stick=stick===one||stick===two?null:stick;lookFinger=null}
/* Two fingers that land together, one on each side, could be a pinch or a walk. How they start to move tells. */
function maybePinch(){
  if(pinch||!stick||!lookFinger||lookFinger.button||Math.abs(stick.at-lookFinger.at)>300||performance.now()-Math.max(stick.at,lookFinger.at)>600)return;
  if(isPinch(stick,lookFinger))startPinch(stick,lookFinger);
}

function captureMouse(){
  const fail=()=>{captureFailed=true;showControls()};
  try{const asked=$('cv3').requestPointerLock();asked?.catch?.(fail)}catch(e){fail()}
}
/* Some places, such as a page inside another page, never allow capturing the mouse. Then dragging looks around, and pressing also collects. */
const dragToLook=()=>captureFailed&&!everCaptured;

/* the controls in words, for what the player is using */
function showControls(){
  const touch=document.body.classList.contains('touch'),driving=Boolean(G?.save.driving);
  $('introControls').textContent=touch?'Left side of the screen: move. Right side: look around. Pinch to zoom. Hold Sweep to pull in junk.':'Move with W A S D look around with the mouse, and zoom with the wheel. Hold the left button or Space to sweep up junk.';
  $('hint').textContent=driving?(touch?'Push the stick where you want to go. Hold Boost to race, hold Sweep to clean.':'W A S D: drive. Shift: boost. Hold left click or Space: sweep. E: get out. H: turn home. R: reset.'):touch?'Hold Sweep to pull in junk, or tap it for one piece. Pinch: zoom.'
    :captured?'W A S D: move. Hold left click or Space: sweep. Click: one piece. Wheel: zoom. E: use what is near. H: turn home. C: call your vehicle. G: load to golem. Q: quick buy. Esc: free the mouse.'
    :dragToLook()?'Drag to look. W A S D: move. Hold left click or Space: sweep. Wheel: zoom. E: use what is near.'
    :'Click the game to look around with the mouse. W A S D: move. Hold Space: sweep. Wheel: zoom.';
}
function usingTouch(on){if(document.body.classList.contains('touch')!==on){document.body.classList.toggle('touch',on);showControls()}}

/* E: use the nearest thing: the Shop, the Garage, a vehicle, or the spot for a new sell pad. In a vehicle it gets out. */
function interact(){
  if($('shop').classList.contains('on'))$('closeShop').onclick();
  else if($('garage').classList.contains('on'))closeGarage();
  else useNearest();
}

function startInput3d(){
  const cv3=$('cv3'),button=$('collectBtn');
  document.body.classList.toggle('touch',matchMedia('(pointer: coarse)').matches);showControls();

  cv3.addEventListener('pointerdown',e=>{
    if(building){buildDown(e);return}
    if(e.pointerType==='mouse'){
      if(e.button!==0)return;
      if(captured||dragToLook())holdCollect(true);
      if(captured)return;
      cv3.setPointerCapture(e.pointerId); // first, because browsers refuse it once the mouse is being captured
      captureMouse();
    }
    // The left part of the screen moves, the rest looks.
    const r=cv3.getBoundingClientRect(),x=e.clientX-r.left;
    if(e.pointerType!=='mouse'){
      e.preventDefault?.();
      if(x<r.width*.45&&!stick){stick=newFinger(e,{move:{x:0,y:0}});cv3.setPointerCapture(e.pointerId);return}
    }
    if(pinch)return;
    if(e.pointerType!=='mouse')cv3.setPointerCapture(e.pointerId);
    if(!lookFinger)lookFinger=newFinger(e);
    else if(e.pointerType!=='mouse'&&!lookFinger.button)startPinch(lookFinger,newFinger(e));
  });
  const drag=e=>{
    if(building){buildMove(e);return}
    const pinching=pinch?.find(f=>f.id===e.pointerId);
    if(pinching){
      const before=fingersApart();pinching.x=e.clientX;pinching.y=e.clientY;
      if(before)zoomBy(pinchZoom(DATA,fingersApart()/before));
    }else if(stick&&e.pointerId===stick.id){
      stick.x=e.clientX;stick.y=e.clientY;
      stick.move=moveFromDrag(stick.x-stick.ox,stick.y-stick.oy,FEEL.joystickRadius);maybePinch();
    }else if(lookFinger&&e.pointerId===lookFinger.id&&!captured){
      lookBy(e.clientX-lookFinger.x,e.clientY-lookFinger.y,e.pointerType==='mouse'?VIEW.mouseRadiansPerPixel*1.6:VIEW.touchRadiansPerPixel,e.pointerType==='mouse');
      lookFinger.x=e.clientX;lookFinger.y=e.clientY;maybePinch();
    }
  };
  const lift=e=>{
    if(building){buildUp(e);return}
    // The finger that stays after a pinch looks around.
    if(pinch?.some(f=>f.id===e.pointerId)){lookFinger=pinch.find(f=>f.id!==e.pointerId);pinch=null;return}
    if(stick&&e.pointerId===stick.id)stick=null;
    if(lookFinger&&e.pointerId===lookFinger.id)lookFinger=null;
    if(e.pointerType==='mouse')holdCollect(false);
  };
  for(const el of[cv3,button]){el.addEventListener('pointermove',drag);el.addEventListener('pointerup',lift);el.addEventListener('pointercancel',lift);el.addEventListener('contextmenu',e=>e.preventDefault())}

  // The thumb on Sweep can also slide to look around.
  button.addEventListener('pointerdown',e=>{e.preventDefault?.();button.setPointerCapture(e.pointerId);button.finger=e.pointerId;holdCollect(true);if(!lookFinger&&!pinch)lookFinger=newFinger(e,{button:true})});
  for(const type of['pointerup','pointercancel'])button.addEventListener(type,e=>{if(e.pointerId===button.finger)holdCollect(false)});

  const boost=$('boostBtn');
  boost.addEventListener('pointerdown',e=>{e.preventDefault?.();boost.setPointerCapture(e.pointerId);boost.finger=e.pointerId;holdBoost(true)});
  for(const type of['pointerup','pointercancel'])boost.addEventListener(type,e=>{if(e.pointerId===boost.finger)holdBoost(false)});
  boost.addEventListener('contextmenu',e=>e.preventDefault());

  cv3.addEventListener('wheel',e=>{
    e.preventDefault(); // or the page itself would zoom
    const pixels=e.deltaY*(e.deltaMode===1?33:e.deltaMode===2?300:1); // some browsers count in lines or pages
    if(!menuOpen())zoomBy(Math.max(-300,Math.min(300,pixels))*VIEW.camera.wheelZoom);
  },{passive:false});
  for(const[id,by]of[['zoomIn',-1],['zoomOut',1]]){
    const b=$(id),stop=()=>{zoomHeld=null};
    b.addEventListener('pointerdown',e=>{e.preventDefault?.();b.setPointerCapture(e.pointerId);zoomBy(by*VIEW.camera.buttonZoom);zoomHeld={by,wait:.35}});
    for(const type of['pointerup','pointercancel'])b.addEventListener(type,stop);
    b.addEventListener('contextmenu',e=>e.preventDefault());
    b.addEventListener('click',e=>{if(!e.detail)zoomBy(by*VIEW.camera.buttonZoom)}); // from the keyboard
  }

  document.addEventListener('mousemove',e=>{
    if(!captured)return;
    const limit=n=>Math.max(-200,Math.min(200,n)); // some browsers now and then report a wild jump
    lookBy(limit(e.movementX),limit(e.movementY),VIEW.mouseRadiansPerPixel,true);
  });
  document.addEventListener('pointerlockchange',()=>{
    captured=document.pointerLockElement===cv3;
    if(captured){everCaptured=true;captureFailed=false;lookFinger=null}else letGo();
    showControls();
  });
  document.addEventListener('pointerlockerror',()=>{captureFailed=true;showControls()});
  // Pressing Start cleaning, or closing a menu that freed the mouse, captures it again.
  document.addEventListener('click',e=>{
    if(e.pointerType==='touch'||document.body.classList.contains('touch')||menuOpen()||building)return;
    if(captureAgain||e.target.id==='go'){captureAgain=false;captureMouse()}
  });
  addEventListener('pointerdown',e=>usingTouch(e.pointerType!=='mouse'),true);
  addEventListener('blur',letGo);
  // Space sweeps. Without preventDefault it would also press the button that was clicked last.
  addEventListener('keydown',e=>{if(e.key!==' '||e.target.tagName==='TEXTAREA'||menuOpen()||building)return;e.preventDefault?.();if(!e.repeat)holdCollect(true)});
  addEventListener('keyup',e=>{if(e.key!==' ')return;if(!menuOpen()&&!building)e.preventDefault?.();holdCollect(false)});
  addEventListener('keydown',e=>{
    if(e.target.tagName==='TEXTAREA'||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    const key=e.key.toLowerCase();
    if(key==='enter'||key==='escape')skipNewLook();
    if(key==='e')interact();
    if(key==='q')buyOffered();
    if(key==='h')swingHome();
    if(key==='g')giveToGolem();
    if(key==='c')callLast();
    if(key==='r')resetRide();
    if(key==='b'){if(building)closeBuild();else openBuild()}
    if(key==='p'&&unlocked()){if($('production').classList.contains('on'))closeProduction();else if(!menuOpen())openProduction()}
    if(building&&!menuOpen()){
      if(key==='r')rotateBuild();
      if(key==='x'||key==='delete')pickTool('remove');
      const tool=BUILD_KEYS[+key-1];if(tool)pickTool(tool);
      if(key==='escape'){cancelBuild();return}
    }
    if(key==='escape'&&making){if(!making.first)closeCreator();return}
    if(key==='escape'&&!captured){const open=['saves','settings','garage','shop','production','win'].find(id=>$(id).classList.contains('on'));if(open==='saves')closeSaves();else if(open)$(open).classList.remove('on')}
  });
}

/* A menu needs the mouse, so opening one frees it. */
function freeMouseForMenus(){if(captured&&menuOpen()){captureAgain=true;document.exitPointerLock()}}
