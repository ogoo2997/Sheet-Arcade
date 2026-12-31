const assert=require('node:assert/strict');
const test=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const source=['path','gems','forge','engine']
  .map(f=>readFileSync(join(__dirname,'..','src','td',f+'.js'),'utf8')).join('\n');
const {TD,Forge}=Function(source+'\nreturn {TD,Forge}')();
const dt=1/60,clone=x=>JSON.parse(JSON.stringify(x));
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const tower=(type,evolved=true,x=1,y=13)=>({type,level:5,x,y,evolved,target:0,kills:0,cooldown:0});
const slate=(slab,rank=1)=>({x:1,y:15,slab,rank,kills:0});

// Use a short stationary wave to isolate a volley without bypassing the
// simulation's targeting, tick order, accounting, or status timers.
function scenario(towers=[],count=1,rocks=[],props={}){
  const g=TD.create(0,1,455);
  Object.assign(g,{phase:'ready',wave:19,towers,rocks});
  assert(TD.start(g));
  g.next=999;
  for(let i=0;i<count;i++){
    g.enemies.push({id:i+1,type:0,dist:i/10,x:i/10,y:14,speed:0,hp:1e6,maxHp:1e6,
      armor:0,shield:0,maxShield:0,air:false,regen:0,bounty:2,leak:1,resist:0,
      slow:0,reduction:0,poison:0,venom:0,source:-1,breakTime:0,shred:0,...props});
  }
  g.spawned=g.uid=count;
  return g;
}
function fire(g){
  const events=[];
  for(const t of g.towers)t.cooldown=0;
  TD.step(g,dt,e=>events.push(e));
  return events;
}
const hpLoss=e=>e.maxHp-e.hp;

test('All gems have skill text and each hybrid has a unique form with changed combat stats',()=>{
  const g=TD.create(),names=new Set(TD.types.map(t=>t.name));
  for(const [type,s] of TD.types.entries()){
    assert(s.skill&&s.desc);
    const base=TD.effective(g,tower(type,false)),upgrade=TD.effective(g,tower(type));
    if(type<8){
      assert.equal(s.evolution,undefined);
      assert.deepEqual(base,upgrade);
    }else{
      assert(s.evolution.name&&s.evolution.desc&&!names.has(s.evolution.name));
      names.add(s.evolution.name);
      assert.notDeepEqual(base,upgrade);
    }
    assert.deepEqual(TD.effective(g,tower(type,false)),base);
  }
});

test('Every grade fires with its advertised slow, armor break, aura and area at full and reduced strength',()=>{
  const slows={1:[38,42,45,49,52,56],8:[38,42,45,49,52,56],9:[26,30,33,37,40,44],14:[40,44,47,51,54,58]};
  const shreds={6:[50,56,63,70,76,83],11:[60,67,73,80,86,93],14:[70,76,83,90,96,100]};
  const auras={7:22,12:38,14:24,15:26};
  for(let type=0;type<TD.types.length;type++)for(let level=1;level<=6;level++){
    for(const evolved of type>=8&&level>=4?[false,true]:[false]){
      const t={...tower(type,evolved),level},ally=tower(5,false,2);
      const g=scenario([t,ally],2);
      ally.cooldown=10;
      g.enemies[0].resist=.72;
      const shot=[];
      TD.step(g,dt,e=>{if(e.kind==='shot')shot.push(e)});
      const s=TD.stats(type,level,evolved);
      assert.equal(shot[0].radius,s.splash);
      assert.equal(shot.length,s.burst||Math.min(2,s.chain||s.multi));
      close(ally.haste,auras[type]?(auras[type]+4*(level-1))/100:0);
      for(const e of g.enemies){
        if(!hpLoss(e))continue;
        close(e.reduction,((slows[type]?.[level-1]||0)/100)*(1-e.resist));
        close(e.slow,slows[type]?1.45+.15*(level-1):0);
        close(e.shred,(shreds[type]?.[level-1]||0)/100);
        close(e.breakTime,shreds[type]?2.5:0);
      }
    }
  }
  assert(TD.types[1].skill.includes('56%')&&TD.types[8].skill.includes('56%'));
  assert.equal(TD.stats(19,5,true).splash,3.57);
});

test('Old saves rebuild missing charge and aura state while each new wave resets charges',()=>{
  const old=clone(scenario([tower(5,false),tower(7,false,2)]));
  const [gem,opal]=old.towers;
  for(const t of old.towers){delete t.shots;delete t.haste;delete t.evolved}
  delete old.order;delete old.research;
  opal.cooldown=5;
  TD.step(old,dt);
  assert.equal(gem.haste,TD.stats(7,5).aura);
  assert.equal(gem.shots,1);assert.equal(opal.shots,0);
  close(gem.cooldown,TD.stats(5,5).delay/(1+gem.haste)-dt);
  for(let i=0;i<3;i++)fire(old);
  assert.equal(gem.shots,4);
  old.phase='ready';old.enemies=[];
  assert(TD.start(old));assert.equal(gem.shots,0);assert.equal(gem.cooldown,0);
  assert(!fire(old).some(e=>e.kind==='skill'));assert.equal(gem.shots,1);
});

test('Ruby hits the central target harder, diamond charge survives save and never advances draft RNG',()=>{
  const g=scenario([tower(0)],2);
  fire(g);
  const attack=TD.effective(g,g.towers[0]).damage;
  assert.deepEqual(g.enemies.map(hpLoss),[attack,Math.round(attack*1.15)]);
  for(const [type,evolved,period,mult] of [[5,false,5,1.8],[18,false,3,2.4],[18,true,3,3.2]]){
    const game=scenario([tower(type,evolved)],1,[],{armor:.5});
    const {seed}=game;
    const normal=TD.effective(game,game.towers[0]).damage*(evolved?1:.5);
    for(let i=1;i<period;i++){
      assert(!fire(game).some(e=>e.kind==='skill'));
      assert.equal(hpLoss(game.enemies[0]),Math.round(normal)*i);
    }
    const copy=clone(game),before=game.enemies[0].hp,events=fire(game);
    assert(events.some(e=>e.kind==='skill'&&e.value==='暴擊'));
    assert.equal(before-game.enemies[0].hp,Math.round(normal*mult));
    assert.deepEqual(fire(copy),events);assert.deepEqual(copy,game);
    assert.equal(game.seed,seed);
  }
});

test('Stuns respect resistance, lockout and fractional release within the current tick',()=>{
  for(const [type,evolved,period,seconds] of [[8,true,4,.45],[16,false,4,.7],[16,true,3,.9]]){
    const g=scenario([tower(type,evolved)],1,[],{speed:1,resist:.5});
    const e=g.enemies[0];
    for(let i=1;i<period;i++){fire(g);assert(!e.stun)}
    assert(fire(g).some(event=>event.kind==='skill'));
    close(e.stun,seconds*.5);
    const d=e.dist;
    for(let i=0;i<period;i++)fire(g);
    close(e.dist,d);close(e.stun,seconds*.5-period*dt);
    g.towers[0].cooldown=10;
    TD.step(g,e.stun+.1);
    close(e.dist-d,.1*(1-e.reduction));
  }
});

test('Only actual stuns trigger a visual, and the shared immunity expires at exactly 90 ticks',()=>{
  const silver=tower(8),onyx=tower(16),g=scenario([silver,onyx],2);
  silver.shots=3;onyx.shots=2;g.enemies[1].hp=1;
  const skills=fire(g).filter(e=>e.kind==='skill');
  assert.deepEqual(skills.map(e=>e.value),['凍結']);
  const survivor=g.enemies[0];
  assert.equal(skills[0].x,survivor.x);
  assert.equal(survivor.stun,.45);
  silver.cooldown=onyx.cooldown=10;
  for(let tick=1;tick<90;tick++)TD.step(g,dt);
  close(survivor.stunLock,dt);
  onyx.shots=2;
  assert.deepEqual(fire(g).filter(e=>e.kind==='skill').map(e=>e.value),['震盪']);
  assert.equal(survivor.stun,.9);
  const lethal=scenario([tower(16)],1,[],{hp:1});
  lethal.towers[0].shots=2;
  assert(!fire(lethal).some(e=>e.kind==='skill'));
});

test('An equal-strength poison never cuts a longer dose short and timed effects stop at the advertised tick',()=>{
  const g=scenario([tower(9),tower(15),tower(17),tower(6,false)]);
  fire(g);
  const e=g.enemies[0];
  assert.equal(e.poison,3.2);assert.equal(e.source,0);
  for(const t of g.towers)t.cooldown=10;
  for(let i=1;i<=192;i++){
    TD.step(g,dt);
    assert.equal(e.burn>0,i<120);
    assert.equal(e.mark>0,i<150);
    assert.equal(e.shred>0,i<150);
    assert.equal(e.poison>0,i<192);
  }
});

test('Poison, burn and marks have separate durations and preserve kill ownership',()=>{
  const g=scenario([tower(9)],1,[],{poison:1});
  const t=g.towers[0],s=TD.effective(g,t);
  fire(g);assert.equal(hpLoss(g.enemies[0]),Math.round(s.damage*1.35));
  assert.equal(g.enemies[0].poison,3.2);
  const h=scenario([tower(15)]),e=h.enemies[0];
  fire(h);assert.equal(e.burn,2);assert.equal(e.poison,2.4);
  const {venom,fire:dps}=e;
  const hp=e.hp;
  TD.step(h,.2);close(hp-e.hp,.2*(venom+dps));
  e.hp=(venom+.5*dps)*.1;
  TD.step(h,.1);
  assert.equal(h.towers[0].kills,1);assert.equal(h.cash,2);
  for(const [type,evolved,mark] of [[14,true,.10],[17,false,.16],[17,true,.22]]){
    const a=scenario([tower(type,evolved)],2);
    fire(a);
    assert.equal(a.enemies.filter(x=>x.mark===mark).length,type===17&&!evolved?1:2);
    const target=a.enemies[1],before=target.hp;
    const damage=TD.effective(a,a.towers[0]).damage*(1+.24*target.shred);
    fire(a);assert.equal(before-target.hp,Math.round(damage*(1+mark)));
    a.towers[0].cooldown=9;TD.step(a,3);
    assert.equal(target.mark,0);
  }
});

test('Extra darts and lightning jumps, expanded aura, and execute all alter live volleys',()=>{
  for(const [type,evolved,count] of [[10,false,3],[10,true,5],[11,false,6],[11,true,8]]){
    const g=scenario([tower(type,evolved)],10);
    assert.equal(fire(g).filter(e=>e.kind==='shot').length,count);
    assert.equal(g.enemies.filter(e=>hpLoss(e)>0).length,count);
  }
  for(const evolved of [false,true]){
    const t=tower(12,evolved),b=tower(2,false,9),g=scenario([t,b],1,[],{air:true});
    b.cooldown=99;
    TD.step(g,dt);
    assert.equal(b.haste,evolved?TD.stats(12,5).aura:0);
    assert.equal(hpLoss(g.enemies[0]),Math.round(TD.stats(12,5).damage*(evolved?2.7:2)));
  }
  const g=scenario([tower(13)],1,[],{hp:4e5,armor:.75});
  fire(g);assert.equal(4e5-g.enemies[0].hp,Math.round(TD.stats(13,5).damage*1.55));
});

test('Shield-only amplification does not spill into health, burst transfers on lethal hits',()=>{
  for(const [evolved,mult] of [[false,2.5],[true,3.5]]){
    const g=scenario([tower(19,evolved)],1,[],{shield:35,maxShield:35});
    fire(g);
    close(hpLoss(g.enemies[0]),TD.stats(19,5).damage-35/mult);
    const h=scenario([tower(20,evolved)],4,[],{hp:1,armor:.99});
    const count=evolved?3:2;
    assert.equal(fire(h).filter(e=>e.kind==='shot').length,count);
    assert.equal(h.towers[0].kills,count);assert.equal(h.cash,2*count);
  }
});

test('New and fused slates combine pulse effects with their auras and never double-count blocked regeneration',()=>{
  for(const [id,rank,duration] of [[7,1,1.5],[7,2,2],[7,3,2.5],[11,1,2.5]]){
    const r=slate(id,rank),g=scenario([],1,[r],{regen:100});
    fire(g);const e=g.enemies[0];
    assert.equal(e.suppressed,duration);assert.equal(e.fieldShred>0,id===11);
    r.cooldown=99;
    e.hp=500;e.poison=1;
    TD.step(g,duration+.25);
    close(e.hp,525);assert.equal(e.suppressed,0);
  }
  for(const id of [6,8,9,10]){
    const t=tower(0,false),r=slate(id);
    const g=scenario([t],1,[r],{air:true,shield:1e5,maxShield:1e5});
    const a=TD.effective(g,t),b=TD.stats(0,5);
    t.cooldown=99;TD.step(g,dt);
    const e=g.enemies[0];
    const multiplier=id===8?2:id===9?2.5:1;
    assert.equal(e.maxShield-e.shield,Forge.pulse(r,20).damage*multiplier);
    if(id===6||id===10)assert(a.range>b.range);
    if(id===8)assert(a.delay<b.delay);
    if(id===9)assert(a.damage>b.damage);
    if(id===10)assert(e.fieldSlow>0);
  }
});

test('A restored mixed wave preserves all statuses, counters and rewards, including evolution and secondary slates',()=>{
  const g=TD.create(0,1,611);g.wave=39;g.phase='ready';g.lives=300;
  for(let i=8;i<21;i++)g.towers.push(tower(i,true,i-7,13));
  g.rocks=[7,8,9,10,11].map((id,x)=>({...slate(id,2),x:x+1}));
  assert(TD.start(g));
  for(let n=0;n<500;n++)TD.step(g,dt);
  const copy=clone(g),events=[],restored=[];
  Forge.init(copy);
  for(const [game,log] of [[g,events],[copy,restored]]){
    let i=0;
    while(game.phase==='running'&&i++<10000)TD.step(game,dt,e=>log.push(e));
    assert.equal(game.phase,'build');
    assert.equal(game.seed,611);
    assert.equal(game.kills,game.rocks.concat(game.towers).reduce((a,t)=>a+t.kills,0));
  }
  assert.deepEqual(events,restored);assert.deepEqual(g,copy);
});
