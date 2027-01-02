/* 3D controls. Mouse, keys and touch end up as the same three things:
   where the player looks, one move, how far the camera zooms, and whether to collect. */
let look={yaw:0,pitch:VIEW.startPitch};
let stick=null,lookFinger=null,pinch=null; // touch: fingers from newFinger; the stick also has a move, and pinch is two fingers
let zoomExact=0,zoomHeld=null; // zoomHeld: {by: -1 or 1, wait: seconds}
let collectHeld=false,collectTap=false,collectWait=0;
let captured=false,everCaptured=false,captureFailed=false,captureAgain=false; // the mouse

const MENUS=['creator','intro','shop','production','saves','win'];
const menuOpen=()=>MENUS.some(id=>$(id).classList.contains('on'));

/* Look towards the crashed ship on the far side. The player faces that way, with the camera right behind it. */
function lookAhead(){const ship=landmarkSpot(DATA,G.player);look={yaw:Math.atan2(ship.y,ship.x),pitch:VIEW.startPitch};G={...G,player:{...G.player,a:look.yaw}};view.cam=null}
function lookBy(dx,dy,perPixel){look=turnLook(DATA,look,dx*perPixel,-dy*perPixel)}
const readMove3d=()=>menuOpen()?{x:0,y:0}:moveWhereLooking(stick?stick.move:moveFromKeys(keys),look.yaw);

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

/* A tap collects once. Holding goes on collecting. */
function wantsCollect(dt){
  collectWait-=dt;
  const now=collectTap||collectHeld&&collectWait<=0;collectTap=false;
  if(!now||menuOpen()||building)return false;
  collectWait=VIEW.collectEverySeconds;return true;
}
function holdCollect(on){collectHeld=on;if(on)collectTap=true;$('collectBtn').classList.toggle('on',on)}
function letGo(){for(const k in keys)keys[k]=0;stick=lookFinger=pinch=zoomHeld=null;holdCollect(false)}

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
  const touch=document.body.classList.contains('touch');
  $('introControls').textContent=touch?'Left side of the screen: move. Right side: look around. Pinch to zoom.':'Move with W A S D, look around with the mouse, and zoom with the wheel.';
  $('hint').textContent=touch?'Left: move. Right: look. Pinch: zoom. Walk into junk or tap Collect, then bring it home.'
    :captured?'W A S D: move. Wheel: zoom. Left click: collect. E: Shop, at your base. Esc: free the mouse.'
    :dragToLook()?'Drag to look. W A S D: move. Wheel: zoom. Left click: collect. E: Shop, at your base.'
    :'Click the game to look around with the mouse. W A S D: move. Wheel: zoom.';
}
function usingTouch(on){if(document.body.classList.contains('touch')!==on){document.body.classList.toggle('touch',on);showControls()}}

/* E: use what is nearby. For now that is the Shop, at the base. */
function interact(){
  if($('shop').classList.contains('on'))$('closeShop').onclick();
  else if(!menuOpen()&&nearBase(DATA,G))$('shopBtn').onclick();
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
      lookBy(e.clientX-lookFinger.x,e.clientY-lookFinger.y,e.pointerType==='mouse'?VIEW.mouseRadiansPerPixel*1.6:VIEW.touchRadiansPerPixel);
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

  // The thumb on Collect can also slide to look around.
  button.addEventListener('pointerdown',e=>{e.preventDefault?.();button.setPointerCapture(e.pointerId);button.finger=e.pointerId;holdCollect(true);if(!lookFinger&&!pinch)lookFinger=newFinger(e,{button:true})});
  for(const type of['pointerup','pointercancel'])button.addEventListener(type,e=>{if(e.pointerId===button.finger)holdCollect(false)});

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
    lookBy(limit(e.movementX),limit(e.movementY),VIEW.mouseRadiansPerPixel);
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
  addEventListener('keydown',e=>{
    if(e.target.tagName==='TEXTAREA'||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    const key=e.key.toLowerCase();
    if(key==='e')interact();
    if(key==='b'){if(building)closeBuild();else openBuild()}
    if(key==='p'&&unlocked()){if($('production').classList.contains('on'))closeProduction();else if(!menuOpen())openProduction()}
    if(building&&!menuOpen()){
      if(key==='r')rotateBuild();
      if(key==='x'||key==='delete')pickTool('remove');
      const tool=BUILD_KEYS[+key-1];if(tool)pickTool(tool);
      if(key==='escape'){cancelBuild();return}
    }
    if(key==='escape'&&making){if(!making.first)closeCreator();return}
    if(key==='escape'&&!captured){const open=['saves','shop','production','win'].find(id=>$(id).classList.contains('on'));if(open==='saves')closeSaves();else if(open)$(open).classList.remove('on')}
  });
}

/* A menu needs the mouse, so opening one frees it. */
function freeMouseForMenus(){if(captured&&menuOpen()){captureAgain=true;document.exitPointerLock()}}
