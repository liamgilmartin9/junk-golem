/* the 3D scene: built once, then changed to match the running game */
const view={width:0,height:0}; // the size on the page; the rest is added by start3d
const SKY='#c8b8a2';

function start3d(){
  let renderer;
  try{renderer=new THREE.WebGLRenderer({canvas:$('cv3'),antialias:(devicePixelRatio||1)<2,powerPreference:'high-performance'})}
  catch(e){view3d=false;toast('3D doesn\'t work in this browser, so this is the view from above');return}
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(VIEW.upDownView,1,2,5000);
  camera.rotation.order='YXZ';
  scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(SKY,VIEW.fogStartsAt,VIEW.fogEndsAt);
  scene.add(new THREE.HemisphereLight('#efe6d8','#80684f',2.1));
  const sun=new THREE.DirectionalLight('#ffe9c8',2.2);sun.position.set(-.5,.8,.45);scene.add(sun);
  const paint=new THREE.MeshLambertMaterial({vertexColors:true});

  /* many copies of one shape, drawn together */
  const copies=(shape,count,material=paint)=>{
    const m=new THREE.InstancedMesh(shape,material,Math.max(1,count));
    m.count=count;m.frustumCulled=false;scene.add(m);return m;
  };
  scene.add(new THREE.Mesh(worldShape(),paint));
  Object.assign(view,{renderer,scene,camera});

  // The ground of each zone turns green as it is cleaned.
  const ground=ZONES.map((_,z)=>[new THREE.PlaneGeometry(ZW,H),'#fff',[z*ZW+ZW/2,0,H/2],[-FLAT,0,0]]);
  view.ground=new THREE.Mesh(join(ground),paint);scene.add(view.ground);

  // Junk is grouped by type. spots[i] says which copy junk piece i is.
  view.junk={};view.spots=[];view.shownJunk=[];
  startingJunk.forEach(j=>{const k=view.junk[j.type]??={count:0};view.spots.push(k.count++)});
  for(const type in view.junk)view.junk[type].mesh=copies(JUNK_SHAPES[type](),view.junk[type].count);
  startingJunk.forEach(placeJunk);
  // Junk is only drawn when some of it could be on screen.
  for(const type in view.junk){const m=view.junk[type].mesh;m.computeBoundingSphere();m.boundingSphere.radius+=UP.magnet.range;m.frustumCulled=true}

  view.helpers=copies(helperShape(),topLevel(DATA,'helper'));
  view.loads=copies(join([[boxShape(12,9,12),'#a08562',[0,34,0]]]),topLevel(DATA,'helper'));
  makeGolem();
  view.poles=copies(millPole(),MILLS.length);view.blades=copies(millBlades(),MILLS.length);
  MILLS.forEach((m,i)=>view.poles.setMatrixAt(i,spot(m.x,0,m.y,0)));
  view.sprouts=copies(sproutShape(),deco.length);view.trees=copies(treeShape(),deco.length);
  view.bits=copies(new THREE.BoxGeometry(1,1,1),120,new THREE.MeshBasicMaterial());view.bits.count=0;

  const drops=[],random=seededRandom(3);
  for(let i=0;i<220;i++){const x=random()*500-250,y=random()*300,z=random()*500-250;drops.push(x,y,z,x-1,y+13,z)}
  const rainShape=new THREE.BufferGeometry();rainShape.setAttribute('position',new THREE.Float32BufferAttribute(drops,3));
  view.rain=new THREE.LineSegments(rainShape,new THREE.LineBasicMaterial({color:'#aad2ff',transparent:true,opacity:.6}));
  view.rain.frustumCulled=false;view.rain.visible=false;scene.add(view.rain);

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
  camera.fov=Math.min(98,Math.max(VIEW.upDownView,needed));
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(VIEW.sharpestPixels,devicePixelRatio||1));renderer.setSize(r.width,r.height,false);
}

/* where a copy stands: place, turn to the side, size */
const spotMatrix=new THREE.Matrix4(),spotTurn=new THREE.Quaternion(),spotAt=new THREE.Vector3(),spotSize=new THREE.Vector3(),UP_AXIS=new THREE.Vector3(0,1,0);
function spot(x,y,z,turn,size=1){return spotMatrix.compose(spotAt.set(x,y,z),spotTurn.setFromAxisAngle(UP_AXIS,turn),spotSize.set(size,size,size))}

function placeJunk(j,i){
  const {mesh}=view.junk[j.type];
  mesh.setMatrixAt(view.spots[i],spot(j.x,0,j.y,-j.rot,j.alive?1:0));mesh.instanceMatrix.needsUpdate=true;
  view.shownJunk[i]=j;
}

/* Zone names over the gates, readable from both sides, and names at the base. One picture holds all the names. */
const SIGN={width:512,height:64};
function makeSigns(){
  const canvas=document.createElement('canvas'),rows=ZONES.length+1;canvas.width=SIGN.width;canvas.height=SIGN.height*rows;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const position=[],uv=[],add=(row,x,y,z,facing,wide)=>{ // facing: 1 is read while walking along the zones, -1 while walking back
    const tall=wide*SIGN.height/SIGN.width,corner=(right,up)=>{position.push(x,y+up*tall/2,z+right*wide/2*facing);uv.push((right+1)/2,1-(row+(1-up)/2)/rows)};
    corner(-1,-1);corner(1,-1);corner(1,1);corner(-1,-1);corner(1,1);corner(-1,1);
  };
  for(let z=1;z<ZONES.length;z++){add(z,z*ZW-7,138,H/2,1,200);add(z-1,z*ZW+7,138,H/2,-1,200)}
  const post=BASE.squishRadius*.72+9;
  add(rows-1,BASE.x+post,122,BASE.y,-1,112);add(0,BASE.x-post+4,164,BASE.y,-1,200);
  const shape=new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute(position,3));shape.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const paint=new THREE.MeshBasicMaterial({map:texture});
  // A sign right in front of the camera would fill the screen, so the nearest part is left out.
  paint.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('void main() {','void main() {\n#ifdef USE_FOG\nif(vFogDepth<90.)discard;\n#endif')};
  view.scene.add(new THREE.Mesh(shape,paint));
  view.signs={canvas,texture};
}
function drawSigns(){
  const {canvas,texture}=view.signs,c=canvas.getContext('2d'),{width:w,height:h}=SIGN;
  [...ZONES.map((zone,z)=>zone.name+(G.cleared[z]?'  (clean)':'')),'SQUISH'].forEach((name,i)=>{
    c.fillStyle='#4a4038';c.fillRect(0,i*h,w,h);c.strokeStyle='#8a7a68';c.lineWidth=6;c.strokeRect(3,i*h+3,w-6,h-6);
    c.fillStyle='#f6f0e1';c.font='800 44px "Baloo 2",system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(name,w/2,i*h+h/2+3);
  });
  texture.needsUpdate=true;
}

/* ground, plants and signs only change when a zone gets cleaner */
function drawZones(){
  const c=new THREE.Color(),colors=view.ground.geometry.attributes.color;
  for(let z=0;z<ZONES.length;z++){c.setStyle(mix(frac(z)));for(let i=0;i<6;i++)colors.setXYZ(z*6+i,c.r,c.g,c.b)}
  colors.needsUpdate=true;
  let sprouts=0,trees=0;view.treeTrunks=[];
  for(const d of deco){
    const f=frac(d.z);if(f<d.th||f===0)continue;
    if(d.k===2){view.trees.setMatrixAt(trees++,spot(d.x,0,d.y,d.th*50,d.s));view.treeTrunks.push({x:d.x,y:d.y,r:12*d.s,height:62*d.s})}
    else view.sprouts.setMatrixAt(sprouts++,spot(d.x,0,d.y,d.th*50,d.s));
  }
  view.trees.count=trees;view.sprouts.count=sprouts;
  view.trees.instanceMatrix.needsUpdate=view.sprouts.instanceMatrix.needsUpdate=true;
  drawSigns();
}
