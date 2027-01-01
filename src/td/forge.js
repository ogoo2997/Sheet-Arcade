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
  // IDs 0–11 are already serialized in earlier saves. They keep their own
  // pulse rules, but are no longer offered for a fresh five-gem hand.
  const legacyFusions=[[0,5],[1,4],[2,6],[3,7]].map((needs,i)=>({slab:i+8,needs}));
  function add(name,alias,code,color,damage,radius,delay,effect,desc,skill={}){
    slabs.push({modern:true,fused:slabs.length>=20,name,alias,code,color,effect,desc,
      damage:[damage],ranges:[radius],delay,groundOnly:!skill.air,...skill})
  }
  add('浮空石板','空運','浮','#946117',40,4,.65,'對空對地','可攻擊飛行與地面敵人。',{air:true});
  add('緩速石板','限速','緩','#306da4',100,2.5,1,'永久減速 15%','命中後減速 15% 至離場，受抗緩影響，同類效果不累加。',{permanentSlow:.15});
  add('毒藤石板','耗損','毒','#548132',20,3,.85,'減速 25%','減速 25% 並中毒 6 秒，每 2 秒扣 20 生命。重複命中延長時間。',{poison:20});
  add('範圍石板','整批','範','#ac682e',15,4,.45,'範圍攻擊','擊中目標與周圍 2 格的地面敵人。',{splash:2});
  add('滯留石板','停留','留','#8655ac',160,3,3.5,'震暈 1.5 秒','傷害為 160 加上每次擊退 20。使目標震暈 1.5 秒。',{stun:1.5});
  add('蛋白石脈板','加速','脈','#167b68',80,2.5,.8,'攻速 +10%','3.13 格內寶石攻速提高 10%，可與蛋白石寶石光環共存。',{aura:'haste',values:[.1],auraRange:3.13});
  add('法術石板','分流','法','#904760',30,4,.85,'30% 施法','命中有 30% 機率發動爆破、冰霜或連鎖，額外傷害 120。',{maxDamage:40,spellChance:.30,spellPower:120});
  add('傷害石板','增產','傷','#bc5a21',0,3.5,1,'傷害 +10%','傷害為波次 × 20 加擊退數 × 10。3.13 格內寶石攻擊與毒傷提高 10%。',{aura:'power',values:[.1],auraRange:3.13});
  add('遠古石板','攔截','古','#8152ad',0,3.5,5,'震暈與扣甲','可對空。傷害為波次 × 50，加上擊退數乘以每擊隨機的 5 到 120。震暈 2.5 秒並扣甲 12 點。',{air:true,stun:2.5,armorCut:12});
  add('幽靈石板','連件','幽','#227777',200,3,.75,'連擊 +35','連續攻擊同一目標，每次追加 35 傷害，轉換目標後重算。3.13 格內寶石攻速提高 10%。',{volleyBonus:35,aura:'haste',values:[.1],auraRange:3.13});
  add('遺跡石板','調度','遺','#8c4068',100,5,.75,'45% 施法','可對空。命中有 45% 機率發動爆破、冰霜或連鎖，額外傷害 250。',{air:true,spellChance:.45,spellPower:250});
  add('毒蛇石板','累進','蛇','#508035',30,4,.55,'成長光環','噴濺 2 格。3.13 格內每秒造成 50 傷害，寶石增傷從 10% 起，每擊退 10 名提高 5 個百分點，上限 60%。',
    {splash:2,aura:'power',values:[.1],auraRange:3.13,zoneDps:50,zoneRange:3.13});
  // A grade-III core and one grade-II complement must be two distinct
  // physical draws. Use the same gem alphabet as the special tower recipes.
  const gemIndex=c=>'RSETADQO'.indexOf(c);
  const cores=['AEOR','SEQD','ETOQ','RTAR','TSA','OTR','QDA','DSD'];
  const patterns=cores.flatMap(([core,...others],i)=>others.map(c=>({
    slab:12+i,rank:1,needs:[gemIndex(core),gemIndex(c)],grades:[3,2]
  })));
  const fusions=[[12,16],[13,17],[14,18],[15,19]].map((needs,i)=>({slab:i+20,needs}));
  const allFusions=fusions.concat(legacyFusions);
  const viperBonus=r=>(10+5*Math.min(10,Math.floor((r.kills||0)/10)))/100;
  function pulse(r,wave){
    const s=slabs[r.slab],k=r.rank-1;
    if(!s.modern){
      const age=Math.min(60,Math.max(0,wave-1));
      return {damage:Math.round(s.damage[k]*(1+.020*age*age)),delay:s.delay,radius:s.ranges[k]};
    }
    const kills=r.kills||0,n=Math.max(1,wave||1);
    let damage=s.damage[0];
    if(r.slab===16)damage+=kills*20;
    if(r.slab===19)damage=n*20+kills*10;
    if(r.slab===20)damage=n*50+kills*5;
    const maxDamage=r.slab===20?n*50+kills*120:s.maxDamage||damage;
    return {modern:true,damage,maxDamage,delay:s.delay,radius:s.ranges[0],
      air:!!s.air,splash:s.splash||0,stun:s.stun||0,armorCut:s.armorCut||0,
      permanentSlow:s.permanentSlow||0,poison:s.poison||0,volleyBonus:s.volleyBonus||0,
      spellChance:s.spellChance||0,spellPower:s.spellPower||0,zoneDps:s.zoneDps||0,
      zoneRange:s.zoneRange||0,auraRange:s.auraRange||0}
  }
  function description(r,wave){
    const s=slabs[r.slab];
    if(!s.modern)return s.desc;
    if(r.slab===23)return s.desc+' 目前增傷 '+Math.round(viperBonus(r)*100)+'%。';
    if(s.spellChance)return s.desc+' 三種效果等機率，分別波及周圍 2 格、減速 40% 持續 2 秒、最多命中 3 名。';
    return s.desc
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
  const engraved=r=>r&&valid(r.slab,slabs.length-1)&&valid(r.rank,slabs[r.slab].modern?1:3)&&r.rank>0;
  const fields=new WeakMap();

  function init(g){
    Gems.migrateQuality(g);
    if(/^s[.]\d+$/.test(g.watch))delete g.watch;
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
    allFusions.forEach(({slab,needs},fusionIndex)=>{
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
        const zone={x:r.x,y:r.y,r2:(slab.auraRange||slab.ranges[rank])**2};
        const target=slab.aura==='slow'||slab.aura==='shred'?enemies:allies;
        target.push({...zone,aura:slab.aura,value:slab.values[rank],viper:r.slab===23?r:null});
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
      else power=Math.max(power,s.viper?viperBonus(s.viper):s.value);
    }
    const mastery=t.mastery||0;
    const damage=1+bonus(g,0)+power+.20*mastery;
    const speed=1+bonus(g,1)+haste+.05*mastery;
    return {...base,damage:Math.round(base.damage*damage),poison:Math.round(base.poison*damage),
      delay:base.delay/speed,range:base.range*(1+bonus(g,2)+reach)+.25*mastery};
  }
  return {slabs,patterns,fusions,legacyFusions,fusionOptions,fuse,pulse,description,engraved,research,init,study,cost,improve,evoPrices,evoCost,evolve,stats,field};
})();
