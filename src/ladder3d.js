/* The shared look ladder in 3D (data/lookladder.json, src/logic/look-ladder.js): one paint for everything that goes up it, the moment something gets a new look, its glow and particles, and small pictures for the Shop.
   A model is a list of pieces like the parts of join(), each with one more thing at the end, its traits:
     shine: 0 to 1, how much it is polished metal. glow: 0 to 1, a light in the color the player chose for the visor
     move: how it moves (MOVES), around `pivot`, which is the middle of the piece if left out
     stays: true for a piece that doesn't fly in at a new look. of: on a figure, which upgrade the piece belongs to
   The graphics card does all the moving, so each model stays one piece to draw. */
const LOOKS_LADDER=DATA.lookladder;
const MOVES={still:0,press:1,turn:2,wheel:3,hover:4,back:5,tumble:6};

/* Joins the pieces, and writes their traits into every corner. flies: does a piece with these traits fly in at a new look? */
function ladderShape(pieces,flies=({stays})=>!stays){
  const shape=join(pieces),trait=[],pivots=[];
  pieces.forEach(([g,,at=[0,0,0],,,traits={}],k)=>{
    const {glow=0,move='still',pivot=at,shine=0}=traits,late=flies(traits)?(k*.618)%1:-1; // parts bolt on one after another
    for(let i=(g.index??g.attributes.position).count;i>0;i--){trait.push(shine,glow,MOVES[move],late);pivots.push(...pivot)}
  });
  shape.setAttribute('trait',new THREE.Float32BufferAttribute(trait,4));shape.setAttribute('pivot',new THREE.Float32BufferAttribute(pivots,3));
  return shape;
}
/* a straight piece from one place to another, as the start of a piece: shape, color, place and turn */
function barFrom(from,to,color,thick=6,deep=thick,round=0){
  const a=new THREE.Vector3(...from),b=new THREE.Vector3(...to),way=b.clone().sub(a),long=way.length(),e=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP_AXIS,way.normalize()));
  return[round?tube(thick/2,deep/2,long,round):boxShape(thick,long,deep),color,a.add(b).multiplyScalar(.5).toArray(),[e.x,e.y,e.z]];
}

/* The paint: matte as everything else, except where a piece shines or glows. No real lights and no pictures: what polished metal mirrors is worked out from the way it faces. */
function ladderPaint(){
  const paint=new THREE.MeshLambertMaterial({vertexColors:true}),now={uBuild:{value:1},uFly:{value:LOOKS_LADDER.tierUp.flyFrom},uPress:{value:0},uTurn:{value:0},uBob:{value:0},uGlow:{value:new THREE.Color()},uUp:{value:new THREE.Vector3(0,1,0)}};
  paint.now=now;
  paint.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,now);
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
attribute vec4 trait;attribute vec3 pivot;uniform float uBuild,uFly,uPress,uTurn,uBob;varying vec2 vTrait;
vec3 ladderTurn(vec3 v){
  float k=trait.z,a=k<4.5?uTurn:k<5.5?-uTurn*.7:uTurn*1.3,c=cos(a),s=sin(a);
  if(k<1.5)return v;
  if(k>2.5&&k<3.5)return vec3(c*v.x-s*v.y,s*v.x+c*v.y,v.z);
  if(k>5.5)return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);
  return vec3(c*v.x+s*v.z,v.y,c*v.z-s*v.x);
}`).replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=ladderTurn(objectNormal);').replace('#include <begin_vertex>',`#include <begin_vertex>
vTrait=trait.xy;
{
  vec3 off=ladderTurn(transformed-pivot);
  float late=trait.w,t=late<0.?1.:clamp((uBuild-late*.55)/.45,0.,1.),u=t-1.,come=1.+2.2*u*u*u+1.2*u*u;
  transformed=pivot+off*clamp(t*3.,0.,1.)+normalize(vec3(pivot.x,50.,pivot.z))*uFly*(1.-come);
  if(trait.z>.5&&trait.z<1.5)transformed.y+=uPress;
  if(trait.z>3.5)transformed.y+=uBob;
}`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vTrait;uniform vec3 uGlow,uUp;').replace('#include <opaque_fragment>',`{
  vec3 toEye=normalize(vViewPosition),mirrored=reflect(-toEye,normal);
  float high=dot(mirrored,normalize((viewMatrix*vec4(uUp,0.)).xyz)),hit=0.;
#if NUM_DIR_LIGHTS>0
  hit=pow(max(dot(mirrored,directionalLights[0].direction),0.),14.);
#endif
  vec3 seen=mix(vec3(.2,.14,.1),vec3(1.,.86,.66),smoothstep(-.2,.3,high));seen=mix(seen,vec3(.62,.72,.84),smoothstep(.45,.95,high));
  outgoingLight=mix(outgoingLight,diffuseColor.rgb*seen*1.25+hit*.8,vTrait.x);
  outgoingLight=mix(outgoingLight,uGlow*(.85+.6*max(0.,dot(normal,toEye))),vTrait.y);
}
#include <opaque_fragment>`);
  };
  paint.customProgramCacheKey=()=>'ladder';
  return paint;
}

/* ---- everything that goes up the ladder ----
     level: of the upgrade it follows. tierShape: a model of one look, for its picture. made: what else that model depends on, as text. behind: its picture is made from behind
     hidden: why the player can't see it now, such as "Go and see your golem", or nothing when they can */
/* a rover that isn't built yet still has pictures */
const roverNow=()=>G.save.vehicles.rover??{look:DATA.looks.rover.start};
const roverItem=(track,name)=>({name,level:()=>G.save.vehicles.rover?.[track]??0,tierShape:tier=>{const{bones,parts}=roverFigure(roverNow(),{...vehicleTiers('rover'),[track]:tier});return ladderShape(parts.filter(([bone])=>bone!=='flame').map(([,...part])=>part),()=>false)},made:()=>Object.values(roverNow().look).join()+Object.values(vehicleTiers('rover')).join(),
  hidden:()=>G.save.driving==='rover'||!G.parked.rover||apart(G.parked.rover.at,G.player.at)<=LOOKS_LADDER.tierUp.within?'':'Go and see your rover',behind:track!=='speed'});
const wornItem=(id,name,level,behind=false)=>({name,level,tierShape:tier=>wornShape(id,tier),made:()=>Object.values(G.save.look).join(),hidden:()=>G.save.zoom===0&&!G.save.driving?'Zoom out to see it':'',behind});
const LADDER_ITEMS={
  squish:{name:'Squisher',level:()=>G.save.squish,tierShape:tier=>squisherModel(tier).shape,keeps:true,hidden:()=>nearestPad(DATA,G.save,G.player.at).away>LOOKS_LADDER.tierUp.within?'Go and see your squisher':''},
  scoop:wornItem('scoop','Tool',()=>G.save.scoop),
  belly:wornItem('belly','Backpack',()=>G.save.belly,true),
  wheels:wornItem('wheels','Boots',()=>G.save.wheels),
  golem:{name:'Golem',level:()=>G.save.golem,tierShape:tier=>ladderShape(golemFigure(G.save.golemLook,tier).parts.filter(([bone])=>!bone.startsWith('load')).map(([,...part])=>part),()=>false),made:()=>Object.values(G.save.golemLook).join(),hidden:()=>apart(G.companion.at,G.player.at)>LOOKS_LADDER.tierUp.within?'Go and see your golem':''},
  'rover.speed':roverItem('speed','Rover engine'),'rover.cargo':roverItem('cargo','Rover cargo bed'),'rover.power':roverItem('power','Rover boost'),
  wind:{name:'Windmill',level:()=>G.save.wind,tierShape:tier=>millPicture(tier),hidden:()=>nearestMill().away>LOOKS_LADDER.tierUp.within?'Go and see your windmills':''},
  magnet:wornItem('magnet','Magnet Arm',()=>G.save.magnet),
};
const tierName=tier=>tier===null?'None yet':LOOKS_LADDER.tiers[tier].name;
const looksNow={},looksForced={}; // what is shown now, and what ?looks wants to show
const lookGoal=id=>looksForced[id]??lookTier(DATA,id,LADDER_ITEMS[id].level());
/* After loading or starting over everything just is as it should be, without a moment. */
function resetLooks(){partShown=null;for(const id in LADDER_ITEMS)looksNow[id]=calmLook(lookGoal(id));hideLookCard()}
/* near: can the player see it well now? Moments wait for each other, so each gets its name on the screen. Returns what is shown. */
function keepLook(id,dt,near){
  const now=looksNow[id]??=calmLook(lookGoal(id)),skip=skipLook&&now.age!==null,{started,state}=stepLook(DATA,now,{calm:feel.calm,dt,goal:lookGoal(id),near:near&&!lookCardFor&&!menuOpen()&&!unlocking,skip});
  looksNow[id]=state;if(skip)skipLook=false;
  if(started)showNewLook(id,state.tier);
  return state;
}

/* ---- the moment of a new look: its name on the screen. It never stops the player. ---- */
let skipLook=false,lookCardFor=0;
function showNewLook(id,tier){
  setText('newLookItem',LADDER_ITEMS[id].name+', look '+(tier+1)+' of '+LOOKS_LADDER.tiers.length);setText('newLookName',tierName(tier));
  setClass('newLook','on',true);setClass('app','newlook',true);lookCardFor=LOOKS_LADDER.tierUp.nameSeconds;newLookSound(tier);nudge(FEEL.shake.crunch);
}
function hideLookCard(){lookCardFor=0;setClass('newLook','on',false);setClass('app','newlook',false)}
function keepLookCard(dt){if(lookCardFor&&(lookCardFor-=dt)<=0)hideLookCard()}
/* A tap on the name, or Enter or Esc, goes straight to the end. */
function skipNewLook(){if(!lookCardFor)return;skipLook=Object.values(looksNow).some(({age})=>age!==null);hideLookCard()}
$('newLook').addEventListener('click',skipNewLook);
/* Bought while it can't be seen: the message says there is something to see. */
function newLookFar(id,from,to){
  if(!view3d||id==='scoop')return;const tier=lookTier(DATA,id,to),why=LADDER_ITEMS[id].hidden();
  if(tier!==lookTier(DATA,id,from)&&why)toast((UP[id]??LADDER_ITEMS[id]).name+' level '+to+'. '+why+': '+tierName(tier)+'!');
}

/* ---- glow, steam, sparks and motes: soft round spots that face the camera, all drawn in one go and only near the player ---- */
function makeLadder(copies){
  const spotShape=new THREE.RingGeometry(.001,1,14,4),{position}=spotShape.attributes;
  spotShape.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:position.count},(_,i)=>Array(3).fill(Math.max(0,1-Math.hypot(position.getX(i),position.getY(i)))**2.2)).flat(),3)); // added to the picture, so black is nothing
  const {most}=LOOKS_LADDER.particles;
  view.haze=copies(spotShape,most+18,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
  view.haze.count=0;view.haze.setColorAt(0,new THREE.Color());view.haze.renderOrder=2;
}
/* every frame: start with none, and show the ones that were added. The limit for particles is for everything together. */
let particlesLeft=0;
function startHaze(){view.haze.count=0;particlesLeft=LOOKS_LADDER.particles.most}
function showHaze(){const {haze}=view;haze.visible=haze.count>0;if(haze.count){haze.instanceMatrix.needsUpdate=true;haze.instanceColor.needsUpdate=true}}
const hazeColor=new THREE.Color(),hazeAt=new THREE.Matrix4(),hazeSize=new THREE.Vector3(),hazePlace=new THREE.Vector3();
/* one spot at x, y, z from a thing that stands at `matrix` */
function addHaze(matrix,[x,y,z],size,color,strength){
  const mesh=view.haze;if(strength<=.004||mesh.count>=mesh.instanceMatrix.count)return;
  hazePlace.set(x,y,z).applyMatrix4(matrix);view.camera.getWorldQuaternion(spotTurn);
  mesh.setMatrixAt(mesh.count,hazeAt.compose(hazePlace,spotTurn,hazeSize.setScalar(size)));mesh.setColorAt(mesh.count++,hazeColor.set(color).multiplyScalar(strength));
}
/* emit: where a model lets things out: {halo: [x, y, z, size], steam: [[x, y, z], ...], sparks: the same, motes: [x, y, z, how far around]}. k: how big, share: of the particles in the data, for small things */
function addParticles(matrix,tier,emit,glow,time,k=1,share=1){
  if(feel.calm)return;
  const look=LOOKS_LADDER.tiers[tier],turn=i=>i*2.4,many=(kind,from)=>{if(!from)return 0;const n=Math.min(particlesLeft,Math.ceil(look[kind]*share));particlesLeft-=n;return n},steam=many('steam',emit.steam),sparks=many('sparks',emit.sparks),motes=many('motes',emit.motes);
  for(let i=0;i<steam;i++){
    const [x,y,z]=emit.steam[i%emit.steam.length],t=(time*.42+i*.381)%1;
    addHaze(matrix,[x+Math.sin(turn(i)+t*2)*9*t*k,y+t*62*k,z+Math.cos(turn(i))*9*t*k],(8+20*t)*k,'#d9d2c4',.24*Math.sin(Math.PI*Math.min(1,t*1.1)));
  }
  // Small warm sparks that drop, now and then. They are pale, so they never look like a warning.
  for(let i=0;i<sparks;i++){
    const round=time*.55+i*.11,t=(round%1)*4;if(t>1)continue;
    const [x,y,z]=emit.sparks[Math.floor(round)%emit.sparks.length],a=turn(i+Math.floor(round)*3);
    addHaze(matrix,[x+Math.cos(a)*26*t*k,y+(12*t-46*t*t)*k,z+Math.sin(a)*26*t*k],2.4*Math.sqrt(k),'#ffdca8',1.3*(1-t));
  }
  for(let i=0;i<motes;i++){
    const [x,y,z,far]=emit.motes,t=(time*.16+i*.618)%1,a=turn(i)+t*4,r=far*(1-.75*t);
    addHaze(matrix,[x+Math.cos(a)*r,y+(95*t-70)*k,z+Math.sin(a)*r],3.2*Math.sqrt(k),glow,1.1*Math.sin(Math.PI*t));
  }
}

/* ---- pictures of a look, for the Shop and for ?looks. Made once each, next to the picture on the screen. black: only its outline ---- */
const lookPictures=new Map();
function lookPicture(id,tier,{black=false,size=LOOKS_LADDER.pictures.size}={}){
  const {renderer}=view,glow=glowOfPlayer(),item=LADDER_ITEMS[id],key=[id,tier,glow,black,size,item.made?.()].join();
  if(!renderer?.readRenderTargetPixels)return'';
  if(!lookPictures.has(key)){
    if(!view.booth){
      const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(24,1,10,6000),sky=new THREE.HemisphereLight('#f3dfc4','#80684f',2.1),sun=new THREE.DirectionalLight('#ffe2b8',2.2);
      sun.position.set(.75,.85,.55);scene.add(sky,sun);view.booth={scene,camera,paint:ladderPaint(),black:new THREE.MeshBasicMaterial({color:'#000'})};
    }
    const {scene,camera,paint,black:ink}=view.booth,shape=item.tierShape(tier),mesh=new THREE.Mesh(shape,black?ink:paint),target=new THREE.WebGLRenderTarget(size,size,{samples:4});
    shape.computeBoundingSphere();const {center,radius}=shape.boundingSphere,away=radius/Math.sin(camera.fov*Math.PI/360)*(item.keeps?.94:1);
    paint.now.uGlow.value.set(glow).multiplyScalar(1.25);paint.now.uTurn.value=.5;
    camera.position.set(center.x+away*(item.behind?-.8:.8),center.y+away*.2,center.z+away*.57);camera.lookAt(center);scene.background=new THREE.Color(black?'#ffffff':'#3a4d3f');scene.add(mesh);
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    const raw=new Uint8Array(size*size*4);renderer.readRenderTargetPixels(target,0,0,size,size,raw);renderer.setRenderTarget(null);scene.remove(mesh);target.dispose();if(!item.keeps)shape.dispose();
    const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
    const pen=canvas.getContext('2d'),image=pen.createImageData(size,size);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++)for(let k=0;k<4;k++){const c=raw[((size-1-y)*size+x)*4+k]/255;image.data[(y*size+x)*4+k]=k===3?255:255*(c<=.0031308?c*12.92:1.055*c**(1/2.4)-.055)}
    pen.putImageData(image,0,0);lookPictures.set(key,canvas.toDataURL());
  }
  return lookPictures.get(key);
}
/* Lights on what the player owns have the color chosen for the visor. */
const glowOfPlayer=()=>DATA.looks.glows[G.save.look.visor].color;

/* the line in the Shop: the look now, and a picture of the next one */
function lookLine(id){
  if(!view3d)return'';
  const level=LADDER_ITEMS[id].level(),tier=lookTier(DATA,id,level),next=nextLook(DATA,id,level),shown=next?.tier??tier,picture=$('shop').classList.contains('on')||$('garage').classList.contains('on')?lookPicture(id,shown):'';
  return'<div class="look">'+(picture?'<img src="'+picture+'" alt="'+LADDER_ITEMS[id].name+', '+tierName(shown)+'" width="64" height="64">':'')+'<span>'+LADDER_ITEMS[id].name+' look: <b>'+tierName(tier)+'</b><br>'
    +(next?'Next: <b>'+tierName(next.tier)+'</b> in '+next.levelsLeft+(next.levelsLeft===1?' level':' levels'):'The best look there is')+'</span></div>';
}
