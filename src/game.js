/* runs the game: the rules in src/logic/ decide what happens, this shows and saves it */
let saveAcc=0;
function play(result){G=result.game;for(const e of result.events)SHOW[e.type](e)}
function update(dt){
  if(view3d){
    holdZoom(dt);
    if(firstPerson())G={...G,golem:{...G.golem,a:look.yaw}}; // so zooming out shows it facing the same way
    if(wantsCollect(dt))play(firstPerson()?collectAimed(DATA,G,look):collectInFront(DATA,G,look.yaw));
  }
  const input={move:view3d?readMove3d():readMove(),dt};
  for(const step of STEPS)play(step(DATA,G,input));
  updateFeedback(dt);
  saveAcc+=dt;if(saveAcc>FEEL.autosaveSeconds){saveAcc=0;save()}
  $('dot').style.left=(G.golem.x/W*100)+'%';
}
