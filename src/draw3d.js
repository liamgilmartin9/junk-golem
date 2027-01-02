/* one frame of the 3D view, and the crosshair, arrow and joystick on top of it */
let shownRegions=null,blockedFor=0,frames=0,framesSince=0;
/* walking into junk that is too big shows the same words as aiming at it */
function blockedHint(){blockedFor=1}

function setText(id,text){if($(id).textContent!==text)$(id).textContent=text}
function setClass(id,name,on){if($(id).classList.contains(name)!==Boolean(on))$(id).classList[on?'add':'remove'](name)}

/* Everything that can hide the player from the camera, as seen from the player. Farther away the ground is lower, and so are the things on it. */
function inTheWay(player,distance){
  const nearness=nearnessOf(DATA,distance+120),round=[];
  const add=(at,r,height)=>{const {x,y}=localSpot(DATA,player,at);round.push({x,y,r,height:height-(x*x+y*y)/(2*RUSTY.radius)})};
  for(const i of junkNear(DATA,G,player.at,distance+120)){const j=G.junk[i];add(j.at,j.r,VIEW.junkHeight[j.type])}
  const{places}=factoryNet(DATA,G.save.built);G.save.built.forEach(({kind},i)=>{if(kind!=='belt'&&isNear(places[i],player.at,nearness))add(places[i],24,80)});
  for(const r of rocks)if(isNear(r.at,player.at,nearnessOf(DATA,distance+r.r)))add(r.at,r.r,r.height);
  for(const r of ridges)if(isNear(r.at,player.at,nearness)&&ridgeStands(r))add(r.at,50*r.size,r.height*.8);
  {const shed=shedPlace(DATA);if(isNear(shed.at,player.at,nearness))add(shed.at,40,66)}
  for(const d of treeSpots)if(isNear(d.at,player.at,nearness)&&frac(d.region)>=d.th)add(d.at,12*d.s,62*d.s);
  return round;
}
/* The roofs and presses of the squishers. Turned blocks count as the box around them. */
function roofs(player){return workingPads(DATA,G.save).flatMap(({at,region})=>roofsAt(player,region<0?BASE_FRAME:padSpot(DATA,region),roofsOf(SQUISHER_SIZES[region<0?'base':'pad'])))}
function roofsAt(player,frame,blocks){
  const {x,y}=fromPlayer(frame.at);if(Math.hypot(x,y)>VIEW.camera.maxDistance*1.2)return[];
  const c=Math.abs(dot(frame.east,player.east)),s=Math.abs(dot(frame.east,rightOf(player)));
  return blocks.map(([w,h,d,high])=>{const wide=(w*c+d*s)/2,deep=(w*s+d*c)/2;return{x0:x-wide,x1:x+wide,y0:high-h/2,y1:high+h/2,z0:y-deep,z1:y+deep}});
}

const treeSpots=deco.filter(d=>d.k===2);
const HERE={x:0,y:0}; // the player, in its own frame
let followAt=null,shownOpen=-1;
function draw3d(dt){
  const {camera,here,renderer,scene}=view,{player:p,junk,save:S,time}=G;
  freeMouseForMenus();
  if(making){humSound(null,0);drawStudio(dt);return}

  if(shownRegions!==G.regionLeft){shownRegions=G.regionLeft;drawRegions();drawSigns()}
  if(shownOpen!==S.scoop){shownOpen=S.scoop;view.near.ridges.stale=true;regionMeter();drawSigns()}
  here.matrix.copy(frameOnPlanet(p));here.matrixWorldNeedsUpdate=true;

  // The camera follows a spot that trails behind the player. That spot stays on the planet while the player's frame moves.
  const zoom=S.driving?Math.max(1,S.zoom):S.zoom,pull=S.driving?VEHICLES.camera.pullBack:1,wanted=zoomDistance(DATA,zoom,pull),reach=view.cam?Math.max(view.cam.distance,wanted):wanted;
  const sight={player:HERE,look,zoom,pull,round:inTheWay(p,reach),boxes:roofs(p)};
  const cam=view.cam=view.cam?moveCamera(DATA,{...view.cam,...fromPlayer(followAt)},sight,dt):newCamera(DATA,sight);
  followAt=placeFrom(DATA,p,cam.x,cam.y);
  if(cam.lookPitch!==look.pitch)look={...look,pitch:cam.lookPitch};
  camera.position.set(cam.at.x,cam.at.y,cam.at.z);
  camera.rotation.set(cam.pitch,-cam.yaw-Math.PI/2,0);shakeCamera(camera,dt);widenView(dt);
  scene.updateMatrixWorld();
  drawAir(dt,cam.distance);
  startHaze();turnPlayer(dt);drawVehicles(dt);drawPlayer(dt);drawGolem(dt);drawShip(p);drawGlints();

  junk.forEach((j,i)=>{if(j!==view.shownJunk[i])placeJunk(j,i)});
  drawBlades();drawFactory(dt);drawPads(dt);drawMills(dt);showHaze();drawCleaning(dt);fillAllNear(p,cam.at.y);drawFlying(dt);drawBuild(dt);

  // sparkles hop up and fall back down
  const bits=view.bits;bits.count=Math.min(parts.length,120);
  for(let i=0;i<bits.count;i++){const q=parts[i];bits.setMatrixAt(i,onGround(frameAt(placeFrom(DATA,q.frame,q.x,q.y)),4+110*Math.max(0,q.life)*Math.max(0,1.1-q.life),q.life*9,q.s*.7));bits.setColorAt(i,bitColor.set(q.c))}
  bits.count=drawSuction(bits,bits.count);drawUnlock();
  if(bits.count){bits.instanceMatrix.needsUpdate=true;bits.instanceColor.needsUpdate=true}

  view.rain.visible=rain>0;
  if(rain>0){view.rain.position.set(cam.at.x,Math.max(0,cam.at.y-150)-(time*420%150),cam.at.z);view.rain.material.opacity=Math.min(.6,rain/3)}

  renderer.render(scene,camera);
  drawPops();drawHud3d(dt);
}
function drawBlades(){
  const{save:S,time}=G;
  for(let i=0;i<S.wind;i++)view.blades.setMatrixAt(i,spot(16,130,0,0).multiply(bladeTurn.makeRotationX(time*3+i)).premultiply(frameOnPlanet(frameAt(MILLS[i]))));
  view.blades.instanceMatrix.needsUpdate=true;
}
const bladeTurn=new THREE.Matrix4(),bitColor=new THREE.Color(),popAt=new THREE.Vector3();
/* a place in `here`, as a place on the screen from -1 to 1 */
const onScreen=v=>v.applyMatrix4(view.here.matrix).project(view.camera);

/* rising numbers, only for things close enough to see */
function drawPops(){
  const spans=$('pops').children,near=texts.filter(t=>apart(t.at,G.player.at)<260).slice(-spans.length);
  for(let i=0;i<spans.length;i++){
    const t=near[i],s=spans[i];
    if(!t){if(s.style.display!=='none')s.style.display='none';continue}
    const {x:tx,y:ty}=fromPlayer(t.at);onScreen(popAt.set(tx,22+(1-t.life)*26,ty));
    // Out of view, such as the pad behind you, it shows just above the crosshair instead.
    const seen=popAt.z<1&&Math.abs(popAt.x)<.9&&Math.abs(popAt.y)<.9;
    const x=seen?popAt.x:0,y=seen?popAt.y:.12+(1-t.life)*.1;
    s.textContent=t.txt;s.style.display='';s.style.color=t.c;s.style.opacity=Math.max(0,Math.min(1,t.life));
    s.style.transform='translate('+((x+1)/2*view.width).toFixed(1)+'px,'+((1-y)/2*view.height).toFixed(1)+'px) translate(-50%,-50%)';
  }
}

/* What Collect would take: in first person the junk under the crosshair, otherwise the junk in front of the player. */
const firstPerson=()=>G.save.zoom===0&&!G.save.driving;
const collectTarget=()=>firstPerson()?aimedJunk(DATA,G,look):junkInFront(DATA,G,look.yaw);

/* The crosshair is in the middle in first person. Zoomed out it glides to the junk Collect would take, or rests in front of the player. */
const aimSpot=new THREE.Vector3(),aimGoal=new THREE.Vector3(),aimShown=new THREE.Vector3();
function placeAim(i,dt){
  const {distance}=view.cam,{a}=G.player,j=i===null?null:fromPlayer(G.junk[i].at),ahead=VIEW.aimReach*.8;
  if(j)aimGoal.set(j.x,Math.min(VIEW.junkHeight[G.junk[i].type]*.6,VIEW.eyeHeight),j.y);else aimGoal.set(Math.cos(a)*ahead,12,Math.sin(a)*ahead);
  if(aimSpot.distanceTo(aimGoal)>300)aimSpot.copy(aimGoal);
  aimSpot.lerp(aimGoal,1-Math.exp(-dt*20));
  onScreen(aimShown.copy(aimSpot));
  const out=aimShown.z<1?Math.min(1,distance/VIEW.camera.minDistance):0,side=n=>Math.max(-.85,Math.min(.85,n))*out/2;
  const across=side(aimShown.x)*view.width,room=Math.max(0,view.width/2-110);
  $('aimText').style.marginLeft=(Math.max(-room,Math.min(room,across))-across).toFixed(1)+'px'; // the words stay on the screen
  $('aimAt').style.transform='translate('+across.toFixed(1)+'px,'+(-side(aimShown.y)*view.height).toFixed(1)+'px)';
}

const PROBLEM={scoopTooSmall:'Too big for this tool',bellyFull:'Backpack full'};
const HOME_WORDS={home:'Home',pad:'Sell pad',spot:'Build pad'};
function drawHud3d(dt){
  const i=collectTarget(),problem=i===null?null:whyNot(DATA,G.save,G.junk[i].type);
  setClass('aimAt','away',sweeping&&!problem);setClass('aim','ok',i!==null&&!problem);setClass('aim','no',problem);
  placeAim(i,dt);
  blockedFor=Math.max(0,blockedFor-dt);
  setText('aimText',problem?PROBLEM[problem]:blockedFor&&i===null?PROBLEM.scoopTooSmall:'');

  // The arrow shows the way to the nearest pad, or to the spot for a new one when there are cubes for it. Small while there is nothing to sell.
  const target=homeTarget(DATA,G);setClass('home','on',target);
  if(target){
    setText('homeText',HOME_WORDS[target.kind]);setText('homeTime',walkText(secondsTo(DATA,G,target)));setClass('home','small',!G.save.slots&&target.kind!=='spot');
    const turn=turnTowards(DATA,G,target.at,look.yaw);$('homeArrow').style.transform='rotate('+turn.toFixed(3)+'rad)';
  }
  showRideButtons();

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
