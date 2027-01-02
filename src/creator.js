/* The character creator, for the astronaut, the golem and the vehicles. It changes a copy, `making`, until Done is pressed. The choices come from data/looks.json and data/species.json. */
let making=null; // {who, look, first: is this the one everyone starts with?, color: which color is being picked}
const PARTS={
  astronaut:[['species','Species'],['body','Body'],['colors','Suit colors',[['primary','Main'],['secondary','Second'],['accent','Accent']]],['helmet','Helmet'],['visor','Visor glow'],['backpack','Backpack']],
  rover:[['colors','Paint',[['paint','Body'],['trim','Trim']]],['decal','Decal'],['ornament','On the hood']],
  golem:[['body','Body, built from junk'],['colors','Paint',[['paint','Body'],['trim','Trim']]],['eyes','Eye glow'],['extra','On top']],
};
const LOOK_OF={astronaut:'look',golem:'golemLook'};
const lookNow=who=>LOOK_OF[who]?G.save[LOOK_OF[who]]:G.save.vehicles[who].look;

function openCreator(who,first=false){
  making={who,first,look:{...lookNow(who)},color:who==='astronaut'?'primary':'paint'};
  $('creatorTitle').textContent=who==='golem'?'Your Junk Golem':who==='astronaut'?'Your astronaut':'Your '+vehicleName(who);
  $('creatorText').textContent=who==='golem'?'Every golem is built from whatever was lying around.':who!=='astronaut'?'Paint it how you like. You can change it at your base at any time.':first?'Who came to clean up Rusty? You can change this later at your base.':'Change anything you like.';
  setClass('creatorCancel','hidden',first);
  renderCreator();$('creator').classList.add('on');document.body.classList.add('creating');
}
function closeCreator(){$('creator').classList.remove('on');document.body.classList.remove('creating');making=null}
function finishCreator(){
  const {who,look}=making;
  const done=fixLook(DATA,G.save,who,look),{vehicles}=G.save;
  G={...G,save:{...G.save,...(LOOK_OF[who]?{[LOOK_OF[who]]:done}:{vehicles:{...vehicles,[who]:{...vehicles[who],look:done}}}),...(who==='astronaut'?{made:1}:{})}};
  closeCreator();save();
  if(!G.save.seen)$('intro').classList.add('on');
}
/* New games, and saves from before there was a creator, go through it once. */
function creatorIfNew(){if(!G.save.made)openCreator('astronaut',true)}

function renderCreator(){
  const {who,look,color}=making,hints=DATA.species[G.save.look.species]&&DATA.species[(who==='astronaut'?look:G.save.look).species].hints;
  const swatches=part=>'<div class="swatches">'+Object.entries(choicesFor(DATA,who,part)).map(([id,{name,color:hex}])=>'<button type="button" class="swatch'+(look[part]===id?' on':'')+'" data-part="'+part+'" data-pick="'+id+'" aria-pressed="'+(look[part]===id)+'" aria-label="'+name+'" title="'+name+'" style="--c:'+hex+'">'+(who==='astronaut'&&part!=='visor'&&hints.includes(id)?'<i></i>':'')+'</button>').join('')+'</div>';
  const chips=part=>'<div class="chips">'+Object.entries(choicesFor(DATA,who,part)).map(([id,{name,home}])=>{
    const open=canChoose(DATA,G.save,who,part,id);
    return'<button type="button" class="chip'+(look[part]===id?' on':'')+'" data-part="'+part+'" data-pick="'+id+'" aria-pressed="'+(look[part]===id)+'"'+(open?'':' disabled')+'>'+name+(open?'':'<small>Restore '+home+' to unlock</small>')+'</button>';
  }).join('')+'</div>';
  $('creatorParts').innerHTML=PARTS[who].map(([part,title,colors])=>{
    if(!colors)return'<h3>'+title+'</h3>'+(part==='visor'||part==='eyes'?swatches(part):chips(part)+(part==='species'?'<p>'+DATA.species[look.species].about+'</p>':''));
    return'<h3>'+title+'</h3><div class="chips tabs">'+colors.map(([id,name])=>'<button type="button" class="chip'+(color===id?' on':'')+'" data-color="'+id+'" aria-pressed="'+(color===id)+'"><b style="--c:'+DATA.looks.colors[look[id]].color+'"></b>'+name+'</button>').join('')+'</div>'+swatches(color);
  }).join('');
}
$('creatorParts').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||!making)return;
  const {part,pick,color}=b.dataset;
  if(color)making.color=color;
  else if(canChoose(DATA,G.save,making.who,part,pick))making.look={...making.look,[part]:pick};
  renderCreator();
});
$('creatorRandom').onclick=()=>{
  const {who}=making;
  for(const part in making.look){const ids=Object.keys(choicesFor(DATA,who,part)).filter(id=>canChoose(DATA,G.save,who,part,id));making.look={...making.look,[part]:ids[Math.floor(Math.random()*ids.length)]}}
  renderCreator();
};
$('creatorDone').onclick=finishCreator;
$('creatorCancel').onclick=closeCreator;

/* The preview turns by itself, and dragging turns it too. */
let studioTurn=-.5,studioDrag=null,studioWait=0;
$('creator').addEventListener('pointerdown',e=>{if(e.target.id==='creator')studioDrag={id:e.pointerId,x:e.clientX}});
addEventListener('pointermove',e=>{if(studioDrag?.id===e.pointerId){studioTurn+=(e.clientX-studioDrag.x)*.012;studioDrag.x=e.clientX;studioWait=2}});
for(const type of['pointerup','pointercancel'])addEventListener(type,e=>{if(studioDrag?.id===e.pointerId)studioDrag=null});

/* A small piece of dusty ground with only the figure on it, lit like the planet. It is drawn instead of the planet while the creator is open. */
function makeStudio(){
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(34,1,2,2000),{primary}=G.save.look;
  scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(SKY,160,620);
  const sky=new THREE.HemisphereLight('#f3dfc4','#80684f',2.1),sun=new THREE.DirectionalLight('#ffe2b8',2.2);sun.position.set(.75,.85,.55);scene.add(sky,sun);
  const stand=new THREE.Mesh(join([[tube(900,900,2,40),'#9c6a48',[0,-5,0]],[tube(40,44,4,24),'#7c6250',[0,-2,0]],[tube(36,36,1,24),'#8d7460',[0,-.3,0]],[tube(26,26,.4,24),'#75604f',[0,.3,0]]]),new THREE.MeshLambertMaterial({vertexColors:true}));
  scene.add(stand);
  view.studio={scene,camera,shown:null,mesh:null,time:0};
}
function drawStudio(dt){
  if(!view.studio)makeStudio();
  const s=view.studio,{who,look}=making,{width,height,renderer}=view,{camera}=s;
  if(s.shown!==look){
    const figure=who==='golem'?golemFigure(look,lookGoal('golem')):who==='astronaut'?astronautFigure(look,{...gearGoal(),tool:0,part:false}):VEHICLE_FIGURES[who]({look},vehicleTiers(who));
    if(s.mesh)dressFigure(s.mesh,figure);else s.mesh=makeFigure(s.scene,figure);
    s.shown=look;
    s.mesh.geometry.computeBoundingBox();const {min,max}=s.mesh.geometry.boundingBox; // so tall ears and big tools fit in the picture
    s.high=max.y;s.tall=max.y+14;s.wide=2*Math.max(max.x,-min.x,max.z,-min.z)+6;if(LOOK_OF[who])s.wide=Math.min(s.tall*1.1,s.wide);else s.wide*=.86;
  }
  s.time+=dt;studioWait=Math.max(0,studioWait-dt);if(!studioDrag&&!studioWait&&!feel.calm)studioTurn+=dt*.55;
  s.mesh.rotation.y=studioTurn;
  paintFigure(s.mesh,dt,{glow:DATA.looks.glows[who==='golem'?look.eyes:who==='astronaut'?look.visor:G.save.look.visor].color,tier:2,time:s.time,up:[0,1,0]});
  const walk={far:0,swing:0};
  if(who==='golem')poseGolem(s.mesh,{walk,wheel:1,loaded:2,blink:blinkAt(s.time)});
  else if(who!=='astronaut')poseVehicle(s.mesh,{...newWobble(),tipSpeed:feel.calm?0:Math.sin(s.time*5)*1.6},0);
  else poseAstronaut(s.mesh,{walk,full:.5,armed:toolNow()>0,idle:s.time});

  // The figure goes in the middle of what the choices leave free: above them on a phone, beside them on a wide screen.
  const sheet=$('creatorSheet').getBoundingClientRect(),beside=sheet.width<width*.7;
  const freeWide=beside?Math.max(width*.3,sheet.left):width,freeHigh=beside?height:Math.max(height*.25,sheet.top);
  const {high,tall,wide}=s,half=Math.tan(camera.fov*Math.PI/360);
  const away=Math.max(tall/(2*half*freeHigh/height),wide/(2*half*freeWide/height));
  s.scene.fog.near=Math.max(160,away+40);s.scene.fog.far=s.scene.fog.near+460;
  camera.aspect=width/height;camera.position.set(away*.985,high*.45+away*.17,0);camera.lookAt(0,high*.48,0);
  camera.setViewOffset(width,height,width/2-freeWide/2,height/2-freeHigh/2,width,height);
  renderer.render(s.scene,camera);
}
