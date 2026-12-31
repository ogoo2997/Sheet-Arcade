const assert=require('node:assert/strict');
const test=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const source=['path.js','gems.js','forge.js'].map(file=>readFileSync(join(__dirname,'..','src','td',file),'utf8')).join('\n');
const {Route,Gems,Forge}=Function(source+'\nreturn {Route,Gems,Forge}')();

function make(){
  const g={phase:'build',map:0,wave:0,cash:0,towers:[],rocks:[],draft:[],roundLeaks:0};
  g.path=Route.find(g);
  Gems.init(g,17);
  Forge.init(g);
  return g;
}
function reload(g){
  const saved=JSON.parse(JSON.stringify(g));
  Forge.init(saved);
  return saved;
}
function reject(g,action){
  const before=structuredClone(g);
  assert.equal(action(),false);
  assert.deepEqual(g,before);
}
const stone=(x,type,level=1)=>({x,y:4,type,level,target:0,cooldown:0,kills:0});
const base=Object.freeze({damage:100,poison:50,delay:1,range:6,chain:4,aura:.22});

test('Settlement pays once per completed wave, including boss, victory and endless waves',()=>{
  const g=make();
  assert.deepEqual([g.shards,g.shardGain,g.research,g.towers,g.rocks],[0,0,[0,0,0],[],[]]);
  assert.equal(Forge.payout(g),0);
  for(const n of [0,-1,1.5,NaN])assert.equal(Forge.yieldFor(n),0);
  let total=0;
  for(let wave=1;wave<=30;wave++){
    g.wave=wave;
    g.roundLeaks=wave%3===0?2:0;
    g.phase='running';
    assert.equal(Forge.payout(g),0);
    assert.equal(Forge.payout({...g,phase:'lost'}),0);
    g.phase=wave===20?'win':'build';
    const gain=(wave%5?1:3)+(g.roundLeaks?0:1);
    total+=gain;
    assert.equal(Forge.yieldFor(wave,!g.roundLeaks),gain);
    assert.equal(Forge.payout(g),gain);
    assert.equal(Forge.payout(g),0);
    assert.equal(Forge.payout(reload(g)),0);
    assert.equal(g.shardGain,gain);
    assert.equal(g.shards,total);
    assert.equal(g.cash,0);
  }
});

test('Old saves recover settled shard rewards without paying for failed or unfinished waves',()=>{
  for(const phase of ['lost','running','build','ready','pick','win']){
    const old={phase,wave:5,records:[{n:1,l:0},{n:2,l:1},{n:3,l:0},{n:4,l:0},{n:5,l:0}],
      towers:[stone(1,0)],rocks:[{x:2,y:4}]};
    Forge.init(old);
    const finished=phase!=='lost'&&phase!=='running';
    assert.equal(old.shards,finished?11:7);
    assert.equal(old.shardWave,finished?5:4);
    assert.equal(old.shardGain,finished?4:0);
    assert.deepEqual(old.records.map(r=>r.shards),[2,1,2,2,finished?4:undefined]);
    assert.deepEqual(reload(old),old);
    if(phase==='running'){
      old.phase='build';old.roundLeaks=0;
      assert.equal(Forge.payout(old),4);
      assert.equal(old.shards,11);
    }
  }
  const g=make();
  g.shards=-1;g.research=[4,1.5,2,1];
  g.towers=[{...stone(1,0),mastery:1},{...stone(2,1,5),mastery:999}];
  g.rocks=[{x:3,y:4,slab:4,rank:1},{x:4,y:4,slab:0,rank:0}];
  Forge.init(g);
  assert.deepEqual(g.research,[0,0,2]);
  assert.equal(g.shards,0);
  assert(g.towers.every(t=>t.mastery===undefined));
  assert(g.rocks.every(r=>r.slab===undefined&&r.rank===undefined));
});

test('Engraving is manual, keeps existing obstacles in place and gives only a partial refund',()=>{
  for(const id of [0,1,2,3]){
    const g=make();
    for(let i=1;i<=5;i++)assert(Gems.place(g,i,14));
    assert(Gems.keep(g,g.draft[0]));
    const r=g.rocks[1],original={...r},path=g.path;
    assert.equal(Forge.refund(r),0);
    reject(g,()=>Forge.engrave(g,r,id));
    g.shards=20;
    for(const bad of [-1,4,.5,'0',null,undefined])reject(g,()=>Forge.engrave(g,r,bad));
    reject(g,()=>Forge.engrave(g,g.towers[0],id));
    reject(g,()=>Forge.engrave(g,{...r},id));
    reject(g,()=>Forge.salvage(g,r));
    for(let rank=1;rank<=3;rank++){
      assert(Forge.engrave(g,r,id));
      assert.equal(r.rank,rank);
      assert.equal(g.shards,[18,15,10][rank-1]);
      assert.equal(Forge.refund(r),[1,2,5][rank-1]);
      reject(g,()=>Forge.engrave(g,r,(id+1)%4));
      assert.deepEqual(reload(g),g);
    }
    reject(g,()=>Forge.engrave(g,r,id));
    reject(g,()=>Forge.salvage(g,{...r}));
    assert(Forge.salvage(g,r));
    assert.deepEqual(r,original);
    assert.equal(g.shards,15);
    assert.equal(g.cash,0);
    assert.equal(g.path,path);
    assert.deepEqual(Route.find(g),path);
    reject(g,()=>Forge.salvage(g,r));
    assert(Forge.engrave(g,r,(id+1)%4));
  }
});

test('Enemy fields use exact fractional radii and strongest overlap, and refresh after edits or reload',()=>{
  const g=make();
  g.shards=50;
  const a={x:1,y:4},b={x:3,y:4},c={x:2,y:5};
  g.rocks.push(a,b,c);
  const enemy={x:3.5,y:4,air:true};
  assert.deepEqual(Forge.field(g,enemy),{slow:0,shred:0});
  assert(Forge.engrave(g,a,2));
  assert.equal(Forge.field(g,enemy).slow,.14);
  assert.equal(Forge.field(g,{...enemy,x:3.501}).slow,0);
  for(const [r,id] of [[b,2],[b,2],[c,3],[c,3],[c,3]])assert(Forge.engrave(g,r,id));
  const both={slow:.24,shred:.68};
  assert.deepEqual(Forge.field(g,enemy),both);
  assert.deepEqual(Forge.field(reload(g),enemy),both);
  assert.deepEqual(Forge.field(g,{x:36,y:30}),{slow:0,shred:0});
  assert(Forge.salvage(g,b));
  assert.equal(Forge.field(g,enemy).slow,.14);
  reject(g,()=>Gems.remove(g,c.x,c.y));
  assert.equal(Forge.field(g,enemy).shred,.68);
  assert(Forge.salvage(g,c));
  assert(Gems.remove(g,c.x,c.y));
  assert.equal(Forge.field(g,enemy).shred,0);
  assert.deepEqual(Forge.stats(g,enemy,base),base);
});

test('Research and mastery scale damage, poison, rate and range with the strongest allied slabs only',()=>{
  const g=make(),t=stone(5,2,5);
  t.haste=.22;
  g.towers.push(t);
  g.cash=5000;g.shards=100;
  const before=Forge.stats(g,t,base);
  assert.deepEqual(before,base);
  for(let i=0;i<3;i++)assert(Forge.improve(g,t));
  for(let i=0;i<3;i++){
    for(const cost of Forge.research[i].costs){
      const cash=g.cash;
      assert(Forge.study(g,i));
      assert.equal(g.cash,cash-cost);
    }
    reject(g,()=>Forge.study(g,i));
  }
  for(const [x,id,ranks] of [[2,0,1],[10,0,3],[3,1,2],[4,1,3]]){
    const r={x,y:4};
    g.rocks.push(r);
    for(let i=0;i<ranks;i++)assert(Forge.engrave(g,r,id));
  }
  const s=Forge.stats(g,t,base);
  assert.equal(s.damage,225);
  assert.equal(s.poison,113);
  assert(Math.abs(s.delay-1/1.71)<1e-10);
  assert(Math.abs(s.range-7.65)<1e-10);
  assert.equal(s.chain,4);assert.equal(s.aura,.22);
  assert.equal(t.haste,.22);
  assert.deepEqual(Forge.field(g,t),{slow:0,shred:0});
  assert.equal(Forge.stats(g,{...t,x:30},base).damage,185);
  assert.deepEqual(Forge.stats(reload(g),t,base),s);
  assert.deepEqual(before,base);
});

test('All tower types can be improved for gold, up to tier V plus three refinements',()=>{
  for(let type=0;type<16;type++){
    const g=make(),t=stone(1,type);
    g.towers.push(t);
    reject(g,()=>Forge.improve(g,t));
    g.cash=1250;
    const costs=[55,95,155,245,150,230,320];
    costs.forEach((price,i)=>{
      assert.equal(Forge.cost(t),price);
      assert(Forge.improve(g,t));
      assert.equal(t.level,Math.min(5,i+2));
      assert.equal(t.mastery||0,Math.max(0,i-3));
    });
    assert.equal(g.cash,0);
    assert.equal(g.shards,0);
    assert.equal(Forge.cost(t),0);
    g.cash=2000;
    reject(g,()=>Forge.improve(g,t));
    assert.deepEqual(reload(g),g);
  }
});

test('Invalid research, draft gems, stale objects and combat or end states cannot spend currencies',()=>{
  const g=make(),t=stone(1,1),r={x:2,y:4};
  g.rocks.push(r);g.towers.push(t);g.shards=10;
  reject(g,()=>Forge.study(g,0));
  g.cash=1000;
  for(const i of [-1,3,'0',.5,null])reject(g,()=>Forge.study(g,i));
  for(let x=1;x<=5;x++)assert(Gems.place(g,x,0));
  reject(g,()=>Forge.improve(g,g.draft[0]));
  reject(g,()=>Forge.improve(g,{...t}));
  assert(Forge.engrave(g,r,0));
  for(const phase of ['running','win','lost']){
    g.phase=phase;
    reject(g,()=>Forge.improve(g,t));
    reject(g,()=>Forge.study(g,0));
    reject(g,()=>Forge.engrave(g,r,0));
    reject(g,()=>Forge.salvage(g,r));
  }
});

test('Recipe fusion preserves the best paid mastery from any ingredient and ignores forged bonuses',()=>{
  for(const draft of [true,false]){
    const g=make(),a=stone(1,0),b=stone(6,1,5),c=stone(7,3,5);
    g.towers.push(b,c);g.cash=600;
    assert(Forge.improve(g,b));assert(Forge.improve(g,b));assert(Forge.improve(g,c));
    if(draft){
      g.phase='pick';
      g.draft=[a,...[2,3,4,5].map(x=>stone(x,7))];
    }else g.towers.push(a);
    const offer=Gems.options(g,a).find(o=>o.type===8);
    assert.equal(offer.level,5);assert.equal(offer.mastery,2);
    assert(Gems.combine(g,a,{...offer,mastery:3}));
    assert.equal(g.towers.length,1);
    const out=g.towers[0];
    assert.deepEqual([out.type,out.level,out.mastery,out.x,out.y],[8,5,2,1,4]);
    assert.equal(Forge.cost(out),320);
    assert.equal(g.rocks.length,draft?6:2);
    assert(g.rocks.every(r=>r.mastery===undefined));
    assert.deepEqual(reload(g),g);
  }
});
