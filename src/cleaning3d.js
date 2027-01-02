/* How cleaning looks in 3D: junk that flies into the backpack, the sweep, patches that turn green, the glow on the last pieces, the shaking picture, and the clearer sky. */

/* ---- junk on its way into the backpack ---- */
const MOST_FLYING=36,flying=[]; // {at, turn, kind, age}
let packPop=0,golemCrunch=0;
function flyToPack({at,kind}){if(!view3d)return;if(flying.length>=MOST_FLYING)flying.shift();flying.push({at,turn:Math.random()*6.28,kind,age:0})}
const flyMatrix=new THREE.Matrix4(),flyTurn=new THREE.Quaternion(),flyLean=new THREE.Euler(),flyAt=new THREE.Vector3(),flySize=new THREE.Vector3();
/* They are drawn by the meshes of the junk on the ground, after the pieces that lie there. */
function drawFlying(dt){
  const seconds=FEEL.pickup.flySeconds,{a}=G.player,back=firstPerson()?0:-9,high=firstPerson()?6:22,hands=firstPerson()?14:0;
  for(const mesh of view.near.junk.meshes)mesh.count=mesh.lying??mesh.count;
  for(let i=flying.length-1;i>=0;i--){
    const one=flying[i];one.age+=dt;
    if(one.age>=seconds){flying.splice(i,1);packPop=1;continue}
    const t=one.age/seconds,{x,y}=fromPlayer(one.at),go=t*t*(3-2*t),tx=Math.cos(a)*(back+hands),ty=Math.sin(a)*(back+hands);
    // First it is squashed flat, then it stretches upwards, and it gets small just before it goes in.
    const squash=t<.25?1-FEEL.pickup.stretch*Math.sin(t/.25*Math.PI):1+FEEL.pickup.stretch*Math.sin((t-.25)/.75*Math.PI),size=1-.8*t**3,wide=size/Math.sqrt(squash);
    flyAt.set(x+(tx-x)*go,high*go+34*Math.sin(t*Math.PI)*(feel.calm?.4:1),y+(ty-y)*go);
    flyTurn.setFromEuler(flyLean.set(0,one.turn+t*(feel.calm?1:5),t*(feel.calm?0:1.2)));
    flyMatrix.compose(flyAt,flyTurn,flySize.set(wide,size*squash,wide)).premultiply(view.here.matrix);
    const mesh=view.junk[one.kind];if(mesh.count<mesh.instanceMatrix.count){mesh.setMatrixAt(mesh.count++,flyMatrix);mesh.instanceMatrix.needsUpdate=true}
  }
  packPop=Math.max(0,packPop-dt*5);golemCrunch=Math.max(0,golemCrunch-dt*2.2);
}

/* ---- the shaking picture: a spring that is pushed and comes back ---- */
const shaking={at:0,speed:0,side:1};
function nudge(power){const {most}=FEEL.shake,p=power*shakeAmount(feel);if(!p)return;shaking.side=-shaking.side;shaking.speed=Math.max(-most,Math.min(most,shaking.speed-p))}
function shakeCamera(camera,dt){
  const {stiffness,damping}=FEEL.shake;
  if(!shakeAmount(feel))shaking.at=shaking.speed=0;
  for(let left=dt;left>0;left-=1/120){const step=Math.min(left,1/120);shaking.speed+=(-stiffness*shaking.at-damping*shaking.speed)*step;shaking.at+=shaking.speed*step}
  camera.position.y+=shaking.at;camera.rotation.z+=shaking.at*.0025*shaking.side;
}

/* ---- the ground ----
   Where junk lay, a spot of soil shows. When the whole patch is clear the spots grow together and turn green, and tufts of grass come up. */
const blots=startingJunk.map((j,i)=>({at:j.at,i,r:j.r,turn:(i*2.4)%6.28,seen:0,grown:0}));
const tufts=blots.filter(({i})=>i%3===0).map(({at,i,r,turn})=>({at:placeFrom(DATA,frameAt(at),Math.cos(turn)*r,Math.sin(turn)*r),k:0,tuft:i,th:turn/50,s:.8+(i%7)*.13}));
const tuftOf=new Map(tufts.map((t,k)=>[t.tuft,deco.length+k]));
const SOIL=new THREE.Color(VIEW.clean.soil),GRASS=new THREE.Color(VIEW.clean.grass),blotColor=new THREE.Color();
let patchClear=[],patchLeftShown=null,blooms=[]; // blooms: {patch, age}
const blotMatrix=b=>onGround(frameAt(b.at),1,b.turn,Math.max(.001,b.r*(FEEL.bloom.soilSize*b.seen+(FEEL.bloom.grassSize-FEEL.bloom.soilSize)*b.grown)));
const tuftMatrix=(t,grown=blots[t.tuft].grown)=>onGround(frameAt(t.at),0,t.th*50,Math.max(.001,t.s*grown));
const plantMatrix=d=>d.tuft===undefined?onGround(frameAt(d.at),0,d.th*50,d.s):tuftMatrix(d);
function placeBlot(i,grown){
  const b=blots[i],set=view.near.blots;b.seen=G.junk[i].alive?0:1;b.grown=b.seen*grown;
  blotMatrix(b).toArray(set.matrices,16*i);set.stale=true;
  const k=tuftOf.get(i);if(k!==undefined){const plants=view.near.plants;tuftMatrix(tufts[k-deco.length]).toArray(plants.matrices,16*k);plants.stale=true}
}
/* how far the green has come, with a little jump past the end */
const springy=t=>t<=0?0:t>=1?1:feel.calm?t:1+2.2*(t-1)**3+1.2*(t-1)**2;
function drawPatches(dt){
  const {bloom}=FEEL,fresh=patchLeftShown===null;
  if(patchLeftShown!==G.patchLeft){
    patchLeftShown=G.patchLeft;
    G.patches.forEach(({pieces},p)=>{
      const clear=G.patchLeft[p]===0;if(Boolean(patchClear[p])===clear)return;patchClear[p]=clear;
      if(clear&&!fresh)blooms.push({patch:p,age:0});else for(const i of pieces)placeBlot(i,clear?1:0);
    });
  }
  blooms=blooms.filter(one=>{
    const {at,pieces,r}=G.patches[one.patch];if(!patchClear[one.patch])return false;
    one.age+=dt;const done=one.age>=Math.max(bloom.ringSeconds,r/bloom.spreadPerSecond+bloom.seconds);
    for(const i of pieces)placeBlot(i,done?1:springy((one.age-apart(at,blots[i].at)/bloom.spreadPerSecond)/bloom.seconds));
    return!done;
  });
  // the ring that runs out over the patch that was cleared last
  const last=blooms.reduce((a,b)=>!a||b.age<a.age?b:a,null),t=last?last.age/bloom.ringSeconds:1;
  view.ring.visible=t<1;
  if(t<1){const {at,r}=G.patches[last.patch],out=1-(1-t)**2;view.ring.matrix.copy(onGround(frameAt(at),3,0,25+r*1.1*out));view.ring.matrixWorldNeedsUpdate=true;view.ring.material.opacity=(feel.calm?.45:.85)*(1-t)}
}
/* For a game that was just loaded: everything is put in place at once. */
function resetPatches(){patchLeftShown=null;patchClear=[];blooms=[];flying.length=0;cleanShown=null;if(view.near)blots.forEach((_,i)=>placeBlot(i,G.patchLeft[G.junk[i].patch]===0?1:0))}

/* ---- the last few pieces of a patch ---- */
let glowing3=[],glowFor=null;
function drawGlow(){
  if(glowFor!==G.junk){glowFor=G.junk;glowing3=lastPieces(DATA,G)}
  const mesh=view.glow,near=nearnessOf(DATA,FEEL.glow.within),{height,width}=FEEL.glow;mesh.count=0;
  for(const i of glowing3){
    const {at,r}=G.junk[i];if(!isNear(at,G.player.at,near)||mesh.count>=mesh.instanceMatrix.count)continue;
    const beat=feel.calm?1:1+.18*Math.sin(G.time*5+i);
    onGround(frameAt(at),0,i).scale(spotSize.set(width*beat+r*.35,height*(.6+r/30),width*beat+r*.35));mesh.setMatrixAt(mesh.count++,spotMatrix);
  }
  mesh.visible=mesh.count>0;if(mesh.count)mesh.instanceMatrix.needsUpdate=true;
}

/* ---- the sweep: a fan on the ground, as wide and as long as the Scoop reaches, with waves running towards the player ---- */
const FAN={rings:14,sides:16};let fanFor=-1,sweeping=null,fanSeen=0;
function drawSweep(dt){
  const mesh=view.fan,{degrees,range,speed}=sweepPower(DATA,G.save),{rings,sides}=FAN;
  fanSeen+=((sweeping?1:0)-fanSeen)*(1-Math.exp(-dt*14));mesh.visible=fanSeen>.02;
  if(!mesh.visible)return;
  const {position,color}=mesh.geometry.attributes;
  if(fanFor!==G.save.scoop){
    fanFor=G.save.scoop;
    for(let i=0;i<=rings;i++)for(let k=0;k<=sides;k++){const d=range*(.1+.9*i/rings),a=(k/sides-.5)*degrees*RADIANS;position.setXYZ(i*(sides+1)+k,Math.cos(a)*d,2.5-d*d/(2*RUSTY.radius),Math.sin(a)*d)}
    position.needsUpdate=true;
  }
  const run=feel.calm?0:G.time*speed/range*1.3;
  for(let i=0;i<=rings;i++)for(let k=0;k<=sides;k++){
    const wave=((i/rings*2+run)%1)**3,edge=Math.abs(k/sides*2-1)**6,end=i===rings?.55:0,b=fanSeen*(.1+.34*wave+.3*edge+end)*(.35+.65*i/rings);
    color.setXYZW(i*(sides+1)+k,.6,.84,1,Math.min(.9,b));
  }
  color.needsUpdate=true;mesh.rotation.y=firstPerson()?-G.player.a:-playerTurn;
}

/* ---- the air: the cleaner the region around the player, the thinner the haze and the bluer the sky ---- */
const DUSTY=new THREE.Color(SKY),HALFWAY=new THREE.Color(VIEW.clean.halfwaySky),CLEAR=new THREE.Color(VIEW.clean.sky);let cleanShown=null;
function drawAir(dt,behind){
  const goal=G.region<0?0:frac(G.region),{fogFarther,share,smoothing}=VIEW.clean;
  cleanShown=cleanShown===null?goal:cleanShown+(goal-cleanShown)*(1-Math.exp(-dt*smoothing));
  const {scene}=view,thin=1+(fogFarther-1)*cleanShown;
  // From dusty orange through warm cream to blue. Straight to blue would be grey halfway.
  const blue=cleanShown*share*2;if(blue<1)scene.background.copy(DUSTY).lerp(HALFWAY,blue);else scene.background.copy(HALFWAY).lerp(CLEAR,blue-1);
  scene.fog.color.copy(scene.background);
  scene.fog.near=VIEW.fogStartsAt*thin+behind;scene.fog.far=VIEW.fogEndsAt*thin+behind; // it starts behind the player, so zooming out doesn't hide it
}

function makeCleaning(copies){
  const spotShape=new THREE.CircleGeometry(1,9).rotateX(-FLAT),edge=spotShape.attributes.position;
  for(let i=1;i<10;i++){const uneven=i===1||i===9?1:.84+((i*37)%10)*.03;edge.setXYZ(i,edge.getX(i)*uneven,0,edge.getZ(i)*uneven)}
  // Flat ground gets the same light everywhere (see start3d), so it is worked out once here instead of for every pixel.
  const light3=new THREE.Color('#f3dfc4').multiplyScalar(2.1/Math.PI),sunny=new THREE.Color('#ffe2b8').multiplyScalar(2.2/Math.PI*.8/Math.hypot(.5,.8,.45)),lit=light3.add(sunny);
  // Once the whole region is clean, all of its ground is green, and the spots are not needed.
  // Spots lie flat on the ground and over each other, so they are drawn right after it and hide nothing.
  const soil=copies(spotShape,blots.length,new THREE.MeshBasicMaterial({depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}));
  soil.renderOrder=-1;view.ground.renderOrder=-2;soil.setColorAt(0,SOIL);
  view.near.blots=nearby(blots,()=>soil,blotMatrix,{within:2400,shows:b=>b.seen&&!(G.cleared[startingJunk[b.i].region]&&b.grown===1),color:b=>blotColor.copy(SOIL).lerp(GRASS,Math.min(1,b.grown)).multiply(lit).multiplyScalar(.93+(b.i%5)*.035)});

  const light=more=>new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide,...more}),faded=(shape,bright)=>{
    const {position}=shape.attributes,c=[];for(let i=0;i<position.count;i++){const b=bright(position.getX(i),position.getY(i),position.getZ(i));c.push(.5,.8,1,b)}
    shape.setAttribute('color',new THREE.Float32BufferAttribute(c,4));return shape;
  };
  view.ring=new THREE.Mesh(new THREE.RingGeometry(.9,1,48).rotateX(-FLAT),light({color:'#d9f7b0'}));view.ring.matrixAutoUpdate=false;view.ring.visible=false;view.ring.frustumCulled=false;view.scene.add(view.ring);
  const beam=new THREE.CylinderGeometry(.35,1,1,8,4,true).translate(0,.5,0),cyan={vertexColors:true}; // the 4th number of each color is how solid it is
  view.glow=copies(faded(beam,(x,y)=>.7*(1-y)**1.3),60,light(cyan));view.glow.count=0;
  const {rings,sides}=FAN,fan=new THREE.BufferGeometry(),index=[],n=(rings+1)*(sides+1);
  for(let i=0;i<rings;i++)for(let k=0;k<sides;k++){const a=i*(sides+1)+k,b=a+sides+1;index.push(a,b,a+1,a+1,b,b+1)}
  fan.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(n*3),3));fan.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(n*4),4));fan.setIndex(index);
  view.fan=new THREE.Mesh(fan,light(cyan));view.fan.frustumCulled=false;view.fan.visible=false;view.here.add(view.fan);
}
function drawCleaning(dt){drawPatches(dt);drawGlow();drawSweep(dt)}
