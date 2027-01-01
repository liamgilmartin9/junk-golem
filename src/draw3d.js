/* one frame of the 3D view, and the crosshair, arrow and joystick on top of it */
let shownZones=null,blockedFor=0,frames=0,framesSince=0;
/* walking into junk that is too big shows the same words as aiming at it */
function blockedHint(){blockedFor=1}

function setText(id,text){if($(id).textContent!==text)$(id).textContent=text}
function setClass(id,name,on){if($(id).classList.contains(name)!==Boolean(on))$(id).classList[on?'add':'remove'](name)}

function draw3d(dt){
  const {camera,renderer,scene}=view,{golem:p,helpers,junk,save:S,time}=G;
  freeMouseForMenus();

  if(shownZones!==G.zoneLeft){shownZones=G.zoneLeft;drawZones()}
  const sight={golem:p,look,zoom:S.zoom,round:junk.concat(view.treeTrunks),boxes:SOLIDS};
  const cam=view.cam=view.cam?moveCamera(DATA,view.cam,sight,dt):newCamera(DATA,sight);
  if(cam.lookPitch!==look.pitch)look={...look,pitch:cam.lookPitch};
  camera.position.set(cam.at.x,cam.at.y,cam.at.z);
  camera.rotation.set(cam.pitch,-cam.yaw-Math.PI/2,0);camera.updateMatrixWorld();
  // The haze starts behind the golem, so zooming out doesn't hide it.
  scene.fog.near=VIEW.fogStartsAt+cam.distance;scene.fog.far=VIEW.fogEndsAt+cam.distance;
  drawGolem(dt);

  junk.forEach((j,i)=>{if(j!==view.shownJunk[i])placeJunk(j,i)});

  view.poles.count=view.blades.count=S.wind;
  for(let i=0;i<S.wind;i++){
    const m=spot(MILLS[i].x+16,130,MILLS[i].y,0);
    view.blades.setMatrixAt(i,m.multiply(bladeTurn.makeRotationX(time*3+i)));
  }
  view.blades.instanceMatrix.needsUpdate=true;

  let loads=0;
  helpers.forEach((h,i)=>{
    view.helpers.setMatrixAt(i,spot(h.x,Math.abs(Math.sin(time*9+i))*1.5,h.y,-h.a));
    if(h.carry)view.loads.setMatrixAt(loads++,spotMatrix);
  });
  view.helpers.count=helpers.length;view.loads.count=loads;
  view.helpers.instanceMatrix.needsUpdate=view.loads.instanceMatrix.needsUpdate=true;

  // sparkles hop up and fall back down
  const bits=view.bits;bits.count=Math.min(parts.length,bits.instanceMatrix.count);
  for(let i=0;i<bits.count;i++){const q=parts[i];bits.setMatrixAt(i,spot(q.x,4+110*Math.max(0,q.life)*Math.max(0,1.1-q.life),q.y,q.life*9,q.s*.7));bits.setColorAt(i,bitColor.set(q.c))}
  if(bits.count){bits.instanceMatrix.needsUpdate=true;bits.instanceColor.needsUpdate=true}

  view.rain.visible=rain>0;
  if(rain>0){view.rain.position.set(cam.at.x,Math.max(0,cam.at.y-150)-(time*420%150),cam.at.z);view.rain.material.opacity=Math.min(.6,rain/3)}

  renderer.render(scene,camera);
  drawPops(camera);drawHud3d(dt);
}
const bladeTurn=new THREE.Matrix4(),bitColor=new THREE.Color(),popAt=new THREE.Vector3();

/* rising numbers, only for things close enough to see */
function drawPops(camera){
  const spans=$('pops').children,near=texts.filter(t=>Math.hypot(t.x-G.golem.x,t.startY-G.golem.y)<260).slice(-spans.length);
  for(let i=0;i<spans.length;i++){
    const t=near[i],s=spans[i];
    if(!t){if(s.style.display!=='none')s.style.display='none';continue}
    popAt.set(t.x,22+(1-t.life)*26,t.startY).project(camera);
    // Out of view, such as the pad behind you, it shows just above the crosshair instead.
    const seen=popAt.z<1&&Math.abs(popAt.x)<.9&&Math.abs(popAt.y)<.9;
    const x=seen?popAt.x:0,y=seen?popAt.y:.12+(1-t.life)*.1;
    s.textContent=t.txt;s.style.display='';s.style.color=t.c;s.style.opacity=Math.max(0,Math.min(1,t.life));
    s.style.transform='translate('+((x+1)/2*view.width).toFixed(1)+'px,'+((1-y)/2*view.height).toFixed(1)+'px) translate(-50%,-50%)';
  }
}

/* What Collect would take: in first person the junk under the crosshair, otherwise the junk in front of the golem. */
const firstPerson=()=>G.save.zoom===0;
const collectTarget=()=>firstPerson()?aimedJunk(DATA,G,look):junkInFront(DATA,G,look.yaw);

/* The crosshair is in the middle in first person. Zoomed out it glides to the junk Collect would take, or rests in front of the golem. */
const aimSpot=new THREE.Vector3(),aimGoal=new THREE.Vector3(),aimShown=new THREE.Vector3();
function placeAim(i,dt){
  const {distance}=view.cam,{x,y,a}=G.golem,j=i===null?null:G.junk[i],ahead=VIEW.aimReach*.8;
  if(j)aimGoal.set(j.x,Math.min(VIEW.junkHeight[j.type]*.6,VIEW.eyeHeight),j.y);else aimGoal.set(x+Math.cos(a)*ahead,12,y+Math.sin(a)*ahead);
  if(aimSpot.distanceTo(aimGoal)>300)aimSpot.copy(aimGoal);
  aimSpot.lerp(aimGoal,1-Math.exp(-dt*20));
  aimShown.copy(aimSpot).project(view.camera);
  const out=aimShown.z<1?Math.min(1,distance/VIEW.camera.minDistance):0,side=n=>Math.max(-.85,Math.min(.85,n))*out/2;
  const across=side(aimShown.x)*view.width,room=Math.max(0,view.width/2-110);
  $('aimText').style.marginLeft=(Math.max(-room,Math.min(room,across))-across).toFixed(1)+'px'; // the words stay on the screen
  $('aimAt').style.transform='translate('+across.toFixed(1)+'px,'+(-side(aimShown.y)*view.height).toFixed(1)+'px)';
}

const PROBLEM={scoopTooSmall:'Too big, upgrade Scoop',bellyFull:'Belly full'};
function drawHud3d(dt){
  const i=collectTarget(),problem=i===null?null:whyNot(DATA,G.save,G.junk[i].type);
  setClass('aim','ok',i!==null&&!problem);setClass('aim','no',problem);
  placeAim(i,dt);
  blockedFor=Math.max(0,blockedFor-dt);
  setText('aimText',problem?PROBLEM[problem]:blockedFor&&i===null?PROBLEM.scoopTooSmall:'');

  const turn=turnToHome(DATA,G,look.yaw);
  setClass('home','on',turn!==null);
  if(turn!==null)$('homeArrow').style.transform='rotate('+turn.toFixed(3)+'rad)';
  setClass('useText','on',nearBase(DATA,G)&&!menuOpen()&&!document.body.classList.contains('touch'));

  const s=$('stick').style,m=stick?stick.move:{x:0,y:0};
  s.left=stick?stick.ox+'px':'';s.top=stick?stick.oy+'px':'';
  $('knob').style.transform='translate('+m.x*FEEL.joystickRadius+'px,'+m.y*FEEL.joystickRadius+'px)';

  if(SHOW_STATS){
    frames++;const now=performance.now();
    if(now-framesSince>1000){
      const {calls,triangles}=view.renderer.info.render;
      setText('stats',Math.round(frames*1000/(now-framesSince))+' fps\n'+calls+' draw calls\n'+triangles+' triangles');frames=0;framesSince=now;
    }
  }
}
const SHOW_STATS=/[?&]stats\b/.test(location.search);
