/* runs the game: the rules in src/logic/ decide what happens, this shows and saves it */
let saveAcc=0;
function play(result){G=result.game;for(const e of result.events)SHOW[e.type](e)}
function update(dt){
  if(view3d){
    holdZoom(dt);
    if(firstPerson())G={...G,player:{...G.player,a:look.yaw}}; // so zooming out shows it facing the same way
    if(wantsCollect(dt))play(firstPerson()?collectAimed(DATA,G,look):collectInFront(DATA,G,look.yaw));
  }
  sweeping=view3d?readSweep(dt):null;sweepSound(Boolean(sweeping));
  const input={move:view3d?readMove3d():readMove(),sweep:sweeping,boost:readBoost(),dt};
  if(!making&&!$('intro').classList.contains('on'))for(const step of STEPS)play(step(DATA,G,input)); // nothing happens before the player starts
  if(view3d)followPlayer(dt);
  updateFeedback(dt);keepProductionFresh(dt);keepIncomeFresh(dt);keepUnlock(dt);
  saveAcc+=dt;if(saveAcc>FEEL.autosaveSeconds){saveAcc=0;save()}
  moveMapDots();
}
