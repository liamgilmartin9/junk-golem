/* input: keys and dragging both end up as one move, read by readMove */
const keys={};let joy=null;
const readMove=()=>joy?joy.move:moveFromKeys(keys);
addEventListener('keydown',e=>{if(e.target.tagName==='TEXTAREA')return;keys[e.key.toLowerCase()]=1});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=0});
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);const r=cv.getBoundingClientRect();joy={id:e.pointerId,ox:e.clientX-r.left,oy:e.clientY-r.top,move:{x:0,y:0}}});
cv.addEventListener('pointermove',e=>{if(!joy||e.pointerId!==joy.id)return;const r=cv.getBoundingClientRect();joy.move=moveFromDrag(e.clientX-r.left-joy.ox,e.clientY-r.top-joy.oy,FEEL.joystickRadius)});
/* the controls in words, for the view from above */
function showDragControls(){
  $('introControls').textContent='Drag anywhere to drive, or use W A S D.';
  $('hint').textContent='Drag anywhere to drive. Scoop junk, then bring it home to squish.';
}
const endJoy=e=>{if(joy&&e.pointerId===joy.id)joy=null};
cv.addEventListener('pointerup',endJoy);cv.addEventListener('pointercancel',endJoy);
