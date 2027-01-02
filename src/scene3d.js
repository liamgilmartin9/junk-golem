/* the 3D scene: built once, then changed to match the running game */
const view={width:0,height:0}; // the size on the page; the rest is added by start3d
const SKY='#d2a87c'; // dusty orange, and the fog is the same

function start3d(){
  let renderer;
  try{renderer=new THREE.WebGLRenderer({canvas:$('cv3'),antialias:(devicePixelRatio||1)<2,powerPreference:'high-performance'})}
  catch(e){view3d=false;toast('3D doesn\'t work in this browser, so this is the view from above');return}
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(VIEW.upDownView,1,2,16000);
  camera.rotation.order='YXZ';
  scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(SKY,VIEW.fogStartsAt,VIEW.fogEndsAt);
  /* Everything near the player hangs in `here`, which follows its frame: x is ahead, y is up and z is right. The sun goes along, so the far side isn't dark. */
  const here=new THREE.Group();here.matrixAutoUpdate=false;scene.add(here);here.add(camera);
  const sky=new THREE.HemisphereLight('#f3dfc4','#80684f',2.1),sun=new THREE.DirectionalLight('#ffe2b8',2.2);
  sky.position.set(0,1,0);sun.position.set(-.5,.8,.45);here.add(sky,sun,sun.target);
  const paint=new THREE.MeshLambertMaterial({vertexColors:true}),distant=hazy(new THREE.MeshLambertMaterial({vertexColors:true}));

  /* many copies of one shape, drawn together */
  const copies=(shape,count,material=paint,parent=scene)=>{
    const m=new THREE.InstancedMesh(shape,material,Math.max(1,count));
    m.count=count;m.frustumCulled=false;parent.add(m);return m;
  };
  Object.assign(view,{renderer,scene,camera,here});

  // The ground of each region turns green as it is cleaned. Each corner is a bit lighter or darker, so walking shows.
  const {shape:ground,places}=planetShape(),shade=seededRandom(5);
  view.ground=new THREE.Mesh(ground,paint);scene.add(view.ground);
  view.corners=REGIONS.map(()=>[]);view.groundShown=[];
  places.forEach((at,i)=>view.corners[regionAt(DATA,at)].push([i,.9+shade()*.2]));
  scene.add(new THREE.Mesh(worldShape(),paint));

  // Of everything else, only what is near is drawn. Each kind below is a list of things, and one mesh for each shape.
  const shapes=(list,kind,shape,material,spare=0)=>{
    const many={};for(const one of list)many[one[kind]]=(many[one[kind]]??0)+1;
    return Object.fromEntries(Object.keys(many).map(k=>[k,copies(shape(k),many[k]+spare,material)]));
  };
  const junkMeshes=shapes(startingJunk,'type',k=>JUNK_SHAPES[k](),paint,MOST_FLYING),mounds=rocks.filter(r=>r.shape!=='landmark'),rockMeshes=shapes(mounds,'shape',k=>ROCK_SHAPES[k](),distant);
  const sprouts=copies(sproutShape(),1900),trees=copies(treeShape(),300),pebbles=copies(new THREE.BoxGeometry(1,1,1),700,new THREE.MeshLambertMaterial({color:'#8a6e54'})),ridge=copies(ridgeShape(),ridges.length,distant);
  const tint=new THREE.Color();
  view.near={
    junk:nearby(startingJunk,j=>junkMeshes[j.type],junkMatrix,{shows:(_,i)=>G.junk[i].alive,tall:120}),
    rocks:nearby(mounds,r=>rockMeshes[r.shape],r=>onGround(frameAt(r.at),0,r.turn,r.size),{tall:900}),
    ridges:nearby(ridges,()=>ridge,r=>onGround(frameAt(r.at),0,r.turn,r.size),{tall:140,shows:ridgeStands,color:r=>tint.set(REGIONS[r.region].ground).multiplyScalar(.8)}),
    plants:nearby([...deco,...tufts],d=>d.k===2?trees:sprouts,plantMatrix,{within:1700,shows:d=>{if(d.tuft!==undefined)return blots[d.tuft].grown>0;const f=frac(d.region);return f>=d.th&&f>0}}),
    stones:nearby(stones,()=>pebbles,s=>onGround(frameAt(s.at),1,s.turn,1).scale(spotSize.set(4+s.size*9,3+s.size*3,4+s.size*7)),{within:1000}),
  };
  view.near.junk.spare=MOST_FLYING;
  view.junk=junkMeshes;view.shownJunk=startingJunk.slice();view.trees=trees;view.sprouts=sprouts;

  makeCleaning(copies);resetPatches();
  makePlayer();makeGolem();makeShip();
  {const many=MILLS.length+AUTO.limits.machines;view.poles=copies(millPole(),many);view.blades=copies(millBlades(),many)}
  MILLS.forEach((at,i)=>view.poles.setMatrixAt(i,onGround(frameAt(at))));
  makeFactory(copies);makePads(copies);makeVehicles(copies);
  view.bits=copies(new THREE.BoxGeometry(1,1,1),180,new THREE.MeshBasicMaterial());view.bits.count=0;

  const drops=[],random=seededRandom(3);
  for(let i=0;i<220;i++){const x=random()*500-250,y=random()*300,z=random()*500-250;drops.push(x,y,z,x-1,y+13,z)}
  const rainShape=new THREE.BufferGeometry();rainShape.setAttribute('position',new THREE.Float32BufferAttribute(drops,3));
  view.rain=new THREE.LineSegments(rainShape,new THREE.LineBasicMaterial({color:'#aad2ff',transparent:true,opacity:.6}));
  view.rain.frustumCulled=false;view.rain.visible=false;here.add(view.rain);

  makeSigns();
  document.fonts?.ready?.then(drawSigns);
  $('pops').innerHTML='<span></span>'.repeat(8);
  document.body.classList.add('v3');
  new ResizeObserver(resize3d).observe($('cv3'));
  startInput3d();
}

function resize3d(){
  const r=$('cv3').getBoundingClientRect(),{camera,renderer}=view;
  view.width=r.width;view.height=r.height;if(!r.width||!r.height)return;
  camera.aspect=r.width/r.height;
  // A tall phone screen gets a taller view, so it isn't like looking through a slit.
  const needed=2*Math.atan(Math.tan(VIEW.narrowestSidewaysView*Math.PI/360)/camera.aspect)*180/Math.PI;
  camera.fov=view.fov=Math.min(98,Math.max(VIEW.upDownView,needed));
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(VIEW.sharpestPixels,devicePixelRatio||1));renderer.setSize(r.width,r.height,false);
}

/* Fog that never quite hides it, so big things show far away as soft shapes. */
function hazy(material,most=VIEW.mostHaze){
  material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
#ifdef USE_FOG
gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,min(${most.toFixed(2)},smoothstep(fogNear,fogFar,vFogDepth)));
#endif`)};
  material.customProgramCacheKey=()=>'hazy'+most;
  return material;
}

/* where something stands in `here` or in a frame: place, turn to the side, size */
const spotMatrix=new THREE.Matrix4(),spotTurn=new THREE.Quaternion(),spotAt=new THREE.Vector3(),spotSize=new THREE.Vector3(),UP_AXIS=new THREE.Vector3(0,1,0);
function spot(x,y,z,turn,size=1){return spotMatrix.compose(spotAt.set(x,y,z),spotTurn.setFromAxisAngle(UP_AXIS,turn),spotSize.set(size,size,size))}

/* The same for a place on the planet: its frame, how high, turn to the side, size. */
const frameMatrix=new THREE.Matrix4(),axisX=new THREE.Vector3(),axisY=new THREE.Vector3(),axisZ=new THREE.Vector3();
function frameOnPlanet(frame){
  const {at,east}=frame,r=RUSTY.radius;
  return frameMatrix.makeBasis(axisX.set(...east),axisY.set(...at),axisZ.set(...rightOf(frame))).setPosition(at[0]*r,at[1]*r,at[2]*r);
}
const onGround=(frame,up=0,turn=0,size=1)=>spot(0,up,0,turn,size).premultiply(frameOnPlanet(frame));

/* A list of things of which only the near ones are drawn. meshOf: which mesh draws it, matrixOf: where it stands.
   shows: should it be there at all? within: how far away it is drawn. Without that, as far as something this `tall` can be seen over the horizon. */
function nearby(list,meshOf,matrixOf,{shows=()=>true,within,tall,color}){
  const matrices=new Float32Array(16*list.length),meshes=[...new Set(list.map(meshOf))];
  list.forEach((one,i)=>matrixOf(one,i).toArray(matrices,16*i));
  return{list,meshOf,matrixOf,matrices,meshes,shows,within,tall,color,stale:true};
}
function fillNear(set,player,eyeHigh){
  const overHorizon=high=>RUSTY.radius*Math.acos(RUSTY.radius/(RUSTY.radius+high)),range=set.within??Math.min(VIEW.farthestThings,overHorizon(eyeHigh)+overHorizon(set.tall))+300;
  const nearness=nearnessOf(DATA,range);
  for(const m of set.meshes)m.count=0;
  set.list.forEach((one,i)=>{
    if(!isNear(one.at,player.at,nearness)||!set.shows(one,i))return;
    const m=set.meshOf(one),{array}=m.instanceMatrix;if(16*m.count>=array.length)return;
    if(set.color)m.setColorAt(m.count,set.color(one));
    for(let k=0;k<16;k++)array[16*m.count+k]=set.matrices[16*i+k];
    m.count++;
  });
  for(const m of set.meshes){
    m.lying=m.count; // only what is drawn goes to the graphics card
    for(const list of[m.instanceMatrix,m.instanceColor])if(list){list.clearUpdateRanges();list.addUpdateRange(0,(m.count+(set.spare??0))*list.itemSize);list.needsUpdate=true}
  }
  set.stale=false;
}
/* Looks again what is near after moving or zooming a bit, or when a list changed. */
let filledAt=null,filledHigh=0;
function fillAllNear(player,eyeHigh){
  const moved=!filledAt||apart(filledAt,player.at)>120||Math.abs(eyeHigh-filledHigh)>60+filledHigh*.2;
  if(moved){filledAt=player.at;filledHigh=eyeHigh}
  for(const kind in view.near)if(moved||view.near[kind].stale)fillNear(view.near[kind],player,eyeHigh);
}

/* collected and pulled junk */
function placeJunk(j,i){
  const set=view.near.junk;
  if(set.list===startingJunk)set.list=startingJunk.slice();set.list[i]=j;
  if(Boolean(j.alive)!==Boolean(view.shownJunk[i].alive)){placeBlot(i,0);if(j.alive)riseUp(i)}view.shownJunk[i]=j;placePiece(i);
}
const junkMatrix=(j,i)=>{const [wide,high]=pieceSize({...j,i});return onGround(frameAt(j.at),0,-j.rot).scale(spotSize.set(wide,high,wide))};
function placePiece(i){const set=view.near.junk;junkMatrix(set.list[i],i).toArray(set.matrices,16*i);set.stale=true}

/* The small SQUISH pads of the regions: a ring like the one at the base, with one arm that holds the press. Where one can be built, a see-through one shows the spot. */
const padShape=()=>{const r=DATA.cleaning.pads.radius;return join([
  [tube(r,r+4,2.4,24),'#c9a24a',[0,1.2,0]],[tube(r-7,r-7,2,24),'#7c7a70',[0,2.2,0]],[boxShape(12,112,16),'#5f6360',[-r+4,56,0]],[boxShape(r+12,12,18),'#6d716d',[-r/2+6,114,0]],
  [tube(7,7,22),'#a3a19c',[0,98,0]],[boxShape(44,10,44),'#8a8478',[0,84,0]],[boxShape(46,3,46),'#c9a24a',[0,79,0]],[tube(3,5,110,8),'#5f6360',[-r+4,166,0]],[boxShape(28,13,28),'#c9a24a',[-r+4,226,0]],
])};
function makePads(copies){
  const shape=padShape();
  view.pads=copies(shape,REGIONS.length);view.pads.count=0;
  view.padGhost=copies(shape,1,new THREE.MeshBasicMaterial({color:'#f2b632',transparent:true,opacity:.34,depthWrite:false}));view.padGhost.count=0;
  // Sell value shows on the mast of the base: a golden ring for every big jump.
  view.sellRings=copies(join([[new THREE.TorusGeometry(20,4.5,6,16),GOLD,[0,0,0],[FLAT,0,0]]]),topLevel(DATA,'squish'));view.sellRings.count=0;
}
function drawPads(){
  const near=at=>apart(at,G.player.at)<VIEW.farthestThings,{pads,padGhost,sellRings}=view,add=(mesh,matrix)=>{mesh.setMatrixAt(mesh.count++,matrix);mesh.instanceMatrix.needsUpdate=true};
  pads.count=padGhost.count=sellRings.count=0;
  REGIONS.forEach((_,z)=>{const at=padSpot(DATA,z);if(at&&G.save.pads[z]&&near(at.at))add(pads,onGround(at))});
  const z=padToBuild(DATA,G);if(z!==null&&near(padSpot(DATA,z).at))add(padGhost,onGround(padSpot(DATA,z)));
  if(near(BASE_FRAME.at))for(let i=0;i<looksLevel(DATA,G.save.squish,9);i++)add(sellRings,spot(-BASE.squishRadius*.72,200+i*34,0,0).premultiply(frameOnPlanet(BASE_FRAME)));
}

/* The crashed ship. It really stands on the mountain, but from far away it is drawn closer, so the planet doesn't hide it (see landmarkSpot in src/logic/regions.js). */
const SHIP_FRAME=frameTowards(DATA,BASE_FRAME,LANDMARK);
function makeShip(){
  view.ship=new THREE.Mesh(shipShape(),hazy(new THREE.MeshLambertMaterial({vertexColors:true}),LANDMARK.mostHaze));view.ship.matrixAutoUpdate=false;view.ship.frustumCulled=false;view.scene.add(view.ship);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const c=canvas.getContext('2d'),glow=c.createRadialGradient(32,32,0,32,32,32);
  glow?.addColorStop(0,'#ffb765');glow?.addColorStop(.25,'#ff9a4a66');glow?.addColorStop(1,'#ff9a4a00');c.fillStyle=glow;c.fillRect(0,0,64,64);
  view.lamp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false,fog:false,opacity:.9}));
  view.lamp.position.set(...SHIP_LAMP);view.lamp.scale.setScalar(700);view.ship.add(view.lamp);
}
function drawShip(player){
  const seems=landmarkSpot(DATA,player),share=Math.hypot(seems.x,seems.y)/(seems.away*RADIANS*RUSTY.radius||1),back=localSpot(DATA,SHIP_FRAME,player.at);
  view.ship.matrix.copy(onGround(share<1?moveFrame(DATA,SHIP_FRAME,back.x*(1-share),back.y*(1-share)):SHIP_FRAME));view.ship.matrixWorldNeedsUpdate=true;
}

/* everything that never changes: the base, and the posts of the signs */
function worldShape(){
  const at=(frame,shape)=>shape.applyMatrix4(frameOnPlanet(frame));
  const posts=signSpots.map(({at:place})=>at(frameAt(place),join([[boxShape(12,190,12),'#5f5348',[0,95,0]]])));
  return joinShapes([at(BASE_FRAME,join(baseShape())),at(shedPlace(DATA),garageShape()),at(garagePlace(DATA),garageMat()),...posts]);
}

/* Signs along every border, with the name of the region behind them, and names at the base. One picture holds all the names. */
const SIGN={width:512,height:128};
function makeSigns(){
  const canvas=document.createElement('canvas'),rows=REGIONS.length+2;canvas.width=SIGN.width;canvas.height=SIGN.height*rows;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const position=[],uv=[],corner3=new THREE.Vector3();
  // x, y: a little away from the frame, angle: which way you look when you read it
  const add=(row,frame,x,high,y,angle,wide)=>{
    const tall=wide*SIGN.height/SIGN.width,m=frameOnPlanet(frame),corner=(right,up)=>{
      corner3.set(x-Math.sin(angle)*right*wide/2,high+up*tall/2,y+Math.cos(angle)*right*wide/2).applyMatrix4(m);
      position.push(corner3.x,corner3.y,corner3.z);uv.push((right+1)/2,1-(row+(1-up)/2)/rows);
    };
    corner(-1,-1);corner(1,-1);corner(1,1);corner(-1,-1);corner(1,1);corner(-1,1);
  };
  for(const {at,next,sides} of signSpots){
    const frame=frameAt(at),along=localSpot(DATA,frame,next),angle=Math.atan2(along.y,along.x);
    for(const side of[0,1]){const towards=angle+(side?1:-1)*Math.PI/2;add(sides[side],frame,-Math.cos(towards)*8,190,-Math.sin(towards)*8,towards,210)} // read while walking into that region
  }
  const post=BASE.squishRadius*.72+9;
  add(rows-2,BASE_FRAME,post,122,0,Math.PI,112);add(rows-2,BASE_FRAME,-post,122,0,0,112);
  add(rows-1,shedPlace(DATA),Math.cos(GARAGE_FACES)*32,58,Math.sin(GARAGE_FACES)*32,GARAGE_FACES+Math.PI,62);
  const shape=new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute(position,3));shape.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const paint=new THREE.MeshBasicMaterial({map:texture});
  // A sign right in front of the camera would fill the screen, so the nearest part is left out.
  paint.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('void main() {','void main() {\n#ifdef USE_FOG\nif(vFogDepth<90.)discard;\n#endif')};
  view.scene.add(new THREE.Mesh(shape,paint));
  view.signs={canvas,texture,shown:''};
}
function drawSigns(again){
  const {canvas,texture}=view.signs,c=canvas.getContext('2d'),{width:w,height:h}=SIGN;
  const rows=[...REGIONS.map((region,z)=>[region.name,G.cleared[z]?'Clean!':regionOpen(DATA,G.save,z)?'':'Needs the '+TOOLS[toolFor(region.needsScoop)].name]),['SQUISH',''],['GARAGE','']];
  if(!again&&view.signs.shown===rows.join())return;view.signs.shown=rows.join();
  rows.forEach(([name,more],i)=>{
    c.fillStyle='#4a4038';c.fillRect(0,i*h,w,h);c.strokeStyle='#8a7a68';c.lineWidth=8;c.strokeRect(4,i*h+4,w-8,h-8);
    c.textAlign='center';c.textBaseline='middle';
    c.fillStyle='#f6f0e1';c.font='800 '+(more?60:72)+'px "Baloo 2",system-ui,sans-serif';c.fillText(name,w/2,i*h+h*(more?.36:.55));
    if(more){c.fillStyle='#d9c8ae';c.font='700 38px "Baloo 2",system-ui,sans-serif';c.fillText(more,w/2,i*h+h*.74)}
  });
  texture.needsUpdate=true;
}

/* The ground and plants change when a region gets a bit cleaner. */
function drawRegions(){
  const c=new THREE.Color(),colors=view.ground.geometry.attributes.color;
  REGIONS.forEach((_,z)=>{
    const green=frac(z)===1?50:Math.floor(frac(z)*50);if(view.groundShown[z]===green)return;
    view.groundShown[z]=green;c.setStyle(mix(green/50,z));
    for(const [i,shade] of view.corners[z])colors.setXYZ(i,c.r*shade,c.g*shade,c.b*shade);
    colors.needsUpdate=true;view.near.plants.stale=true;
  });
}
