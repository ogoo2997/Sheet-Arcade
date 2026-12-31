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
    assert.equal(g.cash,info.bonus-2);
    assert(!('shards' in g));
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

test('Runner resists both slows. Armor aura cuts points after slate mitigation',()=>{
  const frost={x:0,y:13,slab:2,rank:3},breaker={x:1,y:15,slab:3,rank:3};
  const g=launch(22,[tower(1)],[frost]);
  TD.step(g,.1);
  const e=g.enemies[0];assert.equal(e.type,7);assert(e.resist>0);
  close(e.dist,e.speed*.1*(1-Forge.slabs[2].values[2]*(1-e.resist)));
  close(e.reduction,TD.stats(1).slow*(1-e.resist));
  const prior=e.dist;TD.step(g,.1);
  close(e.dist-prior,e.speed*.1*(1-e.reduction));
  for(const level of [2,4]){
    const h=launch(26,[tower(20,level)],[breaker]);
    h.combatSeed=1000; // First attack has no bonus, isolating the two armor reductions.
    TD.step(h,.1);
    const armored=h.enemies[0],s=TD.stats(20,level);
    const shred=Forge.slabs[3].values[2];
    assert.equal(armored.type,2);
    assert.equal(armored.fieldCut,4);
    assert.equal(armored.fieldShred,shred);
    const fraction=armored.armor*(1-shred),points=fraction/(.06*(1-fraction))-s.armorCut;
    const factor=points>=0?1/(1+.06*points):2-.94**(-points);
    const pulse=Forge.pulse(breaker,26);
    assert.equal(armored.maxHp-armored.hp,Math.round(s.damage*factor)+Math.round(pulse.damage*factor));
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
  assert.equal(g.cash,info.totalBounty+info.bonus);
  const settled=g.cash;
  TD.step(g,1);assert.equal(g.cash,settled);
  assert(!('shards' in g));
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
    delete saved.research;
    for(const key of ['speed','armor','shield','maxShield','resist','regen','bounty','leak','fieldShred','fieldSlow'])
      delete saved.enemies[0][key];
    advance(saved);
    assert.equal(saved.phase,'build');assert.equal(saved.roundLeaks,total);
    assert.equal(saved.lives,1000-incoming.leak);
    assert.equal(saved.cash,incoming.bonus-2);
    assert.deepEqual(saved.research,[0,0,0]);
    saved.phase='ready';assert(TD.start(saved));
    assert(saved.order.includes('7'));
  }
});

test('Falling on a boss wave does not award a completion bonus or repeat the prior payout',()=>{
  const g=TD.create(0,1,78);
  Object.assign(g,{wave:39,phase:'ready',lives:1,cash:88});
  assert(TD.start(g));advance(g);
  assert.equal(g.phase,'lost');assert.equal(g.bonus,0);
  assert.equal(g.cash,88);assert(!('shardGain' in g));
});

test('Each slate can defend a wave on its own and owns exactly the kills and bounties it dealt',()=>{
  for(let slab=0;slab<Forge.slabs.length;slab++)for(let rank=1;rank<=3;rank++){
    const r={x:5,y:13,slab,rank};
    const g=launch(1,[],[r]),events=[];
    const start=Forge.pulse(r,1);
    assert(start.damage<Forge.pulse(r,20).damage);
    assert(Forge.pulse(r,20).damage<Forge.pulse(r,40).damage);
    assert.equal(start.radius,Forge.slabs[slab].ranges[rank-1]);
    advance(g,e=>events.push(e));
    assert.equal(g.phase,'build');assert.equal(g.towers.length,0);
    assert.equal(g.kills,8);assert.equal(g.kills,r.kills);
    assert.equal(g.cash,52);assert.equal(events.filter(e=>e.kind==='kill').length,8);
    assert(events.some(e=>e.kind==='pulse'&&e.slab===slab&&e.rank===rank&&e.radius===start.radius));
    assert(!events.some(e=>e.kind==='shot'));
  }
});

test('Pulses hit all live targets in range, stop outside, and never accumulate idle charges',()=>{
  const r={x:1,y:13,slab:1,rank:2};
  const g=launch(21,[],[r]),events=[];
  const tick=()=>TD.step(g,1/60,e=>events.push(e));
  tick();
  const e=g.enemies[0],cooldown=r.cooldown;
  assert.equal(events.length,1);assert.equal(events[0].kind,'pulse');
  assert.equal(cooldown,Forge.pulse(r,21).delay);
  const shield=e.shield;
  tick();
  assert.equal(events.length,1);assert.equal(shield,e.shield);
  g.next=1000;
  while(g.enemies.length)tick();
  assert(!r.cooldown);
  events.length=0;
  const a={...e,hp:9999,dist:0,shield:0},b={...a,id:2,dist:.4},c={...a,id:3,dist:8};
  g.enemies.push(a,b,c);
  tick();tick();
  assert.equal(events.length,1);
  assert(a.hp<9999);assert.equal(a.hp,b.hp);assert.equal(c.hp,9999);
});

test('Moon pulses spend their bonus only against shields, including a partially broken shield',()=>{
  for(const shield of [0,24,3000]){
    const r={x:0,y:13,slab:4,rank:2};
    const g=launch(21,[],[r]);
    r.cooldown=1;
    TD.step(g,1/60);
    const e=g.enemies[0];
    e.shield=shield;r.cooldown=0;
    const power=Math.round(Forge.pulse(r,21).damage*(1-e.armor));
    const multiplier=1+Forge.slabs[r.slab].values[r.rank-1];
    TD.step(g,1/60);
    close(e.shield,Math.max(0,shield-power*multiplier));
    close(e.maxHp-e.hp,Math.max(0,power-shield/multiplier));
  }
});

test('Thunder pulses hit ground and air with a bonus only on flight waves',()=>{
  for(const n of [16,22]){
    const r={x:0,y:13,slab:5,rank:1};
    const g=launch(n,[],[r]);
    TD.step(g,1/60);
    const e=g.enemies[0],power=Forge.pulse(r,n).damage;
    assert.equal(e.air,n===16);
    const mult=e.air?1+Forge.slabs[5].values[0]:1;
    assert.equal(e.maxHp-e.hp,Math.round(power*(1-e.armor)*mult));
  }
});

test('New waves follow the four-wave flight clock and independent HP curves',()=>{
  const normal=TD.create(1,1),hard=TD.create(1,2);
  assert.equal(normal.lives,15);assert.equal(normal.maxLives,15);
  const hp=(g,n)=>TD.intel(g,n).groups.find(c=>c.type===0).hp;
  for(const [wave,value] of [[1,10],[2,30],[4,70],[5,90],[8,240],[10,470],[15,1000],
                            [20,1350],[30,7150],[35,11500],[40,10500],[42,23000]]){
    assert.equal(hp(normal,wave),value,'wave '+wave);
  }
  for(let n=1;n<=80;n++){
    const info=TD.intel(normal,n);
    assert.equal(info.air,n%4===0);
    if(n%20===0)assert(info.boss);
  }
  assert.equal(hp(hard,15),Math.ceil(hp(normal,15)*1.2));
  assert.equal(hp(hard,17),Math.ceil(hp(normal,17)*1.4));
  assert.equal(hp(hard,20),Math.ceil(hp(normal,20)*1.2));
});

test('Both prior balance revisions finish the saved roster with its original lane, speed and HP',()=>{
  for(const [wave,air,hp,earlyHP,speed] of [
    [12,false,9441,9441,3.83],[13,true,8343,8343,3.83],[18,true,21127,21127,3.88],
    [20,false,77187,77187,3.9],[40,false,637835,702815,4.09],[41,false,399894,440649,4.1]
  ]){
    const game=launch(wave);
    for(const version of [0,1]){
      const old=clone(game);
      if(version)old.groundCurve=1;else delete old.groundCurve;
      const before=TD.intel(old,wave);
      assert.equal(before.air,air);assert.equal(TD.air(wave,old),air);
      assert.equal(before.hp,version?hp:earlyHP);
      assert.equal(before.groups[0].speed,speed);
      assert.deepEqual(TD.intel(old,wave+1),TD.intel(game,wave+1));
      for(const phase of ['lost','win','build']){
        const closed={...old,phase};
        assert.equal(TD.air(wave,closed),TD.air(wave));
        assert.deepEqual(TD.intel(closed,wave),TD.intel(game,wave));
      }
      TD.step(old,.1);
      assert.equal(old.enemies[0].air,air);
      const resumed=clone(old);
      advance(resumed);assert.equal(resumed.lives,1000-before.leak);
      resumed.phase='ready';assert(TD.start(resumed));
      assert.deepEqual(TD.intel(resumed,wave+1),TD.intel(game,wave+1));
    }
  }
});
