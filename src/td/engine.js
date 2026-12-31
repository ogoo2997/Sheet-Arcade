const TD=(()=>{
  'use strict';
  const {W,H}=Route,WAVES=20,maps=Route.maps;
  const types=[
    {name:'紅寶石',desc:'命中後造成範圍傷害'},
    {name:'藍寶石',desc:'降低目標移動速度'},
    {name:'祖母綠',desc:'持續造成無視護甲的毒傷'},
    {name:'黃玉',desc:'閃電向附近目標連鎖'},
    {name:'紫水晶',desc:'長射程，對空傷害加倍'},
    {name:'鑽石',desc:'高速連射，集中火力'},
    {name:'海藍石',desc:'削弱護甲並提高目標受傷量'},
    {name:'蛋白石',desc:'攻擊並加快周圍其他寶石的攻速'},
    {name:'霜焰晶',desc:'範圍爆裂並減速'},
    {name:'翠星晶',desc:'長程毒霧，使範圍內目標中毒減速'},
    {name:'蜂巢晶',desc:'同時向三個目標發射毒刺'},
    {name:'雷鳴晶',desc:'閃電連鎖，削弱護甲，對空增傷'},
    {name:'星環晶',desc:'高速防空與強效攻速光環'},
    {name:'隕火晶',desc:'穿甲重擊與範圍爆破'},
    {name:'潮汐晶',desc:'破甲、群體減速與攻速光環'},
    {name:'日蝕晶',desc:'腐蝕爆裂、持續毒傷與攻速光環'}
  ];
  // Attack, radius and period. Secondary effects resolve on impact.
  const raw=[
    [12,3.05,.66,{splash:1.18}],
    [10,3.4,.48,{slow:.38}],
    [9,3.45,.54,{poison:8}],
    [9,3.25,.55,{chain:3}],
    [14,4.25,.64,{antiair:2}],
    [7,3.1,.24,{}],
    [14,3.45,.68,{shred:.5}],
    [11,3.25,.49,{aura:.22}],
    [23,3.45,.56,{splash:1.45,slow:.38}],
    [19,4.2,.65,{splash:1.15,poison:14,slow:.26}],
    [14,3.5,.39,{multi:3,poison:9}],
    [18,3.7,.48,{chain:4,shred:.6,antiair:1.7}],
    [13,4.5,.25,{antiair:2,aura:.38}],
    [29,3.4,.61,{splash:1.32,pierce:true}],
    [19,3.75,.57,{splash:1.1,slow:.4,shred:.7,aura:.24}],
    [22,3.65,.66,{splash:1.36,poison:14,aura:.26}]
  ];
  // On a 37×31 grid, base ranges span 5–8 cells. Area effects scale with the greater spacing of moving targets.
  const levels=raw.map(([power,radius,period,fx])=>[1,1.75,3.05,5.35,9.4].map((factor,k)=>{
    const r=v=>Math.round(v*100)/100;
    return Object.freeze({
      damage:Math.round(power*factor),range:r(radius*1.7+.32*k),delay:period,
      splash:fx.splash?r(fx.splash*2.1+.165*k):0,slow:fx.slow?r(fx.slow+.035*k):0,
      duration:fx.slow?r(1.45+.15*k):0,poison:Math.round((fx.poison||0)*factor),poisonTime:2.4,
      chain:fx.chain?fx.chain+Math.floor(k/2):0,multi:fx.multi||1,shred:fx.shred?r(fx.shred+.065*k):0,
      aura:fx.aura?r(fx.aura+.04*k):0,auraRange:fx.aura?r(5.5+.34*k):0,
      antiair:fx.antiair||1,pierce:!!fx.pierce
    })
  }));
  const stats=(type,level=1)=>levels[type][level-1];
  // Cells per second, with regular traffic crossing the three open routes in 31–40 s.
  const units=[
    {name:'普件',speed:3.75,hp:1,armor:0,bounty:2,leak:1},
    {name:'急件',speed:5.95,hp:.68,armor:0,bounty:2,leak:1},
    {name:'重貨',speed:3.25,hp:1.6,armor:.35,bounty:3,leak:2},
    {name:'小件',speed:4.35,hp:.48,armor:0,bounty:1,leak:1},
    {name:'專車',speed:3.05,hp:9,armor:.18,bounty:12,leak:6}
  ];
  // Per-wave health, interval in seconds, and spawn order.
  const waveData=[
    [13,1.10,'00000000'],
    [28,1.00,'0001000010'],
    [42,.94,'00333330003333300'],
    [55,.95,'000011000100'],
    [68,.88,'00020040000110'],
    [88,.85,'00222003333300011'],
    [110,.77,'1011110033333330111'],
    [126,.82,'0020110000020010'],
    [151,.76,'2200200022002200120'],
    [183,.76,'0200112033333402001102'],
    [220,.75,'3333333311133333330223333333'],
    [256,.73,'1110101102101110111110'],
    [287,.78,'000133333010101001122'],
    [354,.73,'2022002002333333302200200'],
    [397,.72,'03333300210422001133002211'],
    [452,.7,'111013333333311112202111100'],
    [510,.69,'220200220022333332022002210'],
    [548,.76,'201122010013333330111102'],
    [646,.68,'333333332113333333311113333333322110'],
    [715,.68,'2033333301112204002233333333111120']
  ];
  const air=n=>n>0&&[4,8,13,18].includes((n-1)%20+1);
  function manifest(n){
    if(n<=WAVES)return waveData[n-1];
    const [base,delay,order]=waveData[15+(n-1)%5];
    const cycles=Math.ceil((n-WAVES)/5);
    return [base*1.54**Math.min(cycles,150),Math.max(.49,delay*.97**cycles),order+'103'.repeat(Math.min(cycles,3))]
  }
  function preview(g,n=g.wave+1){
    if(!Number.isInteger(n)||n<1)return [];
    const counts=Array(units.length).fill(0);
    for(const c of manifest(n)[2])counts[+c]++;
    return counts.map((count,type)=>({type,count})).filter(r=>r.count)
  }
  function create(map=0,difficulty=1,seed=Math.floor(Math.random()*4294967296)){
    if(!Number.isInteger(map)||!maps[map])map=0;
    if(![0,1,2].includes(difficulty))difficulty=1;
    const maxLives=[26,18,11][difficulty];
    const g={map,difficulty,phase:'build',wave:0,lives:maxLives,maxLives,cash:0,kills:0,leaks:0,
      towers:[],rocks:[],draft:[],enemies:[],spawned:0,total:0,roundKills:0,roundLeaks:0,
      bonus:0,endless:false,clock:0,next:0,uid:0,path:maps[map].path.map(a=>a.slice())};
    Gems.init(g,seed);return g
  }
  const distance=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
  function start(g){
    if(g.phase!=='ready'||!g.path||g.path.length<2||g.draft.length)return false;
    g.wave++;g.endless=g.wave>WAVES;g.phase='running';
    g.spawned=g.clock=g.next=g.roundKills=g.roundLeaks=g.bonus=0;
    g.total=manifest(g.wave)[2].length;
    for(const t of g.towers){
      t.cooldown=0;t.haste=0;
      for(const ally of g.towers){
        const a=stats(ally.type,ally.level);
        if(ally!==t&&a.aura>t.haste&&distance(ally,t)<=a.auraRange**2)t.haste=a.aura
      }
    }
    return true
  }
  function spawn(g,path,base,type){
    // Flying groups ignore the maze and spend less time in range.
    const ramp=(Math.min(WAVES,g.wave)-1)/(WAVES-1)*[.4,1.8,2.55][g.difficulty];
    const scale=[.74,1,1.25][g.difficulty]*(1+ramp*(air(g.wave) ? .53 : 1));
    const spec=units[type],hp=Math.ceil(base*spec.hp*scale);
    g.enemies.push({id:++g.uid,type,x:path[0][0],y:path[0][1],hp,maxHp:hp,dist:0,slow:0,reduction:0,
      poison:0,venom:0,source:-1,breakTime:0,shred:0,air:air(g.wave)})
  }
  function choose(t,enemies,stat,skip){
    let c=null;
    for(const e of enemies){
      if(e.hp<=0||distance(t,e)>stat.range**2||(skip&&skip.includes(e)))continue;
      if(!c||(t.target===1?e.hp>c.hp||(e.hp===c.hp&&e.dist>c.dist):t.target===2?e.dist<c.dist:e.dist>c.dist))c=e
    }
    return c
  }
  function reward(g,t,e,emit){
    e.hp=0;g.kills++;g.roundKills++;t.kills++;
    const value=units[e.type].bounty;g.cash+=value;emit({kind:'kill',x:e.x,y:e.y,value})
  }
  function hit(g,t,i,e,s,power,emit){
    const boss=e.type===4;
    if(s.shred&&s.shred>=e.shred){e.shred=s.shred;e.breakTime=2.5}
    const armor=s.pierce?0:units[e.type].armor*(1-e.shred);
    const damage=Math.max(1,Math.round(s.damage*power*(1-armor)*(1+e.shred*.24)*(e.air?s.antiair:1)));
    e.hp-=damage;
    if(e.hp<=0){reward(g,t,e,emit);return}
    if(s.slow){
      const slow=s.slow*(boss ? .5 : 1);
      if(slow>=e.reduction){e.slow=s.duration;e.reduction=slow}
    }
    if(s.poison&&s.poison>=e.venom){e.poison=s.poisonTime;e.venom=s.poison;e.source=i}
  }
  function volley(g,t,i,c,s,emit){
    const shot=(a,b)=>emit({kind:'shot',type:t.type,x:a.x,y:a.y,tx:b.x,ty:b.y});
    shot(t,c);
    if(s.splash){
      for(const e of g.enemies)if(e.hp>0&&distance(c,e)<=s.splash**2)hit(g,t,i,e,s,1,emit);
      return
    }
    hit(g,t,i,c,s,1,emit);
    if(!s.chain&&s.multi===1)return;
    const seen=[c];
    while(seen.length<(s.chain||s.multi)){
      let next=null;
      if(s.chain){
        let nearest=4.5**2;
        for(const e of g.enemies){
          if(e.hp<=0||seen.includes(e))continue;
          const d=distance(c,e);if(d<=nearest){nearest=d;next=e}
        }
      }else next=choose(t,g.enemies,s,seen);
      if(!next)break;
      shot(s.chain?c:t,next);
      hit(g,t,i,next,s,s.chain ? .78**seen.length : .8,emit);
      seen.push(next);c=next
    }
  }
  const ignore=()=>{};
  function step(g,dt,emit=ignore){
    if(g.phase!=='running'||!(dt>0))return;
    const path=air(g.wave)?maps[g.map].path:g.path;
    g.clock+=dt;
    if(g.spawned<g.total&&g.next<=g.clock){
      const [hp,delay,order]=manifest(g.wave),type=+order[g.spawned];
      spawn(g,path,hp,type);g.spawned++;
      g.next+=delay*(type===3 ? .36 : type===4 ? 1.6 : 1)
    }
    for(const e of g.enemies){
      const spec=units[e.type];
      if(e.poison>0){
        e.hp-=Math.min(dt,e.poison)*e.venom;
        e.poison=Math.max(0,e.poison-dt);
        if(e.hp<.00001){reward(g,g.towers[e.source],e,emit);continue}
        if(!e.poison)e.venom=0
      }
      if(e.breakTime>0){e.breakTime=Math.max(0,e.breakTime-dt);if(!e.breakTime)e.shred=0}
      e.dist+=spec.speed*(dt-Math.min(e.slow,dt)*e.reduction);
      e.slow=Math.max(0,e.slow-dt);if(!e.slow)e.reduction=0;
      const i=Math.floor(e.dist);
      if(i>=path.length-1){
        e.hp=0;g.leaks++;g.roundLeaks++;g.lives=Math.max(0,g.lives-spec.leak);
        const [x,y]=path[path.length-1];emit({kind:'leak',x,y,value:spec.leak});
        if(!g.lives){g.phase='lost';g.enemies=[];return}
      }else{
        const [x,y]=path[i],[xx,yy]=path[i+1];
        e.x=x+(xx-x)*(e.dist-i);e.y=y+(yy-y)*(e.dist-i)
      }
    }
    for(let i=0;i<g.towers.length;i++){
      const t=g.towers[i];t.cooldown-=dt;
      if(t.cooldown>1e-8)continue;
      const s=stats(t.type,t.level),enemy=choose(t,g.enemies,s);
      if(!enemy){t.cooldown=0;continue}
      t.cooldown+=s.delay/(1+t.haste);volley(g,t,i,enemy,s,emit)
    }
    let n=0;
    for(const e of g.enemies)if(e.hp>0)g.enemies[n++]=e;
    g.enemies.length=n;
    if(!n&&g.spawned===g.total){
      const bounties=preview(g,g.wave).reduce((total,c)=>total+c.count*units[c.type].bounty,0);
      g.bonus=Math.max(10,50+Math.min(g.wave-1,20)*3-bounties)+(g.roundLeaks?0:2);
      g.cash+=g.bonus;g.phase=g.wave===WAVES?'win':'build'
    }
  }
  return {W,H,WAVES,maps,types,stats,units,create,start,step,preview,air,...Gems}
})();
