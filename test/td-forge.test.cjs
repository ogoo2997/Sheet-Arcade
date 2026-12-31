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

test('Old saves keep paid slates and mastery without duplicating currency or creating a shop',()=>{
  for(const phase of ['lost','running','build','ready','pick','win']){
    const old={phase,wave:5,shards:40,shardGain:2,shardWave:4,cash:87,research:[1,0,2],
      towers:[{...stone(1,0,5),mastery:1},{...stone(3,8,6),mastery:3}],
      rocks:[{x:2,y:4,slab:0,rank:3},{x:4,y:4,slab:2,rank:1,cooldown:.35,kills:7}]};
    Forge.init(old);
    for(const k of ['shards','shardWave','shardGain'])assert(!(k in old));
    assert.equal(old.cash,87);
    assert.deepEqual(old.research,[1,0,2]);
    assert.deepEqual(old.towers.map(t=>t.mastery),[1,3]);
    assert.deepEqual(old.rocks.map(r=>[r.slab,r.rank,r.kills]),[[0,3,0],[2,1,7]]);
    assert.equal(old.rocks[1].cooldown,.35);
    assert.deepEqual(reload(old),old);
  }
  for(const name of ['engrave','refund','salvage','payout','yieldFor'])assert.equal(Forge[name],undefined);
  const g=make();
  g.research=[4,1.5,2,1];
  g.towers=[{...stone(1,0),mastery:1},{...stone(2,1,5),mastery:999}];
  g.rocks=[{x:3,y:4,slab:6,rank:1},{x:4,y:4,slab:0,rank:0}];
  Forge.init(g);
  assert.deepEqual(g.research,[0,0,2]);
  assert(g.towers.every(t=>t.mastery===undefined));
  assert(g.rocks.every(r=>r.slab===undefined&&r.rank===undefined));
});

test('All 18 same-hand patterns have usable, distinct ingredients and consume exactly one pick',()=>{
  const signatures=new Set();
  assert.equal(Forge.slabs.length,6);
  assert.equal(Forge.patterns.length,18);
  for(const [patternIndex,{slab,rank,needs}] of Forge.patterns.entries()){
    const g=make();
    assert.equal(needs.length,rank+1);
    assert(needs.every(id=>Number.isInteger(id)&&id>=0&&id<8));
    const sig=needs.slice().sort().join(',');
    assert(!signatures.has(sig));
    signatures.add(sig);
    g.draws=Array.from({length:5},(_,i)=>({type:needs[i]??0,level:1+i}));
    for(let i=1;i<=5;i++)assert(Gems.place(g,i,14));
    const path=g.path;
    const anchor=g.draft[1],offer=Gems.slabOptions(g,anchor).find(o=>o.patternIndex===patternIndex);
    assert(offer);
    assert(Gems.castSlab(g,anchor,offer));
    assert.equal(g.towers.length,0);
    assert.equal(g.rocks.length,5);
    assert.equal(g.draft.length,0);
    assert.equal(g.phase,'ready');
    assert.equal(g.cash,0);
    assert.equal(g.path,path);
    assert.deepEqual(Route.find(g),path);
    const engraved=g.rocks.filter(Forge.engraved);
    assert.deepEqual(engraved,[{x:anchor.x,y:anchor.y,slab,rank,kills:0}]);
    assert.deepEqual(reload(g),g);
    assert(Gems.remove(g,anchor.x,anchor.y));
    assert.equal(g.cash,0);
    assert.equal(g.rocks.length,4);
  }
});

test('Enemy fields use exact fractional radii and strongest overlap and refresh after removal or reload',()=>{
  const g=make();
  const a={x:1,y:4,slab:2,rank:1},b={x:3,y:4,slab:2,rank:2},c={x:2,y:5,slab:3,rank:3};
  const enemy={x:3.5,y:4,air:true};
  assert.deepEqual(Forge.field(g,enemy),{slow:0,shred:0});
  g.rocks.push(a);
  assert.equal(Forge.field(g,enemy).slow,.14);
  assert.equal(Forge.field(g,{...enemy,x:3.501}).slow,0);
  g.rocks.push(b,c,{x:1,y:5,slab:4,rank:3},{x:3,y:5,slab:5,rank:3});
  const both={slow:.24,shred:.68};
  assert.deepEqual(Forge.field(g,enemy),both);
  assert.deepEqual(Forge.field(reload(g),enemy),both);
  assert.deepEqual(Forge.field(g,{x:36,y:30}),{slow:0,shred:0});
  assert(Gems.remove(g,b.x,b.y));
  assert.equal(Forge.field(g,enemy).slow,.14);
  assert(Gems.remove(g,c.x,c.y));
  assert.equal(Forge.field(g,enemy).shred,0);
  assert.deepEqual(Forge.stats(g,enemy,base),base);
});

test('Research and mastery scale damage, poison, rate and range with the strongest allied slabs only',()=>{
  const g=make(),t=stone(5,2,5);
  t.haste=.22;
  g.towers.push(t);
  g.cash=5000;
  const before=Forge.stats(g,t,base);
  assert.deepEqual(before,base);
  t.mastery=3; // Legacy refinement from an earlier save.
  for(let i=0;i<3;i++){
    for(const cost of Forge.research[i].costs){
      const cash=g.cash;
      assert(Forge.study(g,i));
      assert.equal(g.cash,cash-cost);
    }
    reject(g,()=>Forge.study(g,i));
  }
  for(const [x,id,ranks] of [[2,0,1],[10,0,3],[3,1,2],[4,1,3]]){
    g.rocks.push({x,y:4,slab:id,rank:ranks});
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

test('Only hybrids can spend gold for grade VI, never buying a refinement',()=>{
  for(let type=0;type<16;type++){
    const g=make(),t=stone(1,type);
    g.towers.push(t);
    reject(g,()=>Forge.improve(g,t));
    g.cash=910;
    if(type<8){
      for(let l=1;l<=6;l++){
        t.level=l;
        assert.equal(Forge.cost(t),0);
        reject(g,()=>Forge.improve(g,t));
      }
      continue;
    }
    const costs=[55,95,155,245,360];
    costs.forEach((price,i)=>{
      assert.equal(Forge.cost(t),price);
      assert(Forge.improve(g,t));
      assert.equal(t.level,i+2);
      assert.equal(t.mastery,undefined);
    });
    assert.equal(g.cash,0);
    assert.equal(Forge.cost(t),0);
    g.cash=2000;
    reject(g,()=>Forge.improve(g,t));
    assert.deepEqual(reload(g),g);
  }
});

test('Invalid research, draft gems, stale objects and combat or end states cannot spend gold',()=>{
  const g=make(),t=stone(1,8);
  g.towers.push(t);
  reject(g,()=>Forge.study(g,0));
  g.cash=1000;
  for(const i of [-1,3,'0',.5,null])reject(g,()=>Forge.study(g,i));
  for(let x=1;x<=5;x++)assert(Gems.place(g,x,0));
  reject(g,()=>Forge.improve(g,g.draft[0]));
  reject(g,()=>Forge.improve(g,{...t}));
  for(const phase of ['running','win','lost']){
    g.phase=phase;
    reject(g,()=>Forge.improve(g,t));
    reject(g,()=>Forge.study(g,0));
  }
});

test('Tier VI keeps legacy refinements through a paid upgrade or matched pair',()=>{
  for(const paid of [false,true]){
    const g=make(),a={...stone(1,8,5),mastery:2},b={...stone(2,8,5),mastery:1};
    g.towers.push(a,b);g.cash=500;
    if(paid){
      assert(Forge.improve(g,a));
      assert.equal(g.cash,140);
    }else{
      const offer=Gems.options(g,b).find(o=>o.kind==='pair');
      assert.equal(offer.level,6);assert.equal(offer.mastery,2);
      assert(Gems.combine(g,b,{...offer,mastery:3}));
      assert.equal(g.towers.length,1);
      assert.equal(g.cash,500);
      assert(g.rocks.every(r=>r.mastery===undefined));
    }
    const out=g.towers[0];
    assert.deepEqual([out.type,out.level,out.mastery],[8,6,2]);
    assert.equal(Forge.cost(out),0);
    assert.deepEqual(reload(g),g);
  }
});
