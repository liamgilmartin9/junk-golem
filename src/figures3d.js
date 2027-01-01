/* Figures that move: the astronaut and the golem. Each is one shape with a few bones, so it is drawn in one go. They face +x, and stand at 0,0,0. */
const METAL='#8f9592',DARK_METAL='#55595a',DARK_GLASS='#2b2733',GOLD='#f2b632';
/* a light: brighter than white, so the sun can't dim it */
function glowing(hex,bright=2.3){const c=new THREE.Color(hex);return[c.r*bright,c.g*bright,c.b*bright]}
const ball=(around=12,high=8)=>new THREE.SphereGeometry(1,around,high);

/* bones: {name: [x, y, z, the bone it hangs on]}. parts: [bone, and then a part for join()]. */
function dressFigure(mesh,{bones,parts}){
  const names=Object.keys(bones),shape=join(parts.map(([,...part])=>part)),which=[],weight=[];
  for(const [bone,g] of parts)for(let i=(g.index??g.attributes.position).count;i>0;i--){which.push(names.indexOf(bone),0,0,0);weight.push(1,0,0,0)}
  shape.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(which,4));shape.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weight,4));
  mesh.geometry.dispose();mesh.geometry=shape;
  mesh.skeleton?.dispose();mesh.clear();
  const made={};
  for(const name of names){const [x,y,z,on]=bones[name],from=bones[on]??[0,0,0];made[name]=new THREE.Bone();made[name].position.set(x-from[0],y-from[1],z-from[2]);(made[on]??mesh).add(made[name])}
  mesh.bind(new THREE.Skeleton(Object.values(made),names.map(n=>new THREE.Matrix4().makeTranslation(-bones[n][0],-bones[n][1],-bones[n][2]))),new THREE.Matrix4());
  mesh.bones=made;mesh.rest=bones;
}
function makeFigure(parent,figure){
  const mesh=new THREE.SkinnedMesh(new THREE.BufferGeometry(),new THREE.MeshLambertMaterial({vertexColors:true}));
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
