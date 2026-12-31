const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const source=['path.js','gems.js','forge.js','engine.js']
  .map(f=>fs.readFileSync(path.join(__dirname,'..','src','td',f),'utf8')).join('\n');
const {TD,Forge}=Function(source+'\nreturn {TD,Forge}')();
const clone=g=>JSON.parse(JSON.stringify(g));
const tower=(type,level=1,x=1,y=13)=>({type,level,x,y,kills:0,target:0,cooldown:0});
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function launch(n,towers=[],rocks=[]){
  const g=TD.create(0,1,91);
  Object.assign(g,{wave:n-1,phase:'ready',towers,rocks,lives:1000});
  assert(TD.start(g));return g;
}
function advance(g,emit){
  let frames=0;
  while(g.phase==='running'&&frames++<9000)TD.step(g,1/60,emit);
  assert.notEqual(g.phase,'running');
}

test('Intel describes the actual roster, full HP with shields, leakage and payouts across 60 waves',()=>{
  const uniqueBosses=new Set(),orders=new Set();
  for(let n=1;n<=60;n++){
    const g=TD.create(n%3,n%3,89);
    Object.assign(g,{phase:'ready',wave:n-1,lives:1000});
    const before=clone(g),info=TD.intel(g);
    assert.deepEqual(g,before);
    assert.equal(info.chapter,n<=20?'戰役':n<=40?'精英':'無盡');
    assert.equal(info.air,TD.air(n));
    assert.equal(!!info.boss,n%5===0);
    if(info.boss)uniqueBosses.add(info.boss);
    assert.equal(info.groups.find(c=>c.type===4)?.count||0,n%5===0?1:0);
    assert(TD.start(g));
    if(n>20&&n<=40)orders.add(g.order);
    assert.deepEqual(TD.intel(g,n),info);
    assert.deepEqual(TD.preview(g,n),info.groups.map(({type,count})=>({type,count})));
    const counts=Array(TD.units.length).fill(0);
    let hp=0,bounty=0,frames=0;
    while(g.phase==='running'&&frames++<1600){
      const prior=g.spawned;
      TD.step(g,.1);
      if(prior===g.spawned)continue;
      const e=g.enemies.at(-1);
      const row=info.groups.find(c=>c.type===e.type);
      assert(row.trait&&TD.units[e.type].name&&TD.units[e.type].title);
      for(const k of ['hp','speed','armor','bounty','leak','regen','resist','shield'])assert.equal(e[k],row[k]);
      assert.equal(e.air,info.air);
      counts[e.type]++;hp+=e.hp+e.shield;bounty+=e.bounty;
    }
    for(const group of info.groups)assert.equal(group.count,counts[group.type]);
    assert.equal(g.phase,n===20?'win':'build');
    assert.equal(g.spawned,info.count);assert.equal(hp,info.hp);
    assert.equal(bounty,info.totalBounty);assert.equal(g.lives,1000-info.leak);
    assert.equal(g.cash,info.bonus-2);assert.equal(g.shards,Forge.yieldFor(n,false));
  }
  assert.equal(orders.size,20);assert.equal(uniqueBosses.size,12);
});

test('Difficulty affects health, speed and armor, and endless waves continue to grow',()=>{
  const [easy,normal,hard]=[0,1,2].map(d=>TD.create(0,d,32));
  for(const key of ['hp','armor','speed']){
    const values=[easy,normal,hard].map(g=>TD.intel(g,40).groups.find(c=>c.type===2)[key]);
    assert(values[0]<values[1]&&values[1]<values[2]);
  }
  for(let n=41;n<=80;n++){
    const a=TD.intel(normal,n-20),b=TD.intel(normal,n);
    assert(b.hp>a.hp);assert(b.interval<a.interval);
    assert.equal(b.air,a.air);
  }
  for(let n=1;n<=80;n++){
    const base=TD.intel(normal,n).hp;
    assert(TD.intel(easy,n).hp<base&&base<TD.intel(hard,n).hp);
  }
  assert.equal(TD.intel(normal,0),null);
  assert.deepEqual(TD.preview(normal,-1),[]);
});

test('Shield absorbs hits and poison, then excess damage spills into HP',()=>{
  const g=launch(21,[tower(2)]);
  TD.step(g,1/60);
  const e=g.enemies[0];
  assert.equal(e.type,5);assert.equal(e.hp,e.maxHp);
  assert(e.shield>0&&e.shield<e.maxShield);
  const shield=e.shield;
  TD.step(g,.25);close(e.shield,shield-.25*e.venom);
  e.shield=1;
  TD.step(g,.25);close(e.hp,e.maxHp-(.25*e.venom-1));assert.equal(e.shield,0);
});

test('Poison suppresses regeneration only for its remaining duration',()=>{
  const g=launch(27,[tower(2)]);
  TD.step(g,1/60);
  const e=g.enemies[0];assert.equal(e.type,6);
  e.hp-=100;e.poison=.25;g.towers[0].cooldown=10;
  const {hp,venom}=e;
  TD.step(g,.5);close(e.hp,hp-.25*venom+.25*e.regen);
  assert.equal(e.venom,0);assert(e.regen>0);
  e.hp=e.maxHp-1;TD.step(g,.2);assert.equal(e.hp,e.maxHp);
});

test('Runner resists both field and gem, strongest slow applies, armor shred never stacks',()=>{
  const frost={x:0,y:13,slab:2,rank:3},breaker={x:1,y:15,slab:3,rank:3};
  const g=launch(22,[tower(1)],[frost]);
  TD.step(g,.1);
  const e=g.enemies[0];assert.equal(e.type,7);assert(e.resist>0);
  close(e.dist,e.speed*.1*(1-Forge.slabs[2].values[2]*(1-e.resist)));
  close(e.reduction,TD.stats(1).slow*(1-e.resist));
  const prior=e.dist;TD.step(g,.1);
  close(e.dist-prior,e.speed*.1*(1-e.reduction));
  for(const level of [2,4]){
    const h=launch(26,[tower(6,level)],[breaker]);
    TD.step(h,.1);
    const armored=h.enemies[0],s=TD.stats(6,level);
    const shred=Math.max(s.shred,Forge.slabs[3].values[2]);
    assert.equal(armored.type,2);
    assert.equal(armored.maxHp-armored.hp,Math.round(s.damage*(1-armored.armor*(1-shred))*(1+s.shred*.24)));
  }
});

test('Wave 40 pays the perfect bonus once and JSON restoration reproduces enhanced attacks',()=>{
  const g=TD.create(0,1,92);
  g.phase='ready';g.wave=39;g.research=[3,3,3];
  for(let i=1;i<=15;i++){
    g.towers.push({...tower(9+i%7,5,i,13),mastery:2},tower(8+i%8,5,i,15));
  }
  g.rocks=[0,1,2,3].map(slab=>({x:slab+2,y:12,slab,rank:3}));
  const info=TD.intel(g);
  assert(TD.start(g));
  for(let i=0;i<650;i++)TD.step(g,1/60);
  const restored=clone(g),a=[],b=[];
  Forge.init(restored);advance(g,e=>a.push(e));advance(restored,e=>b.push(e));
  assert.deepEqual(a,b);assert.deepEqual(g,restored);
  assert.equal(g.kills,info.count);assert.equal(g.phase,'build');
  assert.equal(g.cash,info.totalBounty+info.bonus);assert.equal(g.shardGain,4);
  TD.step(g,1);assert.equal(g.shards,4);
});

test('Legacy running saves retain their roster and settle even with a mismatched spawn count',()=>{
  const short=clone(launch(5));delete short.order;short.total=6;
  assert.equal(TD.intel(short,5).boss,'');
  assert(!TD.intel(short,5).groups.some(a=>a.type===4));
  for(const total of [19,30,44]){
    const old=clone(launch(21));delete old.order;old.total=total;
    const incoming=TD.intel(old,21);
    assert.equal(incoming.count,total);
    assert(incoming.groups.every(c=>c.type<5));
    TD.step(old,.1);
    const saved=clone(old);
    for(const key of ['shards','shardWave','shardGain','research'])delete saved[key];
    for(const key of ['speed','armor','shield','maxShield','resist','regen','bounty','leak','fieldShred','fieldSlow'])
      delete saved.enemies[0][key];
    advance(saved);
    assert.equal(saved.phase,'build');assert.equal(saved.roundLeaks,total);
    assert.equal(saved.lives,1000-incoming.leak);
    assert.equal(saved.shardGain,1);assert.equal(saved.shards,29);
    saved.phase='ready';assert(TD.start(saved));
    assert(saved.order.includes('7'));
  }
});

test('Falling on a boss wave does not award a completion bonus or repeat the prior payout',()=>{
  const g=TD.create(0,1,78);
  Object.assign(g,{wave:39,phase:'ready',lives:1,shards:8,shardGain:2,shardWave:39});
  assert(TD.start(g));advance(g);
  assert.equal(g.phase,'lost');assert.equal(g.bonus,0);
  assert.equal(g.shards,8);assert.equal(g.shardGain,0);
});
