const Forge=(()=>{
  'use strict';
  const slabs=[
    {name:'蛋白石脈板',alias:'加速',code:'脈',color:'#167b68',desc:'提高範圍內寶石的攻速',effect:'攻速',negative:false,aura:'haste',values:[.12,.22,.34],ranges:[3,4,5],damage:[14,23,35],delay:.85},
    {name:'傷害石板',alias:'增產',code:'傷',color:'#bc5a21',desc:'提高範圍內寶石的攻擊與毒傷',effect:'攻擊與毒傷',negative:false,aura:'power',values:[.14,.26,.40],ranges:[3,4,5],damage:[21,34,50],delay:1.15},
    {name:'緩速石板',alias:'限速',code:'緩',color:'#2f6db6',desc:'降低範圍內敵人的移速，抗性會減弱效果',effect:'移速',negative:true,aura:'slow',values:[.14,.24,.34],ranges:[2.5,3.25,4],damage:[15,25,39],delay:1},
    {name:'遠古石板',alias:'減阻',code:'古',color:'#8353a3',desc:'降低範圍內敵人的物理減傷率，同類石板取最高值，再計算寶石扣甲',effect:'物理減傷率',negative:true,aura:'shred',values:[.28,.48,.68],ranges:[2.5,3.25,4],damage:[19,32,51],delay:1.05},
    {name:'法術石板',alias:'耗損',code:'法',color:'#904760',desc:'脈衝對護盾造成額外傷害，擊破後恢復原傷害',effect:'對盾',negative:false,values:[1,1.5,2],ranges:[3.5,4.25,5],damage:[28,43,67],delay:1.05},
    {name:'浮空石板',alias:'空運',code:'浮',color:'#996d10',desc:'脈衝對飛行敵人造成額外傷害',effect:'對空',negative:false,values:[.8,1.2,1.6],ranges:[4,5,6],damage:[25,39,62],delay:1},
    {name:'遠望石板',alias:'擴區',code:'望',color:'#42669d',desc:'提高範圍內寶石的射程',effect:'射程',negative:false,aura:'reach',values:[.07,.12,.18],ranges:[3,4,5],damage:[16,25,40],delay:1},
    {name:'斷流石板',alias:'止回',code:'斷',color:'#57783d',desc:'脈衝暫停回血，各階持續 1.5、2、2.5 秒',effect:'回血',negative:true,values:[1,1,1],suppress:[1.5,2,2.5],ranges:[3,4,5],damage:[22,36,57],delay:1.2},
    {name:'雷翼石板',alias:'空快',code:'翼',color:'#9b681c',desc:'提高附近寶石攻速，脈衝對飛行敵人造成雙倍傷害',effect:'攻速',negative:false,aura:'haste',values:[.20,.31,.43],vsAir:[1,1,1],ranges:[4.5,5.5,6.5],damage:[36,58,87],delay:.85},
    {name:'燼星石板',alias:'增損',code:'燼',color:'#b24246',desc:'提高附近寶石攻擊與毒傷，脈衝對盾額外造成 150% 傷害',effect:'攻擊與毒傷',negative:false,aura:'power',values:[.23,.35,.48],vsShield:[1.5,1.5,1.5],ranges:[4,5,6],damage:[45,69,103],delay:1},
    {name:'冰鏡石板',alias:'廣限',code:'鏡',color:'#246e98',desc:'緩速並提高附近寶石射程，各階射程增加 10%、15%、20%',effect:'移速',negative:true,aura:'slow',values:[.19,.29,.39],reach:[.10,.15,.20],ranges:[3.5,4.5,5.5],damage:[28,46,74],delay:.95},
    {name:'裂泉石板',alias:'減回',code:'泉',color:'#7b4698',desc:'降低物理減傷率，脈衝暫停回血 2.5 秒',effect:'物理減傷率',negative:true,aura:'shred',values:[.36,.57,.78],suppress:[2.5,2.5,2.5],ranges:[3.5,4.5,5.5],damage:[41,64,98],delay:1}
  ];
  slabs[4].vsShield=slabs[4].values;
  slabs[5].vsAir=slabs[5].values;
  // A longer matching pattern offers a higher rank in the same hand. Repeated
  // colors require distinct gems, and no grade, gold or stored tower is needed.
  const patterns=[
    [5,7,3,7],[0,6,2,0],[1,4,7,1],[6,5,4,6],[2,7,1,6],[3,4,0,5],
    [4,7,5,0],[2,1,6,3]
  ].flatMap((sequence,slab)=>[1,2,3].map(rank=>({slab,rank,needs:sequence.slice(0,rank+1)})));
  const fusions=[[0,5],[1,4],[2,6],[3,7]].map((needs,i)=>({slab:i+8,needs}));
  function pulse(r,wave){
    const s=slabs[r.slab],k=r.rank-1;
    const age=Math.min(60,Math.max(0,wave-1));
    return {damage:Math.round(s.damage[k]*(1+.020*age*age)),delay:s.delay,radius:s.ranges[k]};
  }
  const research=[
    {name:'強化火力',alias:'產能',code:'攻',color:'#bc5a21',desc:'提高所有寶石的攻擊與毒傷',values:[.08,.16,.25],costs:[115,205,310]},
    {name:'提升攻速',alias:'效率',code:'速',color:'#167b68',desc:'提高所有寶石的攻速',values:[.07,.14,.22],costs:[100,185,290]},
    {name:'擴大射程',alias:'涵蓋',code:'距',color:'#2f6db6',desc:'延長所有寶石的射程',values:[.05,.10,.15],costs:[95,165,265]}
  ];
  const tierCosts=[55,95,155,245,360];
  // Per-step fees keyed by tower ID. Evolution and the six grades are
  // independent: every retained special tower can start its evolution.
  const evoPrices={
    8:[25,290],9:[45,250],10:[25,280],11:[100,150],12:[275],13:[30,290],
    14:[180],15:[225],16:[225],17:[205],18:[175],19:[190],20:[275]
  };
  const mutable=g=>g.phase==='build'||g.phase==='pick'||g.phase==='ready';
  const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
  const funds=n=>Number.isSafeInteger(n)&&n>=0;
  const hybrid=t=>!!t&&valid(t.type,20)&&t.type>=8&&valid(t.level,6)&&t.level>0;
  const engraved=r=>r&&valid(r.slab,slabs.length-1)&&valid(r.rank,3)&&r.rank>0;
  const fields=new WeakMap();

  function init(g){
    Gems.migrateQuality(g);
    // Existing slates and paid refinements remain useful after migration.
    if(funds(g.shards)&&!funds(g.legacyShards))g.legacyShards=g.shards;
    delete g.shards;delete g.shardWave;delete g.shardGain;
    g.research=research.map((tree,i)=>valid(g.research?.[i],tree.values.length)?g.research[i]:0);
    for(const t of g.towers){
      if((t.level!==5&&t.level!==6)||!valid(t.mastery,3)||!t.mastery)delete t.mastery;
      if(!hybrid(t)||(t.evolved!==true&&!(t.evolved===2&&evoPrices[t.type].length===2)))delete t.evolved;
    }
    for(const t of g.draft||[]){delete t.mastery;delete t.evolved}
    for(const r of g.rocks){
      if(!engraved(r)){delete r.slab;delete r.rank;continue}
      if(!funds(r.kills))r.kills=0;
      if(!Number.isFinite(r.cooldown)||r.cooldown<0)delete r.cooldown;
    }
    fields.delete(g);
    return true;
  }
  function study(g,i){
    if(!mutable(g)||!valid(i,research.length-1)||!valid(g.research[i],research[i].costs.length-1))return false;
    const price=research[i].costs[g.research[i]];
    if(!funds(g.cash)||g.cash<price)return false;
    g.cash-=price;
    g.research[i]++;
    return true;
  }
  function cost(t){
    return hybrid(t)?tierCosts[t.level-1]||0:0;
  }
  function improve(g,t){
    const price=cost(t);
    if(!mutable(g)||!price||!g.towers.includes(t)||!funds(g.cash)||g.cash<price)return false;
    g.cash-=price;
    t.level++;
    return true;
  }
  function evoCost(t){
    if(!hybrid(t))return 0;
    if(t.evolved===true)return evoPrices[t.type][1]||0;
    return t.evolved==null||t.evolved===false?evoPrices[t.type][0]:0;
  }
  function evolve(g,t){
    const price=evoCost(t);
    if(!mutable(g)||!price||!g.towers.includes(t)||!funds(g.cash)||g.cash<price)return false;
    g.cash-=price;
    t.evolved=t.evolved===true?2:true;
    return true;
  }
  function fusionOptions(g,r){
    if(!mutable(g)||!engraved(r)||!g.rocks.includes(r))return [];
    const out=[];
    fusions.forEach(({slab,needs},fusionIndex)=>{
      const i=needs.indexOf(r.slab);
      if(i<0)return;
      for(const other of g.rocks){
        if(other.slab!==needs[1-i]||!engraved(other))continue;
        out.push({slab,rank:Math.ceil((r.rank+other.rank)/2),parts:[r,other],fusionIndex});
      }
    });
    return out;
  }
  function fuse(g,r,offer){
    if(!Array.isArray(offer?.parts)||offer.parts.length!==2||offer.parts[0]!==r)return false;
    const valid=fusionOptions(g,r).find(o=>o.slab===offer.slab&&o.rank===offer.rank&&
      o.fusionIndex===offer.fusionIndex&&o.parts[1]===offer.parts[1]);
    if(!valid)return false;
    // Keep both blockers in place and leave the current draft untouched.
    const other=valid.parts[1],kills=(r.kills||0)+(other.kills||0);
    if(!funds(kills))return false;
    Object.assign(r,{slab:valid.slab,rank:valid.rank,kills});
    delete r.cooldown;
    delete other.slab;delete other.rank;delete other.kills;delete other.cooldown;
    fields.delete(g);
    return true;
  }

  // Slabs keep blocking their cells. Cache just the active fields rather
  // than scanning every rock for each enemy every combat tick.
  function active(g){
    let cache=fields.get(g);
    if(!cache||cache.rocks!==g.rocks||cache.count!==g.rocks.length){
      const allies=[],enemies=[];
      for(const r of g.rocks){
        if(!engraved(r))continue;
        const slab=slabs[r.slab],rank=r.rank-1;
        if(!slab.aura)continue;
        const zone={x:r.x,y:r.y,r2:slab.ranges[rank]**2};
        const target=slab.aura==='slow'||slab.aura==='shred'?enemies:allies;
        target.push({...zone,aura:slab.aura,value:slab.values[rank]});
        if(slab.reach)allies.push({...zone,aura:'reach',value:slab.reach[rank]});
      }
      cache={rocks:g.rocks,count:g.rocks.length,allies,enemies};
      fields.set(g,cache);
    }
    return cache;
  }
  const within=(s,p)=>(s.x-p.x)**2+(s.y-p.y)**2<=s.r2;
  function field(g,e){
    let slow=0,shred=0;
    for(const s of active(g).enemies){
      if(!within(s,e))continue;
      if(s.aura==='slow')slow=Math.max(slow,s.value);
      else shred=Math.max(shred,s.value);
    }
    return {slow,shred};
  }
  const bonus=(g,i)=>research[i].values[g.research[i]-1]||0;
  function stats(g,t,base){
    let haste=0,power=0,reach=0;
    for(const s of active(g).allies){
      if(!within(s,t))continue;
      if(s.aura==='haste')haste=Math.max(haste,s.value);
      else if(s.aura==='reach')reach=Math.max(reach,s.value);
      else power=Math.max(power,s.value);
    }
    const mastery=t.mastery||0;
    const damage=1+bonus(g,0)+power+.20*mastery;
    const speed=1+bonus(g,1)+haste+.05*mastery;
    return {...base,damage:Math.round(base.damage*damage),poison:Math.round(base.poison*damage),
      delay:base.delay/speed,range:base.range*(1+bonus(g,2)+reach)+.25*mastery};
  }
  return {slabs,patterns,fusions,fusionOptions,fuse,pulse,engraved,research,init,study,cost,improve,evoPrices,evoCost,evolve,stats,field};
})();
