const assert=require('node:assert/strict');
const test=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const src=['path','gems','forge','engine'].map(name=>
  readFileSync(join(__dirname,'..','src','td',name+'.js'),'utf8')).join('\n');
const {TD,Forge}=Function(src+'\nreturn {TD,Forge}')();
const clone=o=>JSON.parse(JSON.stringify(o)),dt=1/60;
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const lost=e=>e.maxHp-e.hp;
const rock=(slab,x=1,y=13,kills=0)=>({slab,x,y,kills,rank:1});
const gem=type=>({type,x:2,y:13,level:5,kills:0,target:0,cooldown:0});

// A short section of the first route lets us measure strikes against controlled
// targets while using the real combat loop, including cooldowns and settlement.
function trial(rocks,units=[{}],towers=[],wave=11){
  const g=TD.create(0,1,1234);
  Object.assign(g,{rocks,towers,wave:wave-1,phase:'ready'});
  assert(TD.start(g));
  g.next=1e6;g.spawned=g.uid=units.length;
  g.enemies=units.map((props,i)=>({
    id:i+1,type:0,dist:1+i*.01,x:1+i*.01,y:14,air:false,hp:1e7,maxHp:1e7,
    speed:0,armor:0,resist:0,regen:0,shield:0,maxShield:0,slow:0,reduction:0,
    poison:0,source:-1,venom:0,shred:0,breakTime:0,bounty:3,leak:1,...props
  }));
  return g;
}
function step(g,time=dt){
  const events=[];
  TD.step(g,time,event=>events.push(event));
  return events
}

test('Slate targeting gates all damage, passive fields, attack timers and rolls on flying waves',()=>{
  for(let id=12;id<24;id++){
    const t=rock(id),g=trial([t],[{air:true}],[],12),e=g.enemies[0];
    const seed=g.combatSeed,events=step(g),valid=[12,20,22].includes(id);
    assert.equal(events.some(e=>e.kind==='pulse'),valid,'slate '+id);
    assert.equal(lost(e)>0,valid,'slate '+id);
    assert.equal(t.cooldown>0,valid);
    if(!valid)assert.equal(g.combatSeed,seed);
    const h=trial([rock(id)],[{dist:18}]);
    const before=h.combatSeed;
    assert.deepEqual(step(h),[]);assert.equal(h.combatSeed,before);
    assert.equal(lost(h.enemies[0]),0);assert.equal(h.rocks[0].cooldown,0);
  }
});

test('Single-slate waves credit only their actual kills and pay the adjusted end bonus once',()=>{
  for(let id=12;id<24;id++){
    const t=rock(id,5),g=TD.create(0,1,91),events=[];
    g.rocks=[t];g.phase='ready';
    const info=TD.intel(g);
    assert(TD.start(g));
    for(let i=0;i<9000&&g.phase==='running';i++)TD.step(g,dt,event=>events.push(event));
    assert.equal(g.phase,'build');assert.equal(g.towers.length,0);
    assert(g.kills>0);assert.equal(g.kills,t.kills);
    assert.equal(info.count,g.kills+g.leaks);
    const kills=events.filter(event=>event.kind==='kill');
    assert.equal(kills.length,t.kills);
    assert(events.some(event=>event.kind==='pulse'&&event.slab===id));
    assert.equal(g.cash,kills.reduce((n,event)=>n+event.value,0)+info.bonus-(g.leaks?2:0));
    const after=clone(g);step(g);assert.deepEqual(g,after);
  }
});

test('Permanent slow follows the victim outside range, respects resistance and never compounds',()=>{
  const a=rock(13),b=rock(13,1,15),g=trial([a,b],[{resist:.5}]),e=g.enemies[0];
  step(g);
  close(e.permanentSlow,.075);
  e.dist=14;e.speed=1;e.slow=.5;e.reduction=.2;
  step(g,1);close(e.dist,14+.5*.8+.5*.925);
  step(g,1);close(e.dist,14+.5*.8+1.5*.925);
});

test('Toxic hits keep their tick phase on refresh, suppress regen, bypass armor and drain shields first',()=>{
  const t=rock(14),g=trial([t]),e=g.enemies[0];
  step(g);t.cooldown=99;
  step(g,1);t.cooldown=0;step(g,.5);t.cooldown=99;
  e.hp=100;e.shield=15;e.armor=.9;e.regen=10;e.speed=1;
  step(g,.5);assert.equal(e.hp,95);assert.equal(e.shield,0);
  step(g,4);assert.equal(e.hp,55);
  step(g,2);close(e.hp,60);close(e.dist,1+6*.75+.5);
  assert(!e.slatePoison);
});

test('Poison damage survives reload with its distinct gem and slate owners and one bounty',()=>{
  const t=rock(14),a=gem(2),g=trial([{x:12,y:8},t],[{}],[a]),e=g.enemies[0];
  step(g);t.cooldown=a.cooldown=99;
  assert(e.slatePoison&&e.poison);
  e.hp=2*e.venom+5;
  step(g,1);
  const restored=clone(g);Forge.init(restored);
  const events=step(g,1);
  assert.deepEqual(events,step(restored,1));assert.deepEqual(g,restored);
  assert.equal(events.filter(e=>e.kind==='kill').length,1);
  assert.equal(t.kills,1);assert.equal(a.kills,0);assert.equal(g.cash,3);
  assert.equal(g.enemies.length,0);
});

test('Area slates strike groups, ignore air, and do not let dead enemies pay twice',()=>{
  for(const id of [15,23]){
    const t=rock(id),g=trial([t],[{hp:4},{hp:4},{air:true},{dist:15}]);
    const events=step(g);
    assert.equal(events.filter(x=>x.kind==='kill').length,2);
    assert.equal(t.kills,2);assert.equal(g.cash,6);
    assert.equal(g.enemies.length,2);
    assert(g.enemies.every(e=>lost(e)===0));
  }
});

test('Hold and damage slates recalculate their attack values on new kills in the same wave',()=>{
  for(const id of [16,19]){
    const t=rock(id,1,13,3),g=trial([t],[{}, {hp:1}]),e=g.enemies[0];
    step(g);assert.equal(t.kills,4);assert.equal(g.enemies.length,1);
    t.cooldown=0;step(g);
    assert.equal(lost(e),id===16?160+4*20:11*20+4*10);
    if(id===16){
      assert.equal(e.stun,1.5);t.cooldown=0;step(g);close(e.stun,1.5-dt);
    }
  }
});

test('Ancient attack uses the full per-kill interval, stable point cuts and the shared stun lock',()=>{
  const t=rock(20,1,13,2),g=trial([t],[{armor:.375,resist:.5}]),e=g.enemies[0];
  const firstSeed=g.seed,lo=50*g.wave+5*t.kills,hi=50*g.wave+120*t.kills;
  const factor=2-.94**2;
  let min=Infinity,max=0;
  for(let i=0;i<1500;i++){
    const before=e.hp;
    t.cooldown=0;step(g);
    const hit=before-e.hp;
    min=Math.min(min,hit);max=Math.max(max,hit);
    assert.equal(e.slateCut,12);close(TD.armorFactor(e),factor);
    if(i===0)close(e.stun,1.25);
    if(i===1)close(e.stun,1.25-dt);
  }
  assert.equal(g.seed,firstSeed);
  assert(min>=Math.round(lo*factor)&&min<=Math.round((lo+4)*factor));
  assert(max<=Math.round(hi*factor)&&max>=Math.round((hi-4)*factor));
  t.cooldown=99;step(g,2.5);assert(!e.slateCut);close(TD.armorFactor(e),.625);
});

test('Ghost stacks only consecutive attacks on the same ID and resets on target or wave change',()=>{
  const t=rock(21),g=trial([t],[{},{}]),[a,b]=g.enemies;
  for(let i=0;i<3;i++){
    t.cooldown=0;
    const before=b.hp;step(g);assert.equal(before-b.hp,200+i*35);
  }
  const copy=clone(g);
  t.cooldown=copy.rocks[0].cooldown=0;
  step(g);step(copy);assert.deepEqual(g,copy);
  a.dist=1.1;t.cooldown=0;step(g);assert.equal(lost(a),200);
  t.cooldown=0;step(g);assert.equal(lost(a),435);
  g.phase='ready';g.enemies=[];
  assert(TD.start(g));assert.equal(t.combo,0);assert.equal(t.focusId,0);
});

test('Each spell effect and chance is rolled from the replayable combat stream, without touching draft draws',()=>{
  for(const [id,rate,power] of [[18,.3,120],[22,.45,250]]){
    const t=rock(id),g=trial([t],Array.from({length:5},()=>({air:id===22})));
    const seed=g.seed,counts=new Map();
    for(let i=0;i<2500;i++){
      const before=g.enemies.map(e=>e.hp);
      t.cooldown=0;
      const cast=step(g).find(e=>e.kind==='skill');
      const hits=g.enemies.map((e,j)=>before[j]-e.hp);
      const extra=cast?power:0,base=hits.pop()-extra;
      assert(id===18?base>=30&&base<=40:base===100);
      if(!cast){assert(hits.every(loss=>loss===0));continue}
      counts.set(cast.value,(counts.get(cast.value)||0)+1);
      assert.equal(hits.filter(d=>d===power).length,{'爆破':4,'冰霜':0,'連鎖':2}[cast.value]);
      if(cast.value==='冰霜')assert.equal(g.enemies.at(-1).reduction,.4);
    }
    assert.equal(g.seed,seed);
    assert.equal(counts.size,3);for(const n of counts.values())assert(Math.abs(n/2500-rate/3)<.03);
  }
});

test('Viper kill aura refreshes in ongoing combat, including after JSON restoration',()=>{
  const t=rock(23,1,13,9),a=gem(6),g=trial([t],[{hp:.1},{}],[a]);
  const power=TD.effective(g,a).damage;
  t.cooldown=99;
  step(g);
  assert.equal(t.kills,10);
  const next=TD.effective(g,a).damage;
  assert(next>power);close(lost(g.enemies[0]),next+50*dt);
  const copy=clone(g);
  for(let i=0;i<240;i++)assert.deepEqual(step(g),step(copy));
  assert.deepEqual(g,copy);
});

test('A midwave restore replays mixed slates identically on ground and flight, without extra bounty',()=>{
  for(const wave of [23,24]){
    const g=TD.create(0,1,404);
    g.lives=g.maxLives=300;g.phase='ready';g.wave=wave-1;
    g.rocks=Array.from({length:12},(_,i)=>rock(12+i,i+1));
    assert(TD.start(g));
    for(let i=0;i<570;i++)step(g);
    assert.equal(g.phase,'running');
    const restored=clone(g);Forge.init(restored);
    const complete=game=>{
      const events=[];
      for(let i=0;game.phase==='running'&&i<9000;i++)TD.step(game,dt,event=>events.push(event));
      assert.equal(game.phase,'build');assert.equal(game.kills+game.leaks,game.total);
      assert.equal(game.kills,game.rocks.reduce((count,r)=>count+r.kills,0));
      return events
    };
    assert.deepEqual(complete(g),complete(restored));
    assert.deepEqual(g,restored);
  }
});
