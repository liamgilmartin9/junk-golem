/* 3D controls. Mouse, keys and touch end up as the same three things:
   where the golem looks, one move, and whether it wants to collect. */
let look={yaw:0,pitch:VIEW.startPitch};
let stick=null,lookFinger=null; // touch: {id,ox,oy,move} and {id,x,y}
let collectHeld=false,collectTap=false,collectWait=0;
let captured=false,everCaptured=false,captureFailed=false,captureAgain=false; // the mouse

const MENUS=['intro','shop','saves','win'];
const menuOpen=()=>MENUS.some(id=>$(id).classList.contains('on'));

/* Look towards the zones, or back from the far end of the last one. */
function lookAhead(){look={yaw:G.golem.x>W-ZW/2?Math.PI:0,pitch:VIEW.startPitch}}
function lookBy(dx,dy,perPixel){look=turnLook(DATA,look,dx*perPixel,-dy*perPixel)}
const readMove3d=()=>menuOpen()?{x:0,y:0}:moveWhereLooking(stick?stick.move:moveFromKeys(keys),look.yaw);

/* A tap collects once. Holding goes on collecting. */
function wantsCollect(dt){
  collectWait-=dt;
  const now=collectTap||collectHeld&&collectWait<=0;collectTap=false;
  if(!now||menuOpen())return false;
  collectWait=VIEW.collectEverySeconds;return true;
}
function holdCollect(on){collectHeld=on;if(on)collectTap=true;$('collectBtn').classList.toggle('on',on)}
function letGo(){for(const k in keys)keys[k]=0;stick=lookFinger=null;holdCollect(false)}

function captureMouse(){
  const fail=()=>{captureFailed=true;showControls()};
  try{const asked=$('cv3').requestPointerLock();asked?.catch?.(fail)}catch(e){fail()}
}
/* Some places, such as a page inside another page, never allow capturing the mouse. Then dragging looks around, and pressing also collects. */
const dragToLook=()=>captureFailed&&!everCaptured;

/* the controls in words, for what the player is using */
function showControls(){
  const touch=document.body.classList.contains('touch');
  $('introControls').textContent=touch?'Left side of the screen: move. Right side: look around.':'Move with W A S D and look around with the mouse.';
  $('hint').textContent=touch?'Left side: move. Right side: look. Walk into junk or tap Collect, then bring it home.'
    :captured?'W A S D: move. Left click: collect. E: Shop, at your base. Esc: free the mouse.'
    :dragToLook()?'Drag to look. W A S D: move. Left click: collect. E: Shop, at your base.'
    :'Click the game to look around with the mouse. W A S D: move.';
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
    if(e.pointerType==='mouse'){
      if(e.button!==0)return;
      if(captured||dragToLook())holdCollect(true);
      if(captured)return;
      captureMouse();
    }
    // The left part of the screen moves, the rest looks.
    const r=cv3.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    if(e.pointerType!=='mouse'){
      e.preventDefault?.();
      if(x<r.width*.45&&!stick){stick={id:e.pointerId,ox:x,oy:y,move:{x:0,y:0}};cv3.setPointerCapture(e.pointerId);return}
    }
    if(!lookFinger){lookFinger={id:e.pointerId,x:e.clientX,y:e.clientY};cv3.setPointerCapture(e.pointerId)}
  });
  const drag=e=>{
    if(stick&&e.pointerId===stick.id){
      const r=cv3.getBoundingClientRect();
      stick.move=moveFromDrag(e.clientX-r.left-stick.ox,e.clientY-r.top-stick.oy,FEEL.joystickRadius);
    }else if(lookFinger&&e.pointerId===lookFinger.id&&!captured){
      lookBy(e.clientX-lookFinger.x,e.clientY-lookFinger.y,e.pointerType==='mouse'?VIEW.mouseRadiansPerPixel*1.6:VIEW.touchRadiansPerPixel);
      lookFinger.x=e.clientX;lookFinger.y=e.clientY;
    }
  };
  const lift=e=>{
    if(stick&&e.pointerId===stick.id)stick=null;
    if(lookFinger&&e.pointerId===lookFinger.id)lookFinger=null;
    if(e.pointerType==='mouse')holdCollect(false);
  };
  for(const el of[cv3,button]){el.addEventListener('pointermove',drag);el.addEventListener('pointerup',lift);el.addEventListener('pointercancel',lift);el.addEventListener('contextmenu',e=>e.preventDefault())}

  // The thumb on Collect can also slide to look around.
  button.addEventListener('pointerdown',e=>{e.preventDefault?.();button.setPointerCapture(e.pointerId);button.finger=e.pointerId;holdCollect(true);if(!lookFinger)lookFinger={id:e.pointerId,x:e.clientX,y:e.clientY}});
  for(const type of['pointerup','pointercancel'])button.addEventListener(type,e=>{if(e.pointerId===button.finger)holdCollect(false)});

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
    if(e.pointerType==='touch'||document.body.classList.contains('touch')||menuOpen())return;
    if(captureAgain||e.target.id==='go'){captureAgain=false;captureMouse()}
  });
  addEventListener('pointerdown',e=>usingTouch(e.pointerType!=='mouse'),true);
  addEventListener('blur',letGo);
  addEventListener('keydown',e=>{
    if(e.target.tagName==='TEXTAREA'||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    const key=e.key.toLowerCase();
    if(key==='e')interact();
    if(key==='escape'&&!captured){const open=['saves','shop','win'].find(id=>$(id).classList.contains('on'));if(open)$(open).classList.remove('on')}
  });
}

/* A menu needs the mouse, so opening one frees it. */
function freeMouseForMenus(){if(captured&&menuOpen()){captureAgain=true;document.exitPointerLock()}}
