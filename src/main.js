function start(data){
  G=newGame(DATA,startingJunk,rocks);
  let d=data&&data.state;
  if(!d){try{d=JSON.parse(localStorage.getItem('junk-golem-v1')||'null')}catch(e){d=null}}
  // Before an old save moves to today's Rusty, a copy is kept as it was.
  if(isOldRusty(DATA,d)){try{localStorage.setItem('junk-golem-old-rusty',JSON.stringify(d))}catch(e){}}
  // And so is one from the flat map, before it moves to the round planet.
  else if(isFlatRusty(d)){try{localStorage.setItem('junk-golem-flat-rusty',JSON.stringify(d))}catch(e){}}
  // And one from before junk had layers and the numbers were big.
  else if(d&&typeof d==='object'&&!Array.isArray(d.piles)){try{localStorage.setItem('junk-golem-before-layers',JSON.stringify(d))}catch(e){}}
  backup=data&&data.backup;
  if(!backup){try{backup=JSON.parse(localStorage.getItem('junk-golem-backup'))}catch(e){}}
  if(backup)backup={...backup,save:updateSave(DATA,backup.save)};
  if(!backup||!validSave(DATA,backup.save,G.junk.length))backup=null;
  applySave(d);
  if(view3d)start3d();
  if(view3d&&/[?&]looks\b/.test(location.search))startLooksDebug();
  if(!view3d)showDragControls();
  if(!G.save.made)creatorIfNew();
  else if(!G.save.seen)$('intro').classList.add('on');
  window.claude?.hot?.snapshot?.(()=>backup?{state:packSave(G),backup}:{state:packSave(G)});
  requestAnimationFrame(loop);
}

let last=0;
function loop(t){const dt=Math.min(.05,(t-last)/1000||0);last=t;if(view3d?view.width:cw)update(dt),view3d?draw3d(dt):draw();requestAnimationFrame(loop)}
addEventListener('visibilitychange',()=>{if(document.hidden&&G)save()});

window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});
