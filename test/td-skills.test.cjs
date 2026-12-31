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

test('All grades match the named targets, slow strength, resistance and armor reduction',()=>{
  const slows={1:[38,42,45,49,52,56],2:[18,22,25,29,32,36],8:[38,42,45,49,52,56],
    9:[26,30,33,37,40,44],14:[40,44,47,51,54,58],19:[27,31,34,38,41,45]};
  const shreds={11:[60,67,73,80,86,93],17:[55,62,68,75,81,88],20:[65,72,78,85,91,98]};
  for(let type=0;type<TD.types.length;type++)for(let level=1;level<=6;level++){
    for(const evolved of type>=8&&level>=4?[false,true]:[false])for(const air of [false,true]){
      const t={...tower(type,evolved),level},s=TD.stats(type,level,evolved);
      const g=scenario([t],2,[],{air,resist:.72});
      const seed=g.combatSeed,shots=fire(g).filter(e=>e.kind==='shot');
      const eligible=air?![5,18].includes(type):![4,11].includes(type);
      if(!eligible){
        assert.equal(shots.length,0);assert.equal(t.shots,0);
        assert.equal(g.combatSeed,seed);assert(g.enemies.every(e=>hpLoss(e)===0));continue;
      }
      assert.equal(shots[0].radius,s.splash);
      assert.equal(shots.length,Math.min(2,s.multi));
      assert.equal(g.enemies.filter(hpLoss).length,s.splash||s.multi>1?2:1);
      for(const e of g.enemies){
        if(!hpLoss(e))continue;
        close(e.reduction,((slows[type]?.[level-1]||0)/100)*(1-e.resist));
        const duration=type===2||type===9?(type===9&&evolved?3.2:2.4):1.45+.15*(level-1)+(type===14&&evolved?.8:0);
        close(e.slow,slows[type]?duration:0);
        const shred=type===20&&air?0:(shreds[type]?.[level-1]||0)/100;
        close(e.shred,shred);close(e.breakTime,shred?2.5:0);
      }
    }
  }
});

test('Only eligible units can become the primary or secondary target, regardless of priority',()=>{
  for(const type of [4,5,11,18])for(const target of [0,1,2]){
    const t={...tower(type),target},g=scenario([t],6);
    g.enemies.forEach((e,i)=>{e.air=i%2===0;e.hp=e.maxHp=10000+i});
    const hits=fire(g).filter(e=>e.kind==='shot');
    assert.equal(hits.length,type===11?2:1);
    assert.equal(g.enemies.filter(hpLoss).length,hits.length);
    assert(g.enemies.filter(hpLoss).every(e=>e.air===(type===4||type===11)));
  }
  assert(TD.stats(11,3).range>TD.stats(4,3).range);
  assert.equal(TD.stats(11,4,true).range,TD.stats(11,4).range+1.5);
});

test('Old saves restore missing combat seed and auras, while new waves reset the silver freeze counter',()=>{
  const old=clone(scenario([tower(8),tower(7,false,2)]));
  const [gem,opal]=old.towers;
  for(const t of old.towers){delete t.shots;delete t.haste}
  delete old.order;delete old.research;delete old.combatSeed;
  opal.cooldown=5;
  TD.step(old,dt);
  assert.equal(gem.haste,TD.stats(7,5).aura);
  assert(Number.isInteger(old.combatSeed));
  assert.equal(gem.shots,1);assert.equal(opal.shots,0);
  close(gem.cooldown,TD.stats(8,5,true).delay/(1+gem.haste)-dt);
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
    assert.equal(shots.length,type===10?3:2+Math.floor((level-1)/2));
    assert(shots.every(e=>e.x===t.x&&e.y===t.y));
    assert.equal(new Set(shots.map(e=>e.tx)).size,shots.length);
    assert.equal(h.enemies.filter(hpLoss).length,shots.length);
    assert(h.enemies.every(e=>!e.poison&&(!hpLoss(e)||hpLoss(e)===s.damage)));
    const fringe=scenario([t],2);
    fringe.enemies[0].dist=s.range-.1;fringe.enemies[1].dist=s.range+1.1;
    fire(fringe);assert(hpLoss(fringe.enemies[0])>0);assert.equal(hpLoss(fringe.enemies[1]),0);
  }
  close(TD.stats(10,4,true).delay*1.25,TD.stats(10,4).delay);
  close(TD.stats(10,4,true).range,TD.stats(10,4).range+1);
});

test('Criticals and bonus damage have the promised rates and multipliers and do not spend draft randomness',()=>{
  for(const [type,evolved,p,mult,air=false] of [
    [5,false,.2,2.5],[17,false,.2,3],[17,true,.3,3.5],[18,false,.15,8],[18,true,.22,8],
    [20,false,.25,2],[20,true,.35,3],[20,true,.35,3,true]
  ]){
    const t=tower(type,evolved),g=scenario([t],1,[],{hp:1e9,maxHp:1e9,air});
    const {seed,combatSeed}=g,d=TD.effective(g,t).damage;
    let procs=0;
    for(let i=0;i<2500;i++){
      const before=g.enemies[0].hp;
      const event=fire(g).find(e=>e.kind==='skill');
      if(event){
        assert.equal(event.value,type===20?'追加':'暴擊');procs++;
      }
      assert.equal(before-g.enemies[0].hp,event?Math.round(d*mult):d);
    }
    assert(Math.abs(procs/2500-p)<.03);
    assert.notEqual(g.combatSeed,combatSeed);assert.equal(g.seed,seed);
    const saved=clone(g);
    for(let i=0;i<20;i++)assert.deepEqual(fire(g),fire(saved));
    assert.deepEqual(g,saved);
  }
});

test('Opal and black cat’s eye benefit nearby allies but never themselves or stack with their own kind',()=>{
  for(const evolved of [false,true]){
    const cats=[tower(12,evolved),tower(12,evolved,2)];
    const opal=tower(7,false,3),lesser={...tower(7,false,4),level:3};
    const jade=tower(9,true,5),remote=tower(15,true,10);
    const g=scenario([...cats,opal,lesser,jade,remote]);
    g.research[0]=2;
    const s=TD.effective(g,jade),boosted=Forge.stats(g,jade,TD.stats(9,5,true));
    assert.equal(s.damage,Math.round(boosted.damage*1.3));
    assert.equal(s.poison,Math.round(boosted.poison*1.3));
    assert.equal(s.powerBuff,.3);close(jade.haste,.38);close(opal.haste,.30);
    assert.equal(TD.effective(g,remote).powerBuff,evolved?.3:0);
    assert.equal(remote.haste,.30);
    const t=tower(12,evolved),one=scenario([t]);
    assert.equal(TD.effective(one,{...t}).powerBuff,0);
    assert.equal(t.haste,0);
    const pair=scenario([tower(12,evolved),tower(15,false,2)]);
    pair.towers[0].cooldown=9;
    TD.step(pair,dt);
    const damage=Math.round(TD.stats(15,5).damage*1.3);
    assert.equal(hpLoss(pair.enemies[0]),damage);close(pair.enemies[0].fire,damage*.7);
  }
  close(TD.stats(12,5,true).delay*1.3,TD.stats(12,5).delay);
});

test('Silver and dark emerald share exact 90-tick immunity and stun duration respects resistance',()=>{
  const silver=tower(8),onyx=tower(16),g=scenario([silver,onyx],2,[],{speed:1,resist:.5});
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
  assert.equal(survivor.stun,.6);
  for(const evolved of [false,true]){
    const h=scenario([tower(16,evolved)],2);
    let count=0;
    for(let i=0;i<2000;i++){
      const e=h.enemies[1];e.stunLock=e.stun=0;
      if(fire(h).some(x=>x.kind==='skill')){
        assert.equal(e.stun,evolved?1.2:.9);count++;
      }
      assert(!h.enemies[0].stun);
    }
    assert(Math.abs(count/2000-(evolved?.35:.25))<.03);
  }
  const lethal=scenario([tower(16)],1,[],{hp:1});lethal.combatSeed=2000;
  assert(!fire(lethal).some(e=>e.kind==='skill'));
});

test('Poison slows one target and coexists with area fire, tracking exact damage and kills',()=>{
  for(const type of [2,9])for(const evolved of [false,true]){
    const t=tower(type,evolved),g=scenario([t],3,[],{poison:1});
    const s=TD.effective(g,t);
    fire(g);assert.equal(g.enemies.filter(hpLoss).length,1);
    assert.equal(hpLoss(g.enemies[2]),Math.round(s.damage*(type===9&&evolved?1.35:1)));
    assert.equal(g.enemies[2].poison,s.poisonTime);
    assert.equal(g.enemies[2].slow,s.poisonTime);
  }
  for(const evolved of [false,true]){
    const h=scenario([tower(9),tower(15,evolved)],2);
    const [side,e]=h.enemies,fireDamage=TD.stats(15,5).damage*(evolved?1.1:.7);
    fire(h);
    assert.equal(side.burn,evolved?3:2);assert.equal(side.poison,0);
    assert.equal(e.poison,3.2);close(e.fire,fireDamage);close(side.fire,fireDamage);
    const hp=e.hp,venom=e.venom;
    TD.step(h,.2);close(hp-e.hp,.2*(venom+fireDamage));
    e.hp=(venom+.5*fireDamage)*.1;
    TD.step(h,.1);
    assert.equal(h.towers[1].kills,1);assert.equal(h.cash,2);
    for(const t of h.towers)t.cooldown=10;
    for(let i=19;i<=180;i++){
      TD.step(h,dt);assert.equal(side.burn>0,i<(evolved?180:120));
    }
  }
});

test('Star ruby executes low health targets and uranium benefits from preexisting slow only',()=>{
  const g=scenario([tower(13)],2,[],{hp:4e5,armor:.75});
  fire(g);
  for(const e of g.enemies)assert.equal(4e5-e.hp,Math.round(TD.stats(13,5).damage*1.55*.25));
  const u=scenario([tower(19)],2),d=TD.stats(19,5).damage;
  fire(u);assert(u.enemies.every(e=>hpLoss(e)===d));
  fire(u);assert(u.enemies.every(e=>hpLoss(e)===d+Math.round(d*1.3)));
  for(const [type,extra] of [[8,.6],[13,.5],[14,1],[19,.8]]){
    const s=TD.stats(type,5,true);
    close(s.splash,TD.stats(type,5).splash+extra);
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
