/* runs the game: the rules in src/logic/ decide what happens, this shows and saves it */
let saveAcc=0;
function update(dt){
  const input={move:readMove(),dt};
  for(const step of STEPS){
    const result=step(DATA,G,input);
    G=result.game;
    for(const e of result.events)SHOW[e.type](e);
  }
  updateFeedback(dt);
  saveAcc+=dt;if(saveAcc>FEEL.autosaveSeconds){saveAcc=0;save()}
  $('dot').style.left=(G.golem.x/W*100)+'%';
}
