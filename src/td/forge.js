const Forge=(()=>{
  'use strict';
  const slabs=[
    {name:'疾風',alias:'加速',code:'速',color:'#167b68',desc:'提高範圍內寶石的攻速',values:[.12,.22,.34],ranges:[3,4,5],costs:[2,3,5]},
    {name:'烈陽',alias:'增產',code:'攻',color:'#bc5a21',desc:'提高範圍內寶石的攻擊與毒傷',values:[.14,.26,.40],ranges:[3,4,5],costs:[2,3,5]},
    {name:'寒霜',alias:'限速',code:'緩',color:'#2f6db6',desc:'降低範圍內敵人的移速，抗性會減弱效果',values:[.14,.24,.34],ranges:[2.5,3.25,4],costs:[2,3,5]},
    {name:'破甲',alias:'減阻',code:'破',color:'#8353a3',desc:'降低範圍內敵人的護甲，與寶石破甲取較高值',values:[.28,.48,.68],ranges:[2.5,3.25,4],costs:[2,3,5]}
  ];
  const research=[
    {name:'強化火力',alias:'產能',code:'攻',color:'#bc5a21',desc:'提高所有寶石的攻擊與毒傷',values:[.08,.16,.25],costs:[115,205,310]},
    {name:'提升攻速',alias:'效率',code:'速',color:'#167b68',desc:'提高所有寶石的攻速',values:[.07,.14,.22],costs:[100,185,290]},
    {name:'擴大射程',alias:'涵蓋',code:'距',color:'#2f6db6',desc:'延長所有寶石的射程',values:[.05,.10,.15],costs:[95,165,265]}
  ];
  const tierCosts=[55,95,155,245],masteryCosts=[150,230,320];
  const mutable=g=>g.phase==='build'||g.phase==='pick'||g.phase==='ready';
  const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
  const funds=n=>Number.isSafeInteger(n)&&n>=0;
  const engraved=r=>r&&valid(r.slab,slabs.length-1)&&valid(r.rank,3)&&r.rank>0;
  const fields=new WeakMap();

  function init(g){
    const wave=funds(g.wave)?g.wave:0;
    const completed=Math.max(0,wave-Number(g.phase==='running'||g.phase==='lost'));
    // Older saves have no shard balance. Count only settled waves, using
    // historical records for perfect bonuses even on a mid-battle restore.
    if(g.shards===undefined){
      const perfect=new Set();
      for(const r of g.records||[]){
        if(!r||!valid(r.n,completed)||!r.n)continue;
        if(r.l===0)perfect.add(r.n);
        r.shards=yieldFor(r.n,r.l===0);
        if(r.n===wave)g.shardGain=r.shards;
      }
      g.shards=completed+2*Math.floor(completed/5)+perfect.size;
      g.shardWave=completed;
    }
    if(!funds(g.shards))g.shards=0;
    if(!valid(g.shardWave,completed))g.shardWave=completed;
    if(!valid(g.shardGain,4))g.shardGain=0;
    g.research=research.map((tree,i)=>valid(g.research?.[i],tree.values.length)?g.research[i]:0);
    for(const t of g.towers){
      if(t.level!==5||!valid(t.mastery,3)||!t.mastery)delete t.mastery;
    }
    for(const t of g.draft||[])delete t.mastery;
    for(const r of g.rocks)if(!engraved(r)){delete r.slab;delete r.rank}
    fields.delete(g);
    return true;
  }
  function yieldFor(n,perfect=true){
    if(!Number.isSafeInteger(n)||n<1)return 0;
    return 1+(perfect?1:0)+(n%5===0?2:0);
  }
  function payout(g){
    if((g.phase!=='build'&&g.phase!=='win')||g.wave<=g.shardWave)return 0;
    const amount=yieldFor(g.wave,g.roundLeaks===0);
    if(!amount||!funds(g.shards))return 0;
    g.shardWave=g.wave;
    g.shardGain=amount;
    g.shards+=amount;
    return amount;
  }
  function engrave(g,r,id){
    if(!mutable(g)||!r||!g.rocks.includes(r)||!valid(id,slabs.length-1))return false;
    if(r.slab!==undefined&&(!engraved(r)||r.slab!==id))return false;
    const rank=r.slab===undefined?0:r.rank;
    const price=slabs[id].costs[rank];
    if(!price||!funds(g.shards)||g.shards<price)return false;
    g.shards-=price;
    r.slab=id;r.rank=rank+1;
    fields.delete(g);
    return true;
  }
  function refund(r){
    return engraved(r)?Math.floor(slabs[r.slab].costs.slice(0,r.rank).reduce((a,b)=>a+b,0)/2):0;
  }
  function salvage(g,r){
    if(!mutable(g)||!engraved(r)||!g.rocks.includes(r)||!funds(g.shards))return false;
    g.shards+=refund(r);
    delete r.slab;delete r.rank;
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
    if(!t||!valid(t.level,5)||!t.level)return 0;
    if(t.level<5)return tierCosts[t.level-1];
    const mastery=t.mastery??0;
    return valid(mastery,masteryCosts.length-1)?masteryCosts[mastery]:0;
  }
  function improve(g,t){
    const price=cost(t);
    if(!mutable(g)||!price||!g.towers.includes(t)||!funds(g.cash)||g.cash<price)return false;
    g.cash-=price;
    if(t.level<5)t.level++;
    else t.mastery=(t.mastery||0)+1;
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
        (r.slab<2?allies:enemies).push({x:r.x,y:r.y,id:r.slab,r2:slab.ranges[rank]**2,value:slab.values[rank]});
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
      if(s.id===2)slow=Math.max(slow,s.value);
      else shred=Math.max(shred,s.value);
    }
    return {slow,shred};
  }
  const bonus=(g,i)=>research[i].values[g.research[i]-1]||0;
  function stats(g,t,base){
    let haste=0,power=0;
    for(const s of active(g).allies){
      if(!within(s,t))continue;
      if(s.id===0)haste=Math.max(haste,s.value);
      else power=Math.max(power,s.value);
    }
    const mastery=t.mastery||0;
    const damage=1+bonus(g,0)+power+.20*mastery;
    const speed=1+bonus(g,1)+haste+.05*mastery;
    return {...base,damage:Math.round(base.damage*damage),poison:Math.round(base.poison*damage),
      delay:base.delay/speed,range:base.range*(1+bonus(g,2))+.25*mastery};
  }
  return {slabs,research,init,yieldFor,payout,engrave,refund,salvage,study,cost,improve,stats,field};
})();
