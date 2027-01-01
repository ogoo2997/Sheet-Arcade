const TD=(()=>{
  'use strict';
  const {W,H}=Route,WAVES=20,maps=Route.maps;
  const types=[
    {name:'紅寶石',desc:'噴濺擴散，中心傷害較高',skill:'波及落點附近的敵人，主目標額外受到 15% 傷害。'},
    {name:'藍寶石',desc:'冰霜緩速',skill:'使單一目標減速 38% 至 56%，持續 1.45 至 2.2 秒。抗緩可削弱效果。'},
    {name:'翡翠',desc:'毒傷與緩速',skill:'中毒並減速 18% 至 36%，持續 2.4 秒。毒傷無視護甲並阻止回血，同類毒傷取最高值。'},
    {name:'黃玉',desc:'同時攻擊多個目標',skill:'同時攻擊射程內 2 至 4 名不同敵人，每兩階增加 1 個目標。每個目標都受全額傷害。'},
    {name:'紫晶',desc:'只攻擊飛行敵人',skill:'遠距離對空攻擊，地面敵人不會觸發攻擊。'},
    {name:'鑽石',desc:'只對地，機率暴擊',skill:'只攻擊地面敵人，每擊有 20% 機率造成 2.5 倍傷害。'},
    {name:'海藍寶石',desc:'高速連射',skill:'每 0.2 秒攻擊一次，可攻擊地面與飛行敵人。'},
    {name:'蛋白石',desc:'加快附近其他寶石的攻速',skill:'附近其他寶石攻速提高 22% 至 42%，同類光環取最高值。'},
    {name:'銀',desc:'冰霜噴濺',skill:'半徑 1.95 格的噴濺附帶減速。Ⅲ 至 Ⅵ 階減速 45% 至 56%，持續 1.75 至 2.2 秒。',
     evolution:{name:'凜冬銀',desc:'射程由 4.3 格增至 5.08 格，直接傷害提高 25%。'},
     second:{name:'銀霜騎士',desc:'射程增至 5.86 格，直接傷害共提高 65%。每第 4 擊凍結範圍內敵人 0.45 秒。'}},
    {name:'玉',desc:'單體毒緩',skill:'使單一目標減速 50% 並中毒 2 秒，每秒毒傷 5，無視護甲且阻止回血。',
     evolution:{name:'青霞玉',desc:'每秒毒傷提高至 10，毒傷與減速持續 3 秒。'},
     second:{name:'幸運青霞玉',desc:'毒傷與減速持續 4 秒，間隔縮至 0.35 秒。每擊有 5% 機率四倍暴擊、1% 震暈 2 秒、1% 獲得波次一半的金幣（無條件捨去）。'}},
    {name:'孔雀石',desc:'同時攻擊三個目標',skill:'每次最多攻擊 3 名敵人，射程 5.86 格。每個目標各承受一次全額傷害。',
     evolution:{name:'千羽孔雀石',desc:'一次可攻擊 4 名敵人，射程增至 6.25 格。'},
     second:{name:'萬羽孔雀石',desc:'每次攻擊射程內所有敵人，間隔 0.55 秒。'}},
    {name:'紅水晶',desc:'只對空，範圍扣甲',skill:'只攻擊飛行敵人，射程 10.16 格。範圍內所有飛行敵人護甲降低 4 點。',
     evolution:{name:'紅水晶・雙翼',desc:'射程與光環增至 10.94 格，飛行敵人護甲降低 5 點。'},
     second:{name:'紅水晶・天幕',desc:'射程與光環增至 11.72 格，飛行敵人護甲降低 6 點並每秒受到 50 傷害。'}},
    {name:'黑色貓眼石',desc:'傷害加成光環',skill:'7.81 格內其他寶石直接攻擊、毒傷與持續範圍傷害提高 30%。同一階段不重複計算。',
     evolution:{name:'夜巡貓眼石',desc:'光環增至 9.38 格，傷害提高 40%。與未進化貓眼石可合計加成 70%。'}},
    {name:'星彩紅寶石',desc:'持續範圍灼傷',skill:'攻擊落點附近的敵人。塔周圍 2.07 格內每秒另造成 40 傷害。',
     evolution:{name:'落日星核',desc:'灼傷範圍增至 3.91 格，每秒傷害提高至 50。'},
     second:{name:'熾日星核',desc:'灼傷範圍增至 4.69 格，每秒造成 130 傷害。'}},
    {name:'黃彩藍寶石',desc:'大範圍緩速噴濺',skill:'半徑 3.13 格的噴濺附帶減速。Ⅲ 至 Ⅵ 階減速 47% 至 58%，持續 1.75 至 2.2 秒。',
     evolution:{name:'極光藍寶石',desc:'減速延長 0.8 秒，9.38 格內其他寶石傷害提高 5%。'}},
    {name:'雞血石',desc:'噴濺與持續火傷',skill:'噴濺半徑 3.13 格，塔周圍 3.91 格內每秒另造成 60 火傷。',
     evolution:{name:'赤焰血石',desc:'保留範圍火傷，攻擊間隔縮短 20%，每擊有 10% 機率三倍暴擊。'}},
    {name:'黑暗翡翠',desc:'機率震暈單一目標',skill:'每次攻擊有 12.5% 機率震暈 1.5 秒，抗緩縮短時間。已被震暈的目標不會重複觸發。',
     evolution:{name:'黑暗翡翠・震擊',desc:'保留原有震暈，另有 15% 機率四倍暴擊。'}},
    {name:'金',desc:'單體扣甲與暴擊',skill:'單一目標護甲降低 5 點，持續 2.5 秒。每擊有 25% 機率兩倍暴擊。',
     evolution:{name:'金・破甲重擊',desc:'單體扣甲提高至 8 點，兩倍暴擊機率提高至 30%。'}},
    {name:'粉紅鑽石',desc:'只對地，機率五倍暴擊',skill:'只攻擊地面敵人，射程 6.25 格。每 0.75 秒攻擊，10% 機率五倍暴擊。',
     evolution:{name:'粉紅鑽石・星隕',desc:'10% 機率八倍暴擊，射程增至 6.64 格，間隔縮至 0.65 秒。'}},
    {name:'鈾238',desc:'緩速與範圍傷害',skill:'塔周圍 3.91 格內每秒造成 200 傷害，並使敵人減速 50%。離開後解除。',
     evolution:{name:'鈾235・衰變',desc:'保留內圈效果，另在 7.03 格內每秒造成 70 傷害。'}},
    {name:'帕拉依巴碧璽',desc:'地面扣甲，冰霜爆發',skill:'4.69 格內地面敵人護甲降低 4 點。攻擊空中或地面目標有 20% 機率耗 5 魔力，主目標受 250 傷害，周圍 2 格受 125 傷害。',
     evolution:{name:'帕拉依巴碧璽・裂光',desc:'地面扣甲提高至 6 點，範圍 5.08 格。冰霜爆發對主目標造成 350 傷害，周圍 2 格造成 150 傷害。'}}
  ];
  const stage=value=>value===2?2:value===true?1:0;
  const evolution=t=>stage(t.evolved)===2?types[t.type].second:stage(t.evolved)===1?types[t.type].evolution:undefined;
  const nextEvolution=t=>stage(t.evolved)===0?types[t.type].evolution:stage(t.evolved)===1?types[t.type].second:undefined;
  // Base power, range coefficient, attack interval and effects. Form-specific
  // ranges and skills override individual fields below, before research buffs.
  const raw=[
    [12,3.05,.66,{splash:1.18}],
    [10,3.4,.48,{slow:.38}],
    [9,3.45,.54,{poison:8,slow:.18}],
    [9,3.25,.55,{multi:2}],
    [32,4.7,.5,{airOnly:true}],
    [11,3.1,.31,{groundOnly:true,critChance:.2,crit:2.5}],
    [6,3.45,.2,{}],
    [11,3.25,.49,{aura:.22}],
    [28,3.45,.74,{splash:1.95,slow:.38}],
    [31,4.2,.5,{poison:5,slow:.5}],
    [18,3.5,.5,{multi:3}],
    [78,5.8,.60,{airOnly:true}],
    [35,4.5,.48,{}],
    [26,3.4,.55,{splash:1.5}],
    [30,4.1,.4,{splash:3.13,slow:.4}],
    [32,3.85,.5,{splash:3.13}],
    [36,4.25,.36,{stunChance:.125,stun:1.5}],
    [36,4.1,.33,{critChance:.25,crit:2}],
    [55,3.75,.75,{groundOnly:true,critChance:.1,crit:5}],
    [30,4.1,.5,{}],
    [35,4.2,.36,{groundShred:true,procChance:.2}]
  ];
  const r=v=>Math.round(v*100)/100;
  // A cell represents 128 range units. Ranges on these abilities are fixed
  // by form, independent of the optional six-grade attack investment.
  const cells=n=>r(n/128);
  const levels=raw.map(([power,radius,period,fx],type)=>[1,1.75,3.05,5.35,9.4,16.5].map((factor,k)=>({
    damage:Math.round(power*factor),range:r(radius*1.7+.32*k),delay:period,
    airOnly:!!fx.airOnly,groundOnly:!!fx.groundOnly,groundShred:!!fx.groundShred,
    splash:type===0||type===13?r(fx.splash*2.1+.165*k):fx.splash||0,
    slow:fx.slow?r(fx.slow+.035*k):0,
    duration:fx.poison?2.4:fx.slow?r(1.45+.15*k):0,poison:Math.round((fx.poison||0)*factor),poisonTime:2.4,
    multi:type===3?2+Math.floor(k/2):fx.multi||1,armorCut:0,armorRange:0,
    aura:fx.aura?r(fx.aura+.04*k):0,damageAura:0,auraRange:fx.aura?r(5.5+.34*k):0,
    critChance:fx.critChance||0,crit:fx.crit||1,stunChance:fx.stunChance||0,stun:fx.stun||0,
    procChance:fx.procChance||0,zoneRange:0,zoneDps:0,zoneSlow:0
  })));
  function specialize(type,s,n){
    const extra={};
    switch(type){
      case 0: extra.centerBonus=.15;break;
      case 8:
        extra.range=cells([550,650,750][n]);
        extra.damage=Math.round(s.damage*[1,1.25,1.65][n]);
        if(n===2)Object.assign(extra,{stunEvery:4,stun:.45});
        break;
      case 9:
        Object.assign(extra,{range:cells(n===2?850:800),poison:n?10:5,slow:.5,duration:2+n,poisonTime:2+n});
        if(n===2)Object.assign(extra,{delay:.35,critChance:.05,crit:4,stunChance:.01,stun:2,luck:.01});
        break;
      case 10:
        Object.assign(extra,{range:cells(n?800:750),multi:[3,4,256][n],delay:n===2?.55:.5});
        break;
      case 11:
        extra.range=extra.armorRange=cells(1300+100*n);
        extra.armorCut=4+n;
        if(n===2)Object.assign(extra,{zoneRange:extra.range,zoneDps:50});
        break;
      case 12:
        Object.assign(extra,{auraRange:cells(n?1200:1000),damageAura:n?.4:.3});
        break;
      case 13:
        Object.assign(extra,{zoneRange:cells([265,500,600][n]),zoneDps:[40,50,130][n]});
        break;
      case 14:
        if(n)Object.assign(extra,{duration:r(s.duration+.8),damageAura:.05,auraRange:cells(1200)});
        break;
      case 15:
        Object.assign(extra,{zoneRange:cells(500),zoneDps:60});
        if(n)Object.assign(extra,{delay:.4,critChance:.1,crit:3});
        break;
      case 16: if(n)Object.assign(extra,{critChance:.15,crit:4});break;
      case 17: Object.assign(extra,{armorCut:n?8:5,critChance:n?.30:.25});break;
      case 18: Object.assign(extra,{range:cells(n?850:800),delay:n?.65:.75,crit:n?8:5});break;
      case 19:
        Object.assign(extra,{zoneRange:cells(500),zoneDps:200,zoneSlow:.5});
        if(n)Object.assign(extra,{outerRange:cells(900),outerDps:70});
        break;
      case 20:
        Object.assign(extra,{armorRange:cells(n?650:600),armorCut:n?6:4,nova:n?350:250,
          novaSplash:n?150:125,novaRadius:2,manaCost:5,manaMax:15,manaRegen:1});
        break;
    }
    return Object.freeze({...s,...extra})
  }
  const forms=[0,1,2].map(n=>levels.map((grades,i)=>grades.map(s=>
    specialize(i,s,Math.min(n,types[i].second?2:1)))));
  const stats=(type,level=1,evolved=false)=>forms[stage(evolved)][type][level-1];
  const forge=typeof Forge!=='undefined'?Forge:null;
  function effective(g,t){
    const base=stats(t.type,t.level,t.evolved);
    const s=forge?forge.stats(g,t,base):base;
    // One damage bonus per form, including when previewing a copy at the
    // same coordinates. Different stages and the yellow aura stack additively.
    const bonuses=new Set();
    let powerBuff=0;
    for(const ally of g.towers){
      if((ally.type!==12&&ally.type!==14)||(ally.x===t.x&&ally.y===t.y))continue;
      const a=stats(ally.type,ally.level,ally.evolved);
      if(a.damageAura&&distance(ally,t)<=a.auraRange**2&&!bonuses.has(a.damageAura)){
        bonuses.add(a.damageAura);powerBuff+=a.damageAura
      }
    }
    powerBuff=r(powerBuff);
    const boost=amount=>Math.round(amount*(1+powerBuff));
    return {...s,powerBuff,damage:boost(s.damage),poison:boost(s.poison),
      zoneDps:boost(s.zoneDps),outerDps:boost(s.outerDps||0)}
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
  // Old running saves must use the same lane and enemy curve until settlement.
  const savedOrder=g=>typeof g.order==='string'&&/^[0-7]+$/.test(g.order);
  const previousWave=(n,g)=>g?.phase==='running'&&g.wave===n&&(g.groundCurve!==2||!savedOrder(g));
  const air=(n,g)=>n>0&&(previousWave(n,g)?[4,8,13,18].includes((n-1)%20+1):n%4===0);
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
  // Normal HP per standard enemy. Flight has a separate curve since it follows
  // the short route. Keep our mixed armies, shields and five-wave boss cycle.
  const groundHP=[[1,10],[2,30],[3,55],[5,90],[7,178],[10,470],[15,1000],[19,1700],
    [22,2700],[25,4900],[30,7150],[35,11500],[39,17000],[42,23000]];
  const flightHP=[[4,70],[8,240],[12,450],[16,725],[20,1350],[24,2500],[32,6200],[40,10500]];
  function healthCurve(n,flying,d){
    const points=flying?flightHP:groundHP;
    let [a,hp]=points[0];
    for(let i=1;i<points.length;i++){
      const [b,next]=points[i];
      if(n<=b){
        hp=Math.round(hp+(next-hp)*(n-a)/(b-a));
        break;
      }
      a=b;hp=next;
    }
    const tail=Math.max(0,n-points[points.length-1][0]);
    if(tail)hp*=(d===0?1.054:1.074)**Math.min(tail,700);
    if(d===0)return hp*Math.max(.22,.72/(1+.054*(n-1)));
    if(d===2)return hp*(!flying&&n>=17?1.4:1.2);
    return hp;
  }
  function roster(g,n){
    const current=g.phase==='running'&&g.wave===n;
    const legacy=current&&!savedOrder(g);
    const [base,interval,pattern]=legacy?legacyManifest(n):manifest(n,g.difficulty);
    // Old saves only stored the count. Preserve their remaining slots even if a
    // previous release used a different wave length or a different endless loop.
    const slots=Number.isInteger(g.total)&&g.total>0&&g.total<=256?g.total:pattern.length;
    const order=legacy?pattern.slice(0,slots).padEnd(slots,'0'):current?g.order:pattern;
    const flying=air(n,g),d=g.difficulty,old=previousWave(n,g);
    let scale=1;
    if(old){
      const prior=flying||legacy||g.groundCurve!==1;
      const initial=(prior?[.74,1,1.25]:[.74,1,1.23])[d];
      const ramp=(Math.min(WAVES,n)-1)/(WAVES-1)*(prior?[.4,1.8,2.55]:[.4,1.8,2.35])[d];
      const veteranSteps=legacy?0:Math.max(0,Math.min(n-20,20));
      const growth=(prior?[1,1.033,1.016]:[1,1.028,1.009])[d];
      scale=initial*(1+ramp*(flying ? .53 : 1))*growth**veteranSteps;
    }
    const standard=old?base:healthCurve(n,flying,d);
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
      // Our bosses spawn amid the full group, not in a separate encounter.
      // Reduce their multiplier as the escorts get tougher, especially when
      // regeneration and shields compound the later HP gains.
      const bossScale=old||!chief ? 1 : n<20 ? .85 : n<30 ? .72 : .5;
      const hp=Math.ceil(standard*u.hp*scale*bossScale),shield=Math.ceil(hp*(u.shield||0));
      const group={type,count,hp,shield,trait:u.trait,
        speed:Math.round(u.speed*(1+pressure*(old ? .09 : .16))*100)/100,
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
    const maxLives=[26,15,11][difficulty];
    const g={map,difficulty,phase:'build',wave:0,lives:maxLives,maxLives,cash:0,kills:0,leaks:0,
      towers:[],rocks:[],draft:[],enemies:[],spawned:0,total:0,roundKills:0,roundLeaks:0,
      bonus:0,endless:false,clock:0,next:0,uid:0,path:maps[map].path.map(a=>a.slice())};
    Gems.init(g,seed);
    g.combatSeed=(g.seed^0x9e3779b9)>>>0;
    if(forge)forge.init(g);
    return g
  }
  const distance=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
  // Combatants and equipment cannot change during a wave. Rebuild this cache
  // after JSON restore without resetting cooldowns, status effects or clocks.
  const battles=new WeakMap();
  function prepare(g,plan=roster(g,g.wave)){
    if(forge&&!g.research)forge.init(g);
    g.combatSeed??=(g.seed^0x9e3779b9^g.wave)>>>0;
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
    const pulses=[],zones=[];
    if(forge)g.rocks.forEach((rock,source)=>{
      if(!forge.engraved(rock))return;
      const s=forge.slabs[rock.slab],p=forge.pulse(rock,g.wave);
      rock.kills??=0;rock.cooldown??=0;
      const k=rock.rank-1;
      pulses.push({rock,source,...p,vsShield:s.vsShield?.[k]||0,vsAir:s.vsAir?.[k]||0,suppress:s.suppress?.[k]||0});
      if(p.modern&&p.zoneDps)zones.push({t:rock,s:{...p,groundOnly:!p.air}})
    });
    attacks.forEach((s,i)=>{
      const t=g.towers[i];
      if(s.nova&&(!Number.isFinite(t.mana)||t.mana<0||t.mana>s.manaMax))t.mana=s.manaMax;
      if(s.zoneRange||s.armorRange)zones.push({t,s})
    });
    const battle={order,info,specs,attacks,pulses,zones};
    battles.set(g,battle);
    return battle
  }
  function start(g){
    if(g.phase!=='ready'||!g.path||g.path.length<2||g.draft.length)return false;
    const plan=roster(g,g.wave+1);
    g.wave++;g.endless=g.wave>WAVES;g.phase='running';
    g.spawned=g.clock=g.next=g.roundKills=g.roundLeaks=g.bonus=0;
    g.order=plan.order;g.groundCurve=2;
    const {pulses}=prepare(g,plan);
    for(const {rock,volleyBonus} of pulses){
      rock.cooldown=0;
      if(volleyBonus){rock.focusId=0;rock.combo=0}
    }
    for(const t of g.towers){
      t.cooldown=t.shots=0;
      const s=stats(t.type,t.level,t.evolved);
      if(s.nova)t.mana=s.manaMax
    }
    return true
  }
  function equip(e,{speed,armor,bounty,leak,shield=0,regen=0,resist=0}){
    return Object.assign(e,{speed,armor,bounty,leak,shield,maxShield:shield,regen,resist})
  }
  // Retain the existing fractional armor model for the mixed enemy classes.
  // Slates reduce the fraction first, then each distinct source cuts points.
  const armorPoints=fraction=>fraction/(.06*(1-fraction));
  function armorFactor(e){
    const fraction=e.armor*(1-Math.max(e.shred||0,e.fieldShred||0));
    const cut=(e.armorCut||0)+(e.fieldCut||0)+(e.slateCut||0);
    if(!cut)return 1-fraction;
    const points=armorPoints(fraction)-cut;
    return points<0?2-.94**(-points):1/(1+.06*points)
  }
  // Auras affect enemies by position, even while their tower is on cooldown.
  // The initial check before motion sets only movement state, never damage.
  function updateField(g,e,zones,dt,emit){
    const field=forge&&forge.field(g,e);
    let slow=field?field.slow:0;
    e.fieldShred=field?field.shred:0;
    e.fieldCut=0;
    for(const {t,s} of zones){
      if(!eligible(s,e))continue;
      const d=distance(t,e);
      if(s.armorRange&&(!s.groundShred||!e.air)&&d<=s.armorRange**2)
        e.fieldCut=Math.max(e.fieldCut,s.armorCut);
      const inside=s.zoneRange>0&&d<=s.zoneRange**2;
      if(inside&&s.zoneSlow)slow=Math.max(slow,s.zoneSlow);
      if(!dt)continue;
      const dps=(inside?s.zoneDps:0)+(s.outerRange&&d<=s.outerRange**2?s.outerDps:0);
      if(dps&&damage(g,t,e,dps*dt,emit))return
    }
    e.fieldSlow=slow*(1-e.resist)
  }
  function spawn(g,path,spec){
    const {type,hp}=spec;
    g.enemies.push(equip({id:++g.uid,type,x:path[0][0],y:path[0][1],hp,maxHp:hp,dist:0,slow:0,reduction:0,
      poison:0,venom:0,source:-1,breakTime:0,shred:0,air:air(g.wave,g)},spec))
  }
  const health=e=>e.hp+e.shield;
  const eligible=(s,e)=>e.air?!s.groundOnly:!s.airOnly;
  function choose(t,enemies,stat,skip){
    let c=null;
    for(const e of enemies){
      if(e.hp<=0||!eligible(stat,e)||distance(t,e)>stat.range**2||(skip&&skip.includes(e)))continue;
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
    if(t.slab===23&&t.kills<=100&&t.kills%10===0)battles.get(g).refreshPower=true;
    const value=e.bounty;g.cash+=value;emit({kind:'kill',x:e.x,y:e.y,value});
    return true
  }
  // Extra shield damage affects only the fraction of the shot used to break it.
  const shielded=(amount,shield,bonus)=>bonus&&shield>0?amount+bonus*Math.min(amount,shield/(1+bonus)):amount;
  function slowTarget(e,strength,duration){
    const slow=strength*(1-e.resist);
    if(slow>=e.reduction){e.slow=duration;e.reduction=slow}
  }
  function stunTarget(e,seconds){
    if(e.hp<=0||e.stun||e.stunLock||e.resist>=1)return false;
    e.stun=seconds*(1-e.resist);e.stunLock=1.5;
    return true
  }
  function hit(g,t,i,e,s,power,emit){
    if(s.armorCut&&!s.armorRange&&s.armorCut>=(e.armorCut||0)){
      e.armorCut=s.armorCut;e.cutTime=2.5
    }
    const amount=Math.max(1,Math.round(s.damage*power*armorFactor(e)*(1+(e.mark||0))));
    if(damage(g,t,e,amount,emit))return;
    if(s.slow)slowTarget(e,s.slow,s.duration);
    if(s.poison&&(s.poison>e.venom||(s.poison===e.venom&&s.poisonTime>=e.poison))){
      e.poison=s.poisonTime;e.venom=s.poison;e.source=i
    }
  }
  // One stream for combat, entirely separate from the gem draw sequence.
  // No valid target means no attack and therefore no roll.
  function combatRandom(g){
    g.combatSeed=(Math.imul(g.combatSeed,1664525)+1013904223)>>>0;
    return g.combatSeed/4294967296
  }
  const chance=(g,p)=>!!p&&combatRandom(g)<p;
  function volley(g,t,i,c,s,emit){
    const shot=b=>emit({kind:'shot',type:t.type,x:t.x,y:t.y,tx:b.x,ty:b.y,radius:s.splash});
    const skill=(e,value)=>emit({kind:'skill',type:t.type,x:e.x,y:e.y,value});
    t.shots++;
    const crit=chance(g,s.critChance);
    const nova=s.nova&&t.mana+1e-9>=s.manaCost&&chance(g,s.procChance);
    const stun=s.stunEvery?t.shots%s.stunEvery===0:!c.stun&&!c.stunLock&&chance(g,s.stunChance);
    if(crit)skill(c,'暴擊');
    if(s.luck&&chance(g,s.luck)){
      const value=Math.floor(g.wave/2);
      if(value){g.cash+=value;emit({kind:'bonus',type:t.type,x:c.x,y:c.y,value})}
    }
    let affected=null;
    function impact(e,power){
      hit(g,t,i,e,s,power*(crit?s.crit:1),emit);
      if(stun&&stunTarget(e,s.stun)&&(!affected||e===c))affected=e
    }
    shot(c);
    if(s.splash){
      for(const e of g.enemies){
        if(e.hp<=0||!eligible(s,e)||distance(c,e)>s.splash**2)continue;
        impact(e,e===c?1+(s.centerBonus||0):1)
      }
    }else{
      impact(c,1);
      if(s.multi>=g.enemies.length&&s.multi>1){
        for(const e of g.enemies){
          if(e!==c&&e.hp>0&&eligible(s,e)&&distance(t,e)<=s.range**2){shot(e);impact(e,1)}
        }
      }else if(s.multi>1){
        const seen=[c];
        while(seen.length<s.multi){
          const next=choose(t,g.enemies,s,seen);
          if(!next)break;
          shot(next);impact(next,1);seen.push(next)
        }
      }
    }
    if(nova){
      t.mana=Math.max(0,t.mana-s.manaCost);
      skill(c,'冰霜');
      for(const e of g.enemies){
        if(e.hp>0&&distance(e,c)<=s.novaRadius**2)damage(g,t,e,e===c?s.nova:s.novaSplash,emit)
      }
    }
    if(affected)skill(affected,t.type===8?'凍結':'震暈')
  }
  // A triggered spell has one of three shapes. A slain primary can still be
  // the centre of a burst, but cannot pay out its bounty a second time.
  function slateSpell(g,rock,target,s,emit){
    const shape=Math.floor(combatRandom(g)*3);
    emit({kind:'skill',slab:rock.slab,x:target.x,y:target.y,value:['爆破','冰霜','連鎖'][shape]});
    if(target.hp>0){
      damage(g,rock,target,s.spellPower,emit);
      if(shape===1&&target.hp>0)slowTarget(target,.4,2)
    }
    if(shape===1)return;
    let jumps=2;
    for(const e of g.enemies){
      if(e===target||e.hp<=0||(e.air&&!s.air))continue;
      if(shape===0?distance(target,e)>4:distance(rock,e)>s.radius**2)continue;
      damage(g,rock,e,s.spellPower,emit);
      if(shape===2&&--jumps===0)break
    }
  }
  function slateAttack(g,entry,emit){
    const {rock,source,radius}=entry;
    const c=choose(rock,g.enemies,{range:radius,groundOnly:!entry.air});
    if(!c)return;
    // Damage may depend on this slate's current kill counter, not its value
    // when the wave began. Roll just once per attack including splash hits.
    const s=forge.pulse(rock,g.wave);
    rock.cooldown=s.delay;
    let power=s.damage;
    if(s.maxDamage>power){
      // Ancient rolls an integer factor per hit, then multiplies by kills.
      const stride=rock.slab===20?rock.kills:1;
      power+=stride*Math.floor(combatRandom(g)*(1+(s.maxDamage-power)/stride))
    }
    if(s.volleyBonus){
      rock.combo=rock.focusId===c.id?(rock.combo||0)+1:0;
      rock.focusId=c.id;power+=rock.combo*s.volleyBonus
    }
    emit({kind:'pulse',slab:rock.slab,rank:rock.rank,x:c.x,y:c.y,radius:s.splash||.65});
    if(s.armorCut){c.slateCut=s.armorCut;c.slateCutTime=2.5}
    const impact=e=>damage(g,rock,e,Math.max(1,Math.round(power*armorFactor(e)*(1+(e.mark||0)))),emit);
    if(!impact(c)){
      if(s.permanentSlow)c.permanentSlow=Math.max(c.permanentSlow||0,s.permanentSlow*(1-c.resist));
      if(s.poison){
        // Refresh duration while retaining the tick clock. Repeated strikes
        // from fast or overlapping slates must not postpone the first tick.
        c.slatePoison={source,damage:s.poison,time:6,next:c.slatePoison?.next??2}
      }
      if(s.stun&&stunTarget(c,s.stun))emit({kind:'skill',slab:rock.slab,x:c.x,y:c.y,value:'滯留'})
    }
    if(s.splash)for(const e of g.enemies){
      if(e!==c&&e.hp>0&&(s.air||!e.air)&&distance(c,e)<=s.splash**2)impact(e)
    }
    if(chance(g,s.spellChance))slateSpell(g,rock,c,s,emit)
  }
  // Preserve the legacy radial attacks of slates already on old boards.
  function pulse(g,s,dt,emit){
    const {rock,radius,vsAir,vsShield,suppress}=s;
    rock.cooldown=Math.max(0,rock.cooldown-dt);
    if(rock.cooldown>1e-8)return;
    if(s.modern)return slateAttack(g,s,emit);
    let triggered=false;
    for(const e of g.enemies){
      if(e.hp<=0||distance(rock,e)>radius*radius)continue;
      if(!triggered){
        triggered=true;rock.cooldown=s.delay;
        emit({kind:'pulse',slab:rock.slab,rank:rock.rank,x:rock.x,y:rock.y,radius})
      }
      const multiplier=armorFactor(e);
      const air=e.air?1+vsAir:1;
      const amount=Math.max(1,Math.round(s.damage*air*multiplier*(1+(e.mark||0))));
      if(suppress)e.suppressed=Math.max(e.suppressed||0,suppress);
      damage(g,rock,e,shielded(amount,e.shield,vsShield),emit)
    }
  }
  const ignore=()=>{};
  // Avoid one extra frame of immunity or bonus damage from a tiny remainder.
  const remaining=(time,dt)=>time>dt+1e-9?time-dt:0;
  function poisonTicks(g,e,dt,emit){
    const p=e.slatePoison,source=g.rocks[p.source];
    if(source?.slab!==14||!(p.next>0&&p.next<=2)||!(p.time>0&&p.time<=6)||!Number.isFinite(p.damage)||p.damage<=0){
      delete e.slatePoison;
      return false
    }
    p.next-=Math.min(dt,p.time);
    while(p.next<=1e-9){
      if(damage(g,source,e,p.damage,emit))return true;
      p.next+=2
    }
    p.time=remaining(p.time,dt);
    if(!p.time)delete e.slatePoison;
    return false
  }
  function step(g,dt,emit=ignore){
    if(g.phase!=='running'||!(dt>0))return;
    const battle=battles.get(g)||prepare(g);
    const {order,info,specs,attacks,pulses,zones}=battle;
    const path=info.air?maps[g.map].path:g.path;
    g.clock+=dt;
    if(g.spawned<g.total&&g.next<=g.clock){
      const type=+order[g.spawned];
      spawn(g,path,specs[type]);g.spawned++;
      g.next+=info.interval*(type===3 ? .36 : type===4 ? 1.6 : 1)
    }
    for(const e of g.enemies){
      const toxicTime=e.slatePoison?.time||0;
      const blocked=Math.min(dt,Math.max(e.poison,e.suppressed||0,toxicTime));
      if(e.poison>0){
        if(damage(g,g.towers[e.source],e,Math.min(dt,e.poison)*e.venom,emit))continue;
        e.poison=remaining(e.poison,dt);
        if(!e.poison)e.venom=0
      }
      if(e.slatePoison&&poisonTicks(g,e,dt,emit))continue;
      if(e.burn>0){
        if(damage(g,g.towers[e.fireSource],e,Math.min(dt,e.burn)*e.fire,emit))continue;
        e.burn=remaining(e.burn,dt);
        if(!e.burn)e.fire=0
      }
      if(e.suppressed>0)e.suppressed=remaining(e.suppressed,dt);
      if(e.regen)e.hp=Math.min(e.maxHp,e.hp+(dt-blocked)*e.regen);
      if(e.markTime>0){e.markTime=remaining(e.markTime,dt);if(!e.markTime)e.mark=0}
      if(e.breakTime>0){e.breakTime=remaining(e.breakTime,dt);if(!e.breakTime)e.shred=0}
      if(e.cutTime>0){e.cutTime=remaining(e.cutTime,dt);if(!e.cutTime)e.armorCut=0}
      if(e.slateCutTime>0){e.slateCutTime=remaining(e.slateCutTime,dt);if(!e.slateCutTime)e.slateCut=0}
      if(e.fieldSlow===undefined)updateField(g,e,zones,0,emit);
      const slow=Math.max(e.fieldSlow,e.permanentSlow||0),stopped=Math.min(dt,e.stun||0);
      if(e.stun>0)e.stun=remaining(e.stun,dt);
      if(e.stunLock>0)e.stunLock=remaining(e.stunLock,dt);
      // A freeze can end mid-frame; apply only the remaining moving time to slow.
      const chilled=Math.max(0,Math.min(e.slow,dt)-stopped);
      const toxic=Math.max(0,Math.min(toxicTime,dt)-stopped);
      const frostLoss=Math.max(0,e.reduction-slow),toxicLoss=Math.max(0,.25*(1-e.resist)-slow);
      // Strongest slow wins for the overlapping portion of the two timers.
      const overlap=Math.min(chilled,toxic)*Math.min(frostLoss,toxicLoss);
      e.dist+=e.speed*((dt-stopped)*(1-slow)-chilled*frostLoss-toxic*toxicLoss+overlap);
      e.slow=remaining(e.slow,dt);if(!e.slow)e.reduction=0;
      const i=Math.floor(e.dist);
      if(i>=path.length-1){
        e.hp=0;g.leaks++;g.roundLeaks++;g.lives=Math.max(0,g.lives-e.leak);
        const [x,y]=path[path.length-1];emit({kind:'leak',x,y,value:e.leak});
        if(!g.lives){g.phase='lost';g.enemies=[];return}
      }else{
        const [x,y]=path[i],[xx,yy]=path[i+1];
        e.x=x+(xx-x)*(e.dist-i);e.y=y+(yy-y)*(e.dist-i);
        updateField(g,e,zones,dt,emit)
      }
    }
    if(battle.refreshPower){
      g.towers.forEach((t,i)=>{attacks[i]=effective(g,t)});
      battle.refreshPower=false
    }
    for(let i=0;i<g.towers.length;i++){
      const t=g.towers[i],s=attacks[i];
      if(s.nova){
        const mana=t.mana+dt*s.manaRegen;
        t.mana=mana>=s.manaMax-1e-9?s.manaMax:mana
      }
      t.cooldown-=dt;
      if(t.cooldown>1e-8)continue;
      const enemy=choose(t,g.enemies,s);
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
  return {W,H,WAVES,maps,types,stats,effective,evolution,nextEvolution,armorPoints,armorFactor,units,create,start,step,preview,intel,air,...Gems}
})();
