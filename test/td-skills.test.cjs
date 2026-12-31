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

test('All grades and evolution stages respect target restrictions, slow, and point debuffs',()=>{
  const slows={1:[38,42,45,49,52,56],2:[18,22,25,29,32,36],8:[38,42,45,49,52,56],
    9:[50,50,50,50,50,50],14:[40,44,47,51,54,58]};
  for(let type=0;type<TD.types.length;type++)for(let level=1;level<=6;level++){
    const stages=TD.types[type].second?[false,true,2]:type>=8?[false,true]:[false];
    for(const evolved of stages)for(const air of [false,true]){
      const t={...tower(type,evolved),level},s=TD.stats(type,level,evolved);
      const g=scenario([t],2,[],{air,resist:.72});
      const seed=g.combatSeed,shots=fire(g).filter(e=>e.kind==='shot');
      const eligible=air?![5,18].includes(type):![4,11].includes(type);
      if(!eligible){
        assert.equal(shots.length,0);assert.equal(t.shots,0);
        assert.equal(g.combatSeed,seed);assert(g.enemies.every(e=>hpLoss(e)===0&&!e.fieldCut));continue;
      }
      assert.equal(shots[0].radius,s.splash);
      assert.equal(shots.length,Math.min(2,s.multi));
      const targets=s.splash||s.zoneDps||s.multi>1?2:1;
      if(!s.nova)assert.equal(g.enemies.filter(hpLoss).length,targets);
      for(const e of g.enemies){
        const aura=type===11?4+Number(evolved):type===20&&!air?(evolved?6:4):0;
        assert.equal(e.fieldCut,aura);
        if(!hpLoss(e))continue;
        close(e.reduction,((slows[type]?.[level-1]||0)/100)*(1-e.resist));
        const duration=type===2?2.4:type===9?2+Number(evolved):1.45+.15*(level-1)+(type===14&&evolved?.8:0);
        close(e.slow,slows[type]?duration:0);
        close(e.armorCut||0,type===17?(evolved?8:5):0);
        close(e.cutTime||0,type===17?2.5:0);
      }
    }
  }
});

test('Evolution steps, labels, and prices agree across the complete catalogue',()=>{
  const g=TD.create(),labels=new Set();
  for(let type=0;type<21;type++){
    const t=tower(type,false);t.level=3;g.towers=[t];g.cash=999;
    assert.equal(TD.evolution(t),undefined);
    for(const price of Forge.evoPrices[type]||[]){
      const next=TD.nextEvolution(t),before=TD.effective(g,t);
      assert(next?.name&&next.desc&&!labels.has(next.name));labels.add(next.name);
      assert.equal(Forge.evoCost(t),price);
      assert(Forge.evolve(g,t));assert.equal(TD.evolution(t),next);
      assert.notDeepEqual(TD.effective(g,t),before);
    }
    assert.equal(TD.nextEvolution(t),undefined);assert.equal(Forge.evoCost(t),0);
  }
  assert.equal(labels.size,18);
});

test('Only eligible units can become the primary or secondary target, regardless of priority',()=>{
  for(const type of [4,5,11,18])for(const target of [0,1,2]){
    const t={...tower(type),target},g=scenario([t],6);
    g.enemies.forEach((e,i)=>{e.air=i%2===0;e.hp=e.maxHp=10000+i});
    const hits=fire(g).filter(e=>e.kind==='shot');
    assert.equal(hits.length,1);
    assert.equal(g.enemies.filter(hpLoss).length,hits.length);
    assert(g.enemies.filter(hpLoss).every(e=>e.air===(type===4||type===11)));
  }
  assert(TD.stats(11,3).range>TD.stats(4,3).range);
  assert.deepEqual([false,true,2].map(v=>TD.stats(11,4,v).range),[10.16,10.94,11.72]);
});

test('Old saves restore missing combat seed and auras, while new waves reset the silver freeze counter',()=>{
  const old=clone(scenario([tower(8,2),tower(7,false,2)]));
  const [gem,opal]=old.towers;
  for(const t of old.towers){delete t.shots;delete t.haste}
  delete old.order;delete old.research;delete old.combatSeed;
  opal.cooldown=5;
  TD.step(old,dt);
  assert.equal(gem.haste,TD.stats(7,5).aura);
  assert(Number.isInteger(old.combatSeed));
  assert.equal(gem.shots,1);assert.equal(opal.shots,0);
  close(gem.cooldown,TD.stats(8,5,2).delay/(1+gem.haste)-dt);
  for(let i=0;i<2;i++)fire(old);
  assert.equal(gem.shots,3);
  old.phase='ready';old.enemies=[];
  assert(TD.start(old));assert.equal(gem.shots,0);assert.equal(gem.cooldown,0);
  assert(!fire(old).some(e=>e.kind==='skill'));assert.equal(gem.shots,1);
});

test('Ruby enhances the center, aquamarine fires five times per second and topaz and malachite never chain',()=>{
  const g=scenario([tower(0)],2);
  fire(g);
  const attack=TD.effective(g,g.towers[0]).damage;
  assert.deepEqual(g.enemies.map(hpLoss),[attack,Math.round(attack*1.15)]);
  const quick=scenario([tower(6,false)]);
  TD.step(quick,dt); // First shot is immediately available on entering range.
  const initial=quick.towers[0].shots;
  for(let i=0;i<60;i++)TD.step(quick,dt);
  assert.equal(quick.towers[0].shots-initial,5);assert.equal(quick.enemies[0].shred,0);
  for(const type of [3,10])for(const level of [1,3,5,6])for(const evolved of [false,true]){
    const t={...tower(type,evolved),level};
    const h=scenario([t],8),s=TD.effective(h,t);
    const shots=fire(h).filter(e=>e.kind==='shot');
    assert.equal(shots.length,type===10?(evolved?4:3):2+Math.floor((level-1)/2));
    assert(shots.every(e=>e.x===t.x&&e.y===t.y));
    assert.equal(new Set(shots.map(e=>e.tx)).size,shots.length);
    assert.equal(h.enemies.filter(hpLoss).length,shots.length);
    assert(h.enemies.every(e=>!e.poison&&(!hpLoss(e)||hpLoss(e)===s.damage)));
    const fringe=scenario([t],2);
    fringe.enemies[0].dist=s.range-.1;fringe.enemies[1].dist=s.range+1.1;
    fire(fringe);assert(hpLoss(fringe.enemies[0])>0);assert.equal(hpLoss(fringe.enemies[1]),0);
  }
  const cloud=scenario([tower(10,2)],18);
  cloud.enemies[3].dist=9;
  const shots=fire(cloud).filter(e=>e.kind==='shot');
  assert.equal(shots.length,17);assert.equal(new Set(shots.map(e=>e.tx)).size,17);
  assert(!hpLoss(cloud.enemies[3]));
});

test('Critical rates and multipliers use independent combat randomness',()=>{
  for(const [type,evolved,p,mult] of [
    [5,false,.2,2.5],[17,false,.25,2],[17,true,.30,2],[18,false,.1,5],[18,true,.1,8],
    [16,true,.15,4],[15,true,.1,3],[9,2,.05,4]
  ]){
    const t=tower(type,evolved),g=scenario([t],1,[],{hp:1e8,maxHp:1e8});
    const seed=g.seed,s=TD.effective(g,t);
    let procs=0;
    for(let i=0;i<2500;i++){
      const e=g.enemies[0];
      e.poison=0;e.venom=0;
      const before=e.hp,event=fire(g).some(e=>e.value==='暴擊');
      if(event)procs++;
      const multiplier=type===17?2-.94**s.armorCut:1;
      close(before-e.hp,Math.round(s.damage*multiplier*(event?mult:1))+dt*s.zoneDps);
    }
    assert(Math.abs(procs/2500-p)<.025);
    assert.equal(g.seed,seed);
    const saved=clone(g);
    for(let i=0;i<20;i++)assert.deepEqual(fire(g),fire(saved));
    assert.deepEqual(g,saved);
  }
});

test('Point cuts stack by source, apply to allies, expire and can increase damage below zero',()=>{
  const gold=tower(17,true),nova=tower(20,false,2),plain=tower(6,false,3);
  const g=scenario([gold,nova,plain],2,[],{armor:.375});
  nova.cooldown=99;g.combatSeed=4567;
  const [side,main]=g.enemies;
  fire(g);
  close(TD.armorPoints(.375),10);
  assert.equal(main.armorCut,8);assert.equal(side.armorCut,undefined);
  close(TD.armorFactor(main),2-.94**2);close(TD.armorFactor(side),1/1.36);
  gold.cooldown=plain.cooldown=99;
  TD.step(g,2.5);
  close(TD.armorFactor(main),1/1.36);
  main.dist=13;TD.step(g,dt);assert(!main.fieldCut);close(TD.armorFactor(main),.625);
  for(const air of [false,true]){
    const h=scenario([tower(11,2),tower(11),tower(20,true)],3,[],{air});
    for(const t of h.towers)t.cooldown=99;
    h.enemies[0].dist=8;TD.step(h,dt);
    assert.equal(h.enemies[0].fieldCut,air?6:0);
    assert.equal(h.enemies[2].fieldCut,6);
  }
});

test('Tourmaline costs five mana per actual blast, regenerates and saves during cooldown',()=>{
  for(const evolved of [false,true])for(const air of [false,true]){
    const t=tower(20,evolved),g=scenario([t],3,[],{air}),s=TD.stats(20,5,evolved);
    const [far,near,main]=g.enemies;far.dist=4;near.dist=1;main.dist=1.5;t.target=2;
    assert.equal(t.mana,15);g.combatSeed=2000;
    assert(fire(g).some(e=>e.value==='冰霜'));
    assert.equal(t.mana,10);
    assert.equal(hpLoss(near),Math.round(s.damage*TD.armorFactor(near))+(evolved?350:250));
    assert.equal(hpLoss(main),evolved?150:125);assert.equal(hpLoss(far),0);
    t.mana=0;g.combatSeed=2000;
    assert(!fire(g).some(e=>e.value==='冰霜'));assert.equal(g.combatSeed,2000);
    t.cooldown=99;
    for(let i=1;i<299;i++)TD.step(g,dt);
    close(t.mana,5-dt);const copy=clone(g);
    assert(fire(g).some(e=>e.value==='冰霜'));fire(copy);
    close(t.mana,0);assert.deepEqual(g,copy);
    let count=0;
    for(let i=0;i<2400;i++){t.mana=15;if(fire(g).some(e=>e.value==='冰霜'))count++}
    assert(Math.abs(count/2400-.2)<.025);
  }
});

test('Black auras stack across forms only, with separate yellow and haste bonuses',()=>{
  for(const evolved of [false,true]){
    const cats=[tower(12,evolved),tower(12,evolved,2)];
    const opal=tower(7,false,3),lesser={...tower(7,false,4),level:3};
    const jade=tower(9,true,5),remote=tower(15,true,10);
    const g=scenario([...cats,opal,lesser,jade,remote]);
    g.research[0]=2;
    const s=TD.effective(g,jade),boosted=Forge.stats(g,jade,TD.stats(9,5,true));
    const aura=evolved?.4:.3;
    assert.equal(s.damage,Math.round(boosted.damage*(1+aura)));
    assert.equal(s.poison,Math.round(boosted.poison*(1+aura)));
    assert.equal(s.powerBuff,aura);close(jade.haste,.38);close(opal.haste,.30);
    assert.equal(TD.effective(g,remote).powerBuff,evolved?.4:0);
    assert.equal(remote.haste,.30);
    const t=tower(12,evolved),one=scenario([t]);
    assert.equal(TD.effective(one,{...t}).powerBuff,0);assert.equal(t.haste,0);
  }
  const flame=tower(15,false,6),mixed=scenario([tower(12,false),tower(12,true,2),tower(12,true,3),flame]);
  assert.equal(TD.effective(mixed,flame).powerBuff,.70);
  mixed.towers.push(tower(14,true,5));
  assert.equal(TD.effective(mixed,flame).zoneDps,105);
});

test('Silver freeze and emerald stuns respect resistance and cannot refresh a locked target',()=>{
  const silver=tower(8,2),onyx=tower(16,false),g=scenario([silver,onyx],2,[],{speed:1,resist:.5});
  silver.shots=3;g.combatSeed=2000;g.enemies[1].hp=1;
  const skills=fire(g).filter(e=>e.kind==='skill');
  assert.deepEqual(skills.map(e=>e.value),['凍結']);
  const survivor=g.enemies[0];
  assert.equal(skills[0].x,survivor.x);
  assert.equal(survivor.stun,.225);
  const d=survivor.dist;
  silver.cooldown=onyx.cooldown=10;
  for(let tick=1;tick<90;tick++)TD.step(g,dt);
  close(survivor.dist-d,(89*dt-.225)*(1-survivor.reduction));
  close(survivor.stunLock,dt);
  g.combatSeed=2000;
  assert.deepEqual(fire(g).filter(e=>e.kind==='skill').map(e=>e.value),['震暈']);
  assert.equal(survivor.stun,.75);
  for(const evolved of [false,true]){
    const h=scenario([tower(16,evolved)],2,[],{hp:1e8,maxHp:1e8});
    let count=0;
    for(let i=0;i<4000;i++){
      const e=h.enemies[1];e.stunLock=e.stun=0;
      if(fire(h).some(x=>x.value==='震暈')){
        assert.equal(e.stun,1.5);count++;
        fire(h);close(e.stun,1.5-dt);
      }
      assert(!h.enemies[0].stun);
    }
    assert(Math.abs(count/4000-.125)<.02);
  }
  const lethal=scenario([tower(16,false)],1,[],{hp:1});lethal.combatSeed=2000;
  assert(!fire(lethal).some(e=>e.kind==='skill'));
});

test('Jade at each stage slows and poisons exactly one target. Lucky rewards match the event log',()=>{
  for(const evolved of [false,true,2]){
    const t=tower(9,evolved),g=scenario([t],3);
    const e=g.enemies[2];
    fire(g);assert.equal(g.enemies.filter(hpLoss).length,1);
    assert.equal(e.venom,evolved?10:5);assert.equal(e.reduction,.5);
    assert.equal(e.poison,2+Number(evolved));assert.equal(e.slow,e.poison);
    t.cooldown=99;
    const hp=e.hp,poison=e.poison,rate=e.venom;
    TD.step(g,poison+.25);close(hp-e.hp,rate*poison);assert.equal(e.venom,0);assert.equal(e.reduction,0);
  }
  const t=tower(9,2),g=scenario([t],1,[],{hp:1e8,maxHp:1e8});
  let gold=0;
  for(let i=0;i<3000;i++)for(const event of fire(g)){
    if(event.kind==='bonus'){assert.equal(event.value,10);gold+=event.value}
  }
  assert(gold>0);assert.equal(g.cash,gold);assert.equal(t.kills,0);
});

test('Fire, star and uranium fields deal precise damage through armor only inside their radii',()=>{
  for(const [type,evolved,dps] of [[13,false,40],[13,true,50],[13,2,130],[15,false,60],[15,true,60],[19,false,200],[19,true,270],[11,2,50]]){
    const t=tower(type,evolved),h=scenario([t],2,[],{armor:.75,air:type===11});
    const [inner,outer]=h.enemies;
    t.cooldown=99;outer.dist=1+TD.stats(type,5,evolved).zoneRange+.01;
    TD.step(h,.5);close(hpLoss(inner),dps*.5);
    close(hpLoss(outer),type===19&&evolved?35:0);
    assert.equal(inner.fieldSlow,type===19?.5:0);assert.equal(outer.fieldSlow,0);
    inner.dist=15;TD.step(h,.5);
    close(hpLoss(inner),dps*.5);assert.equal(inner.fieldSlow,0);
  }
  const g=scenario([tower(9),tower(15,false),tower(13)],1,[],{shield:3,maxShield:3});
  const e=g.enemies[0];fire(g);
  for(const t of g.towers)t.cooldown=99;
  const hp=e.hp;
  TD.step(g,.2);close(hp-e.hp,.2*(10+60+50));
  e.hp=3;TD.step(g,.1);assert.equal(g.towers[1].kills,1);assert.equal(g.cash,2);
  assert.equal(g.enemies.length,0);
});

test('Legacy burns and marks still expire on loaded enemies',()=>{
  const g=scenario([tower(15)],1,[],{dist:9,burn:.2,fire:80,fireSource:0,shred:.7,breakTime:.2});
  g.towers[0].cooldown=99;
  const e=g.enemies[0];TD.step(g,.3);
  assert.equal(hpLoss(e),16);assert.equal(e.fire,0);assert.equal(e.shred,0);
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
