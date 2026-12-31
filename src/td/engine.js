const TD=(()=>{
  'use strict';
  const {W,H}=Route,WAVES=20,maps=Route.maps;
  const types=[
    {name:'紅寶石',desc:'爆裂噴濺，中心傷害較高',skill:'爆裂波及周圍敵人，主目標額外受傷 15%。'},
    {name:'藍寶石',desc:'降低目標移動速度',skill:'減速 38% 至 56%，持續 1.45 至 2.2 秒。抗緩可削弱效果。'},
    {name:'翡翠',desc:'持續造成無視護甲的毒傷',skill:'中毒 2.4 秒，無視護甲並中止回血。同類毒傷取最高值。'},
    {name:'黃玉',desc:'閃電向附近目標連鎖',skill:'最多命中 3 至 5 名敵人，向 4.5 格內接力，每跳保留 78% 傷害。'},
    {name:'紫晶',desc:'長射程，對空傷害加倍',skill:'直接攻擊飛行敵人時造成 2 倍傷害。'},
    {name:'鑽石',desc:'高速連射，蓄力暴擊',skill:'每第 5 次攻擊暴擊，造成 1.8 倍傷害。每波重計。'},
    {name:'海藍寶石',desc:'削弱護甲並提高目標受傷量',skill:'削減 50% 至 83% 護甲，持續 2.5 秒。直接攻擊與石板脈衝另依破甲比例 × 24% 增傷。'},
    {name:'蛋白石',desc:'攻擊並加快周圍其他寶石的攻速',skill:'附近其他寶石攻速提高 22% 至 42%，同類光環取最高值。'},
    {name:'銀',desc:'範圍爆裂並減速',skill:'Ⅲ 至 Ⅵ 階的爆炸使範圍內敵人減速 45% 至 56%，持續 1.75 至 2.2 秒。',
     evolution:{name:'凜冬銀',desc:'爆炸半徑 +0.6 格，每第 4 次攻擊凍結範圍內敵人 0.45 秒。'}},
    {name:'玉',desc:'長程毒霧，使範圍內目標中毒減速',skill:'Ⅲ 至 Ⅵ 階減速 33% 至 44%，持續 1.75 至 2.2 秒。另施加 2.4 秒無視護甲並阻斷回血的毒傷。',
     evolution:{name:'青霞玉',desc:'中毒延長至 3.2 秒。攻擊已中毒者時，直接傷害 +35%。'}},
    {name:'孔雀石',desc:'同時向三個目標發射毒刺',skill:'每次最多命中 3 名敵人，副目標直接傷害為 80%，全體中毒 2.4 秒。',
     evolution:{name:'千羽孔雀石',desc:'增加至 5 個目標，副目標也受到全額直接傷害。'}},
    {name:'紅水晶',desc:'閃電連鎖，削弱護甲，對空增傷',skill:'Ⅲ 至 Ⅵ 階最多命中 5 至 6 名敵人，每跳 4.5 格內保留 78% 傷害。對空 1.7 倍，削減 73% 至 93% 護甲 2.5 秒。',
     evolution:{name:'緋雷水晶',desc:'額外連鎖 2 次，每跳保留 90% 傷害。'}},
    {name:'黑色貓眼石',desc:'高速防空與強效攻速光環',skill:'對空 2 倍。Ⅲ 至 Ⅵ 階使附近其他寶石攻速提高 46% 至 58%。',
     evolution:{name:'夜巡貓眼石',desc:'對空提高至 2.7 倍，光環半徑再延伸 1.5 格。'}},
    {name:'星彩紅寶石',desc:'穿甲重擊與範圍爆破',skill:'主目標與爆炸範圍內所有敵人受到無視護甲的傷害。',
     evolution:{name:'落日星核',desc:'爆炸半徑 +0.5 格，對生命不高於 40% 的敵人增傷 55%。'}},
    {name:'黃彩藍寶石',desc:'破甲、群體減速與攻速光環',skill:'Ⅲ 至 Ⅵ 階範圍減速 47% 至 58%，持續 1.75 至 2.2 秒。削減 83% 至 100% 護甲 2.5 秒，附近其他寶石攻速提高 32% 至 44%。',
     evolution:{name:'極光藍寶石',desc:'命中後附加 10% 易傷標記，持續 2 秒，強化後續直接攻擊和石板脈衝。'}},
    {name:'雞血石',desc:'腐蝕爆裂、持續毒傷與攻速光環',skill:'範圍中毒 2.4 秒。Ⅲ 至 Ⅵ 階使附近其他寶石攻速提高 34% 至 46%。',
     evolution:{name:'赤焰血石',desc:'額外灼燒 2 秒，每秒造成攻擊力 35% 的穿甲傷害，可與中毒並存。'}},
    {name:'墨晶',desc:'震盪波定期暈眩敵群',skill:'每第 4 次攻擊使範圍內敵人暈眩 0.7 秒。抗緩縮短暈眩，觸發後 1.5 秒免疫。',
     evolution:{name:'玄冰墨晶',desc:'改為每第 3 次暈眩 0.9 秒，對移速已降低的目標增傷 25%。'}},
    {name:'琥珀',desc:'留下易傷標記',skill:'命中後 2.5 秒內，後續直接攻擊與石板脈衝增傷 16%。標記取最高值。',
     evolution:{name:'金珀之心',desc:'每次標記最多 2 名敵人並造成全額傷害，易傷提升至 22%。'}},
    {name:'緋鑽',desc:'精準連擊，每三擊暴擊',skill:'每第 3 次攻擊造成 2.4 倍傷害。每波重計。',
     evolution:{name:'流星緋鑽',desc:'暴擊提高至 3.2 倍，所有攻擊無視護甲。'}},
    {name:'月長石',desc:'破盾光波，對護盾增傷',skill:'範圍攻擊對護盾造成 2.5 倍傷害，溢出部分按原傷害結算。',
     evolution:{name:'月輪長石',desc:'對護盾提高至 3.5 倍傷害，爆炸半徑再增加 0.6 格。'}},
    {name:'碧璽',desc:'穿甲連射，擊殺後轉移目標',skill:'每次射出 2 發穿甲彈，前一發擊殺後會重新鎖定射程內的敵人。',
     evolution:{name:'流光碧璽',desc:'每次連射增加至 3 發，第三發也能轉移目標。'}}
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
    [22,3.65,.66,{splash:1.36,poison:14,aura:.26}],
    [21,3.4,.59,{splash:1.32}],
    [22,4,.38,{}],
    [17,3.45,.29,{}],
    [24,4,.52,{splash:1.1}],
    [15,3.7,.45,{pierce:true}]
  ];
  // On a 37×31 grid, base ranges span 5–8 cells. Area effects scale with the greater spacing of moving targets.
  const r=v=>Math.round(v*100)/100;
  const levels=raw.map(([power,radius,period,fx])=>[1,1.75,3.05,5.35,9.4,16.5].map((factor,k)=>{
    return Object.freeze({
      damage:Math.round(power*factor),range:r(radius*1.7+.32*k),delay:period,
      splash:fx.splash?r(fx.splash*2.1+.165*k):0,slow:fx.slow?r(fx.slow+.035*k):0,
      duration:fx.slow?r(1.45+.15*k):0,poison:Math.round((fx.poison||0)*factor),poisonTime:2.4,
      chain:fx.chain?fx.chain+Math.floor(k/2):0,multi:fx.multi||1,shred:fx.shred?Math.min(1,r(fx.shred+.065*k)):0,
      aura:fx.aura?r(fx.aura+.04*k):0,auraRange:fx.aura?r(5.5+.34*k):0,
      antiair:fx.antiair||1,pierce:!!fx.pierce
    })
  }));
  // An upgrade can change targeting or add an effect without a grade increase.
  // Keep the base and evolved stat blocks immutable across battles and previews.
  function specialize(type,s,evolved){
    switch(type){
      case 0: return {...s,centerBonus:.15};
      case 5: return {...s,critEvery:5,crit:1.8};
      case 8: return evolved?{...s,splash:r(s.splash+.6),stunEvery:4,stun:.45}:s;
      case 9: return evolved?{...s,poisonTime:3.2,venomBonus:.35}:s;
      case 10: return evolved?{...s,multi:5,secondary:1}:s;
      case 11: return evolved?{...s,chain:s.chain+2,chainPower:.9}:s;
      case 12: return evolved?{...s,antiair:2.7,auraRange:r(s.auraRange+1.5)}:s;
      case 13: return evolved?{...s,splash:r(s.splash+.5),execute:.55}:s;
      case 14: return evolved?{...s,mark:.10,markDuration:2}:s;
      case 15: return evolved?{...s,burn:.35}:s;
      case 16: return evolved?{...s,stunEvery:3,stun:.9,chillBonus:.25}:{...s,stunEvery:4,stun:.7};
      case 17: return {...s,mark:evolved?.22:.16,markDuration:2.5,multi:evolved?2:1,secondary:1};
      case 18: return {...s,critEvery:3,crit:evolved?3.2:2.4,pierce:evolved};
      case 19: return {...s,vsShield:evolved?2.5:1.5,splash:r(s.splash+(evolved?.6:0))};
      case 20: return {...s,burst:evolved?3:2};
      default: return s;
    }
  }
  const forms=[false,true].map(evolved=>levels.map((grades,i)=>grades.map(s=>Object.freeze(specialize(i,s,evolved)))));
  const stats=(type,level=1,evolved=false)=>forms[Number(evolved===true)][type][level-1];
  const forge=typeof Forge!=='undefined'?Forge:null;
  function effective(g,t){
    const base=stats(t.type,t.level,t.evolved);
    return forge?forge.stats(g,t,base):base
  }
  // Cells per second, with regular traffic crossing the three open routes in 31–40 s.
  const units=[
    {name:'普件',title:'步兵',speed:3.75,hp:1,armor:0,bounty:2,leak:1,trait:'標準步速'},
    {name:'急件',title:'疾行兵',speed:5.95,hp:.68,armor:0,bounty:2,leak:1,trait:'高速移動'},
    {name:'重貨',title:'裝甲兵',speed:3.25,hp:1.6,armor:.35,bounty:3,leak:2,trait:'厚甲減傷'},
    {name:'小件',title:'蜂群',speed:4.35,hp:.48,armor:0,bounty:1,leak:1,trait:'密集出現'},
    {name:'專車',title:'首領',speed:3.05,hp:9,armor:.18,bounty:12,leak:6,resist:.5,trait:'抵抗緩速'},
    {name:'保價件',title:'護盾兵',speed:3.6,hp:1,armor:.08,bounty:3,leak:2,shield:.55,trait:'護盾吸收傷害'},
    {name:'回收件',title:'再生兵',speed:3.45,hp:1.18,armor:.1,bounty:3,leak:2,regen:.032,trait:'中毒時停止回血'},
    {name:'限時件',title:'突襲兵',speed:6.55,hp:.8,armor:0,bounty:3,leak:1,resist:.72,trait:'高速抗緩'}
  ];
  // Multipliers for health, shield (fraction of HP), regeneration (fraction of HP/s)
  // and slow resistance. A different encounter closes each five-wave act.
  const bosses=[
    {name:'鐵甲衛士',trait:'重甲抗緩',armor:.2},
    {name:'結晶守衛',trait:'結晶護盾',hp:8.2,armor:.16,shield:.28},
    {name:'荊棘巨獸',trait:'再生，遇毒暫停',armor:.24,regen:.009},
    {name:'黑曜領主',trait:'盾甲雙防',armor:.3,shield:.3,resist:.57},
    {name:'疾風騎士',trait:'高速強抗緩',hp:10.2,speed:4.35,armor:.22,resist:.84,shield:.12},
    {name:'永生古樹',trait:'強再生，遇毒暫停',hp:10.8,armor:.27,regen:.012,shield:.13,resist:.56},
    {name:'稜鏡魔像',trait:'厚盾重甲',hp:9.8,armor:.41,shield:.53,resist:.63},
    {name:'深淵之王',trait:'盾甲再生抗緩',hp:12,speed:3.55,armor:.37,shield:.35,regen:.009,resist:.72}
  ];
  // Base health, interval in seconds, and spawn order. Keep the original orders
  // for in-progress saves which predate saved rosters.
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
  function legacyManifest(n){
    if(n<=WAVES)return waveData[n-1];
    const [base,delay,order]=waveData[15+(n-1)%5];
    const cycles=Math.ceil((n-WAVES)/5);
    return [base*1.54**Math.min(cycles,150),Math.max(.49,delay*.97**cycles),order+'103'.repeat(Math.min(cycles,3))]
  }
  // Introduce shield, regeneration and resistance separately before mixing roles.
  const formations={
    6:'00252003333300011',
    7:'1011110033333330511',
    8:'0020110000050010',
    9:'2200600022006200120',
    10:'0200112033333405001106',
    11:'3333333311133333330523333333',
    12:'1110701102101110711110',
    13:'000133333010105001162',
    14:'2025002006333333302500200',
    15:'03333300210425001133006271',
    16:'111073333333311112502171100',
    17:'220500260052333332022006210',
    18:'201172010013333330115102',
    19:'333333332713333333311113333333352610',
    20:'2033333301715204002633333333111720'
  };
  const veteran=[
    [758,.68,'550021120055003333332001120055011'],
    [804,.65,'713333337110071155333333717100511'],
    [852,.66,'2066200333333206250020620111625060'],
    [904,.68,'1115300333333700150133333371100501'],
    [958,.64,'7117115500333333047111500251117710'],
    [1015,.64,'2225553333336022205553333330222050'],
    [1076,.62,'63333336117173333336117173333336100'],
    [1140,.67,'0500117700133333300112500711001551'],
    [1208,.63,'5152715163333330162716020055127271'],
    [1280,.63,'6602250033333366040066200155033333360'],
    [1356,.62,'3333333335506333333333550620333333337120'],
    [1436,.6,'17711750077115533333333111771155007711'],
    [1521,.65,'0116022333333550111602233333355011160'],
    [1611,.6,'66255026171160255333333261771160255206'],
    [1706,.61,'25205522233333355204552062221173333330550'],
    [1807,.59,'77733333333371176250077733333333371176250'],
    [1914,.59,'26262003333335656560033333326262001117766'],
    [2027,.63,'711533333355011671153333335501167115333333'],
    [2147,.58,'555333333277716002223333336617177100555622'],
    [2274,.58,'5271333333226605517740662233333355771166520']
  ];
  function manifest(n,difficulty){
    if(n<=WAVES){
      const [hp,delay,order]=waveData[n-1];
      return [hp,delay,formations[n]||order]
    }
    if(n<=40)return veteran[n-21];
    // Reuse formations, including their air and boss timing, without resetting
    // the health curve at the start of a new cycle.
    const [,delay,order]=veteran[(n-41)%veteran.length];
    const extra=Math.min(n-40,700);
    const growth=difficulty===0?1.054:1.074;
    return [veteran[veteran.length-1][0]*growth**extra,Math.max(.4,delay*.996**(extra+19)),order]
  }
  function roster(g,n){
    const current=g.phase==='running'&&g.wave===n;
    const legacy=current&&!(typeof g.order==='string'&&/^[0-7]+$/.test(g.order));
    const [base,interval,pattern]=legacy?legacyManifest(n):manifest(n,g.difficulty);
    // Old saves only stored the count. Preserve their remaining slots even if a
    // previous release used a different wave length or a different endless loop.
    const slots=Number.isInteger(g.total)&&g.total>0&&g.total<=256?g.total:pattern.length;
    const order=legacy?pattern.slice(0,slots).padEnd(slots,'0'):current?g.order:pattern;
    const flying=air(n),d=g.difficulty;
    const ramp=(Math.min(WAVES,n)-1)/(WAVES-1)*[.4,1.8,2.55][d];
    // High load carries a larger campaign multiplier into the veteran chapter.
    // Raise standard more steeply to keep upgraded towers challenged after wave 20.
    const veteranSteps=legacy?0:Math.max(0,Math.min(n-20,20));
    const scale=[.74,1,1.25][d]*(1+ramp*(flying ? .53 : 1))*[1,1.033,1.016][d]**veteranSteps;
    const pressure=legacy?0:Math.max(0,Math.min(n-4,60))/36*[.5,1,1.35][d];
    const boss=n%5===0?bosses[n<=40?n/5-1:4+(n/5-1)%4]:null;
    const info={n,air:flying,interval,count:order.length,hp:0,totalBounty:0,leak:0,
      boss:boss&&order.includes('4')?(legacy?'首領':boss.name+(n>40?'・'+Math.ceil((n-20)/20):'')):'',
      chapter:n<=20?'戰役':n<=40?'精英':'無盡',groups:[]};
    const counts=Array(units.length).fill(0);
    for(const c of order)counts[+c]++;
    counts.forEach((count,type)=>{
      if(!count)return;
      const chief=type===4&&!legacy;
      const u=chief?{...units[4],...boss}:units[type];
      const hp=Math.ceil(base*u.hp*scale),shield=Math.ceil(hp*(u.shield||0));
      const group={type,count,hp,shield,trait:u.trait,
        speed:Math.round(u.speed*(1+pressure*.09)*100)/100,
        armor:u.armor?Math.round((u.armor+pressure*.07)*100)/100:0,
        resist:u.resist||0,regen:Math.round(hp*(u.regen||0)*10)/10,
        bounty:u.bounty+(chief?Math.min(20,Math.floor(n/10)*4):0),
        leak:u.leak+(chief?Math.min(4,Math.floor(n/10)):0)};
      info.groups.push(group);
      info.hp+=count*(hp+shield);info.totalBounty+=count*group.bounty;info.leak+=count*group.leak
    });
    info.bonus=Math.max(10,50+Math.min(n-1,20)*3-info.totalBounty)+2;
    return {order,info}
  }
  function intel(g,n=g.wave+1){
    return Number.isInteger(n)&&n>0?roster(g,n).info:null
  }
  function preview(g,n=g.wave+1){
    return intel(g,n)?.groups.map(({type,count})=>({type,count}))||[]
  }
  function create(map=0,difficulty=1,seed=Math.floor(Math.random()*4294967296)){
    if(!Number.isInteger(map)||!maps[map])map=0;
    if(![0,1,2].includes(difficulty))difficulty=1;
    const maxLives=[26,18,11][difficulty];
    const g={map,difficulty,phase:'build',wave:0,lives:maxLives,maxLives,cash:0,kills:0,leaks:0,
      towers:[],rocks:[],draft:[],enemies:[],spawned:0,total:0,roundKills:0,roundLeaks:0,
      bonus:0,endless:false,clock:0,next:0,uid:0,path:maps[map].path.map(a=>a.slice())};
    Gems.init(g,seed);
    if(forge)forge.init(g);
    return g
  }
  const distance=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
  // Combatants and equipment cannot change during a wave. Rebuild this cache
  // after JSON restore without resetting cooldowns, status effects or clocks.
  const battles=new WeakMap();
  function prepare(g,plan=roster(g,g.wave)){
    if(forge&&!g.research)forge.init(g);
    const {order,info}=plan;
    const specs=[],attacks=g.towers.map(t=>effective(g,t));
    // Rebuild aura coverage on load too. Older towers have no charge counter.
    for(const t of g.towers){
      t.cooldown??=0;t.shots??=0;t.haste=0;
      for(let i=0;i<g.towers.length;i++){
        const ally=g.towers[i],a=attacks[i];
        if(ally!==t&&a.aura>t.haste&&distance(ally,t)<=a.auraRange**2)t.haste=a.aura
      }
    }
    for(const unit of info.groups)specs[unit.type]=unit;
    for(const e of g.enemies)if(e.speed===undefined)equip(e,specs[e.type]||units[e.type]);
    g.total=Math.max(g.spawned,order.length);
    const pulses=forge?g.rocks.filter(forge.engraved).map(rock=>{
      const s=forge.slabs[rock.slab];
      rock.kills??=0;rock.cooldown??=0;
      const k=rock.rank-1;
      return {rock,...forge.pulse(rock,g.wave),vsShield:s.vsShield?.[k]||0,vsAir:s.vsAir?.[k]||0,suppress:s.suppress?.[k]||0}
    }):[];
    const battle={order,info,specs,attacks,pulses};
    battles.set(g,battle);
    return battle
  }
  function start(g){
    if(g.phase!=='ready'||!g.path||g.path.length<2||g.draft.length)return false;
    const plan=roster(g,g.wave+1);
    g.wave++;g.endless=g.wave>WAVES;g.phase='running';
    g.spawned=g.clock=g.next=g.roundKills=g.roundLeaks=g.bonus=0;
    g.order=plan.order;
    const {pulses}=prepare(g,plan);
    for(const {rock} of pulses)rock.cooldown=0;
    for(const t of g.towers)t.cooldown=t.shots=0;
    return true
  }
  function equip(e,{speed,armor,bounty,leak,shield=0,regen=0,resist=0}){
    return Object.assign(e,{speed,armor,bounty,leak,shield,maxShield:shield,regen,resist})
  }
  // Check fields once per position. Shred affects attacks on the current
  // position, and the same field's slow applies when leaving it next tick.
  function updateField(g,e){
    const field=forge&&forge.field(g,e);
    e.fieldSlow=field?field.slow*(1-e.resist):0;
    e.fieldShred=field?field.shred:0
  }
  function spawn(g,path,spec){
    const {type,hp}=spec;
    g.enemies.push(equip({id:++g.uid,type,x:path[0][0],y:path[0][1],hp,maxHp:hp,dist:0,slow:0,reduction:0,
      poison:0,venom:0,source:-1,breakTime:0,shred:0,air:air(g.wave)},spec))
  }
  const health=e=>e.hp+e.shield;
  function choose(t,enemies,stat,skip){
    let c=null;
    for(const e of enemies){
      if(e.hp<=0||distance(t,e)>stat.range**2||(skip&&skip.includes(e)))continue;
      if(!c||(t.target===1?health(e)>health(c)||(health(e)===health(c)&&e.dist>c.dist):t.target===2?e.dist<c.dist:e.dist>c.dist))c=e
    }
    return c
  }
  // Poison bypasses armor but, like direct damage, depletes shields first.
  function damage(g,t,e,amount,emit){
    const absorbed=Math.min(e.shield,amount);
    e.shield-=absorbed;e.hp-=amount-absorbed;
    if(e.hp>=.00001)return false;
    e.hp=0;g.kills++;g.roundKills++;t.kills++;
    const value=e.bounty;g.cash+=value;emit({kind:'kill',x:e.x,y:e.y,value});
    return true
  }
  // Extra shield damage affects only the fraction of the shot used to break it.
  const shielded=(amount,shield,bonus)=>bonus&&shield>0?amount+bonus*Math.min(amount,shield/(1+bonus)):amount;
  function hit(g,t,i,e,s,power,emit){
    if(s.shred&&s.shred>=e.shred){e.shred=s.shred;e.breakTime=2.5}
    const shred=Math.max(e.shred,e.fieldShred);
    const armor=s.pierce?0:e.armor*(1-shred);
    // A field only strips armor. A gem also amplifies damage taken by the target.
    if(s.venomBonus&&e.poison>0)power*=1+s.venomBonus;
    if(s.execute&&e.hp<=.4*e.maxHp)power*=1+s.execute;
    if(s.chillBonus&&(e.reduction>0||e.fieldSlow>0))power*=1+s.chillBonus;
    const amount=Math.max(1,Math.round(s.damage*power*(1-armor)*(1+e.shred*.24)*(e.air?s.antiair:1)*(1+(e.mark||0))));
    if(damage(g,t,e,shielded(amount,e.shield,s.vsShield),emit))return;
    if(s.mark&&s.mark>=(e.mark||0)){
      e.mark=s.mark;e.markTime=s.markDuration
    }
    if(s.burn&&s.damage*s.burn>=(e.fire||0)){
      e.burn=2;e.fire=s.damage*s.burn;e.fireSource=i
    }
    if(s.slow){
      const slow=s.slow*(1-e.resist);
      if(slow>=e.reduction){e.slow=s.duration;e.reduction=slow}
    }
    if(s.poison&&(s.poison>e.venom||(s.poison===e.venom&&s.poisonTime>=e.poison))){
      e.poison=s.poisonTime;e.venom=s.poison;e.source=i
    }
  }
  function volley(g,t,i,c,s,emit){
    const shot=(a,b)=>emit({kind:'shot',type:t.type,x:a.x,y:a.y,tx:b.x,ty:b.y,radius:s.splash});
    // Deterministic charge counters belong to the tower, not the draft RNG.
    t.shots++;
    const crit=s.critEvery&&t.shots%s.critEvery===0;
    const stun=s.stunEvery&&t.shots%s.stunEvery===0;
    if(crit)emit({kind:'skill',type:t.type,x:c.x,y:c.y,value:'暴擊'});
    shot(t,c);
    if(s.splash){
      let affected=null;
      for(const e of g.enemies){
        if(e.hp<=0||distance(c,e)>s.splash**2)continue;
        hit(g,t,i,e,s,e===c?1+(s.centerBonus||0):1,emit);
        if(stun&&e.hp>0&&!e.stunLock&&e.resist<1){
          e.stun=s.stun*(1-e.resist);
          e.stunLock=1.5;
          if(!affected||e===c)affected=e
        }
      }
      if(affected)emit({kind:'skill',type:t.type,x:affected.x,y:affected.y,value:t.type===8?'凍結':'震盪'});
      return
    }
    hit(g,t,i,c,s,crit?s.crit:1,emit);
    if(s.burst){
      for(let n=1;n<s.burst;n++){
        if(c.hp<=0)c=choose(t,g.enemies,s);
        if(!c)break;
        shot(t,c);hit(g,t,i,c,s,1,emit)
      }
      return
    }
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
      hit(g,t,i,next,s,s.chain ? (s.chainPower||.78)**seen.length : s.secondary||.8,emit);
      seen.push(next);c=next
    }
  }
  // Slates release one radial hit when a target enters, then wait for their
  // own cooldown. An unused charge never accumulates extra hits.
  function pulse(g,s,dt,emit){
    const {rock,radius,vsAir,vsShield,suppress}=s;
    rock.cooldown=Math.max(0,rock.cooldown-dt);
    if(rock.cooldown>1e-8)return;
    let triggered=false;
    for(const e of g.enemies){
      if(e.hp<=0||distance(rock,e)>radius*radius)continue;
      if(!triggered){
        triggered=true;rock.cooldown=s.delay;
        emit({kind:'pulse',slab:rock.slab,rank:rock.rank,x:rock.x,y:rock.y,radius})
      }
      const armor=e.armor*(1-Math.max(e.shred,e.fieldShred));
      const air=e.air?1+vsAir:1;
      const amount=Math.max(1,Math.round(s.damage*air*(1-armor)*(1+e.shred*.24)*(1+(e.mark||0))));
      if(suppress)e.suppressed=Math.max(e.suppressed||0,suppress);
      damage(g,rock,e,shielded(amount,e.shield,vsShield),emit)
    }
  }
  const ignore=()=>{};
  // Avoid one extra frame of immunity or bonus damage from a tiny remainder.
  const remaining=(time,dt)=>time>dt+1e-9?time-dt:0;
  function step(g,dt,emit=ignore){
    if(g.phase!=='running'||!(dt>0))return;
    const {order,info,specs,attacks,pulses}=battles.get(g)||prepare(g);
    const path=info.air?maps[g.map].path:g.path;
    g.clock+=dt;
    if(g.spawned<g.total&&g.next<=g.clock){
      const type=+order[g.spawned];
      spawn(g,path,specs[type]);g.spawned++;
      g.next+=info.interval*(type===3 ? .36 : type===4 ? 1.6 : 1)
    }
    for(const e of g.enemies){
      const blocked=Math.min(dt,Math.max(e.poison,e.suppressed||0));
      if(e.poison>0){
        if(damage(g,g.towers[e.source],e,Math.min(dt,e.poison)*e.venom,emit))continue;
        e.poison=remaining(e.poison,dt);
        if(!e.poison)e.venom=0
      }
      if(e.burn>0){
        if(damage(g,g.towers[e.fireSource],e,Math.min(dt,e.burn)*e.fire,emit))continue;
        e.burn=remaining(e.burn,dt);
        if(!e.burn)e.fire=0
      }
      if(e.suppressed>0)e.suppressed=remaining(e.suppressed,dt);
      if(e.regen)e.hp=Math.min(e.maxHp,e.hp+(dt-blocked)*e.regen);
      if(e.markTime>0){e.markTime=remaining(e.markTime,dt);if(!e.markTime)e.mark=0}
      if(e.breakTime>0){e.breakTime=remaining(e.breakTime,dt);if(!e.breakTime)e.shred=0}
      if(e.fieldSlow===undefined)updateField(g,e);
      const slow=e.fieldSlow,stopped=Math.min(dt,e.stun||0);
      if(e.stun>0)e.stun=remaining(e.stun,dt);
      if(e.stunLock>0)e.stunLock=remaining(e.stunLock,dt);
      // A freeze can end mid-frame; apply only the remaining moving time to slow.
      const chilled=Math.max(0,Math.min(e.slow,dt)-stopped);
      e.dist+=e.speed*((dt-stopped)*(1-slow)-chilled*Math.max(0,e.reduction-slow));
      e.slow=remaining(e.slow,dt);if(!e.slow)e.reduction=0;
      const i=Math.floor(e.dist);
      if(i>=path.length-1){
        e.hp=0;g.leaks++;g.roundLeaks++;g.lives=Math.max(0,g.lives-e.leak);
        const [x,y]=path[path.length-1];emit({kind:'leak',x,y,value:e.leak});
        if(!g.lives){g.phase='lost';g.enemies=[];return}
      }else{
        const [x,y]=path[i],[xx,yy]=path[i+1];
        e.x=x+(xx-x)*(e.dist-i);e.y=y+(yy-y)*(e.dist-i);
        updateField(g,e)
      }
    }
    for(let i=0;i<g.towers.length;i++){
      const t=g.towers[i];t.cooldown-=dt;
      if(t.cooldown>1e-8)continue;
      const s=attacks[i],enemy=choose(t,g.enemies,s);
      if(!enemy){t.cooldown=0;continue}
      t.cooldown+=s.delay/(1+t.haste);volley(g,t,i,enemy,s,emit)
    }
    for(const s of pulses)pulse(g,s,dt,emit);
    let n=0;
    for(const e of g.enemies)if(e.hp>0)g.enemies[n++]=e;
    g.enemies.length=n;
    if(!n&&g.spawned===g.total){
      g.bonus=info.bonus-(g.roundLeaks?2:0);
      g.cash+=g.bonus;g.phase=g.wave===WAVES?'win':'build';
    }
  }
  return {W,H,WAVES,maps,types,stats,effective,units,create,start,step,preview,intel,air,...Gems}
})();
