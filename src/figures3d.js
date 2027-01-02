/* Figures that move: the astronaut and the golem. Each is one shape with a few bones, so it is drawn in one go. They face +x, and stand at 0,0,0. */
const METAL='#8f9592',DARK_METAL='#55595a',DARK_GLASS='#2b2733',GOLD='#f2b632';
/* a light: brighter than white, so the sun can't dim it */
function glowing(hex,bright=2.3){const c=new THREE.Color(hex);return[c.r*bright,c.g*bright,c.b*bright]}
const ball=(around=12,high=8)=>new THREE.SphereGeometry(1,around,high);

/* bones: {name: [x, y, z, the bone it hangs on]}. parts: [bone, and then a part for ladderShape()]. emits: see figureHaze. building: the upgrade with a new look, of which the parts fly in */
function dressFigure(mesh,{bones,emits=[],parts},building=null){
  const names=Object.keys(bones),shape=ladderShape(parts.map(([,...part])=>part),({of})=>building!==null&&of===building),which=[],weight=[];
  for(const [bone,g] of parts)for(let i=(g.index??g.attributes.position).count;i>0;i--){which.push(names.indexOf(bone),0,0,0);weight.push(1,0,0,0)}
  shape.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(which,4));shape.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weight,4));
  mesh.geometry.dispose();mesh.geometry=shape;
  mesh.skeleton?.dispose();mesh.clear();
  const made={};
  for(const name of names){const [x,y,z,on]=bones[name],from=bones[on]??[0,0,0];made[name]=new THREE.Bone();made[name].position.set(x-from[0],y-from[1],z-from[2]);(made[on]??mesh).add(made[name])}
  mesh.bind(new THREE.Skeleton(Object.values(made),names.map(n=>new THREE.Matrix4().makeTranslation(-bones[n][0],-bones[n][1],-bones[n][2]))),new THREE.Matrix4());
  mesh.bones=made;mesh.rest=bones;mesh.emits=emits;
}
function makeFigure(parent,figure){
  const mesh=new THREE.SkinnedMesh(new THREE.BufferGeometry(),ladderPaint());mesh.material.now.uFly.value=LOOKS_LADDER.tierUp.flyFrom*FIGURE_SIZE;mesh.turned=0;
  mesh.frustumCulled=false;parent.add(mesh);dressFigure(mesh,figure);return mesh;
}
/* How a figure is moved up from where it hangs. */
function liftBone(mesh,name,up){const [,y,,on]=mesh.rest[name];mesh.bones[name].position.y=y-(mesh.rest[on]?.[1]??0)+up}
/* Turns steps into walking: how far it went since the last picture, and how hard it swings, which fades in and out. */
function stepAlong(walk,moved,dt){
  if(moved<60)walk.far+=moved; // more than that is a loaded game, not walking
  const swing=moved>.01&&moved<60?1:0;
  walk.swing+=(swing-walk.swing)*(1-Math.exp(-dt*12));if(walk.swing<.01&&!swing)walk.swing=0;
}
/* What moves and glows on a figure. tier: its best look, glow: the color of its lights, look: the state of a moment of stepLook(). Call it every frame. */
const FIGURE_SIZE=.36; // as big as next to a squisher
function paintFigure(mesh,dt,{glow,look=null,tier,time,up}){
  const {now}=mesh.material,calm=feel.calm;
  mesh.turned=(mesh.turned+dt*Math.PI*2*turnSpeed(DATA,tier,time,calm))%(Math.PI*200);
  now.uTurn.value=mesh.turned;now.uBob.value=calm?0:Math.sin(time*1.9)*.9;now.uBuild.value=look?lookProgress(DATA,look):1;
  now.uGlow.value.set(glow).multiplyScalar(1.25*(calm?1:1+.07*Math.sin(time*2.4)));now.uUp.value.set(...up);
}
/* Glow and particles of a figure, and the flash of a new look. emits: [{of: the upgrade, bone, and what addParticles takes}], tiers: {upgrade: its look} */
const boneAt=new THREE.Matrix4(),boneBack=new THREE.Matrix4();
function figureHaze(mesh,tiers,glow,time,look,middle){
  if(!mesh.visible)return;
  for(const {bone,of,...emit} of mesh.emits){
    const tier=tiers[of],[x,y,z]=mesh.rest[bone],looks=LOOKS_LADDER.tiers[tier];boneAt.copy(mesh.bones[bone].matrixWorld).multiply(boneBack.makeTranslation(-x,-y,-z));
    if(emit.halo&&looks.halo)addHaze(boneAt,emit.halo,emit.halo[3]*.42,glow,looks.halo*.5);
    addParticles(boneAt,tier,emit,glow,time,FIGURE_SIZE*.8,FIGURE_SIZE*.9);
  }
  if(look&&look.age!==null&&!feel.calm){const built=lookProgress(DATA,look);addHaze(mesh.matrixWorld,middle,58*(.5+built),'#fff3d6',.3*(1-built)**2)}
}
/* One piece of a figure that belongs to an upgrade: wears(parts, bone, upgrade).put(shape, color, place, turn, stretch, traits). bar is the same from one place to another. */
const wears=(parts,bone,of)=>({
  put:(shape,color,at,turn=[0,0,0],stretch=[1,1,1],traits={})=>parts.push([bone,shape,color,at,turn,stretch,{of,...traits}]),
  bar:(from,to,color,thick,deep=thick,round=0,traits={})=>{const [shape,,at,turn]=barFrom(from,to,color,thick,deep,round);parts.push([bone,shape,color,at,turn,[1,1,1],{of,...traits}])},
});
