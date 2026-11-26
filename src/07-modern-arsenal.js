// 07-modern-arsenal.js — 已有实际模型的现代武器，经典目录保持原样。
Object.assign(WEAPONS, {
  bren3: {
    id:'bren3',slot:1,name:'CZ BREN 3',tag:'BREN 3',auto:true,
    dmg:29,headMul:3.4,rate:.095,range:180,mag:30,reserve:90,reload:2.55,
    spread:.0048,spreadMove:.033,spreadAds:.0015,recoil:.0069,recoilYaw:.0035,
    handling:{adsIn:13.2,adsOut:18,recover:10.2,recoverDelay:.055,maxPitch:.032,yawPattern:[.08,.14,.22,.3,-.14,-.28,-.2,-.12]},
    scope:0,moveScale:1,sound:'bren3',tracer:[1,.79,.44],
    view:[.25,-.255,-.57],sightY:.205,vmScale:.79,vmYaw:-.1,vmRoll:.025,
  },
  apc9: {
    id:'apc9',slot:1,name:'B&T APC9 PRO',tag:'APC9 PRO',auto:true,
    dmg:23,headMul:3,rate:.070,range:75,mag:30,reserve:120,reload:2.05,
    spread:.0056,spreadMove:.022,spreadAds:.0023,recoil:.0046,recoilYaw:.0026,
    handling:{adsIn:17.5,adsOut:22,recover:12.5,recoverDelay:.04,maxPitch:.021,yawPattern:[-.06,-.12,-.18,.1,.18,.08]},
    scope:0,moveScale:1.04,sound:'apc9',tracer:[1,.77,.41],
    view:[.24,-.245,-.52],sightY:.212,vmScale:.87,vmYaw:-.11,vmRoll:.025,
  },
  g28: {
    id:'g28',slot:1,name:'HK G28',tag:'G28',auto:false,
    dmg:54,headMul:2,rate:.27,range:200,mag:20,reserve:60,reload:3,
    spread:.013,spreadMove:.04,spreadAds:.0009,recoil:.018,recoilYaw:.0043,
    handling:{adsIn:10,adsOut:15,recover:8.2,recoverDelay:.075,maxPitch:.052,yawPattern:[.1,.18,-.12,-.2]},
    scope:32,scoped:true,moveScale:.93,sound:'g28',tracer:[1,.83,.48],loud:1.1,
    view:[.255,-.27,-.6],sightY:.245,vmScale:.74,vmYaw:-.095,vmRoll:.025,
  },
  beretta1301: {
    id:'beretta1301',slot:1,name:'1301 Tactical Mod.2',tag:'1301 MOD.2',auto:false,
    dmg:13,headMul:1.2,pellets:8,rate:.42,range:32,mag:8,reserve:32,reload:4.91,
    reloadMode:'shell',reloadStart:.45,reloadInsert:.52,reloadEnd:.30,
    falloffStart:6,falloffEnd:24,falloffMin:.15,
    spread:.045,spreadMove:.025,spreadAds:.035,recoil:.024,recoilYaw:.005,
    handling:{adsIn:11.5,adsOut:16,recover:8.5,recoverDelay:.075,maxPitch:.058,yawPattern:[.12,-.16,.18,-.12]},
    scope:0,moveScale:.98,sound:'beretta1301',tracer:[1,.78,.4],loud:1.3,
    view:[.245,-.255,-.58],sightY:.194,vmScale:.78,vmYaw:-.095,vmRoll:.025,
  },
  evolys: {
    id:'evolys',slot:1,name:'FN EVOLYS',tag:'EVOLYS',auto:true,
    dmg:28,headMul:3.2,rate:.095,range:180,mag:80,reserve:160,reload:4.8,reloadMode:'belt',
    spread:.006,spreadMove:.052,spreadAds:.0018,recoil:.0081,recoilYaw:.0045,
    handling:{adsIn:8.5,adsOut:13.5,recover:7.8,recoverDelay:.07,maxPitch:.04,yawPattern:[.1,.16,.22,.32,.18,-.18,-.32,-.24]},
    scope:0,moveScale:.85,sound:'evolys',tracer:[1,.81,.42],loud:1.3,
    view:[.26,-.275,-.62],sightY:.232,vmScale:.77,vmYaw:-.1,vmRoll:.025,
  },
  mrad: {
    id:'mrad',slot:1,name:'Barrett MRAD',tag:'MRAD',auto:false,bolt:1.05,
    dmg:95,headMul:2.4,rate:.8,range:220,mag:10,reserve:40,reload:2.8,
    spread:.044,spreadMove:.06,spreadAds:.00045,recoil:.055,recoilYaw:.0075,
    handling:{adsIn:8.8,adsOut:14,recover:7,recoverDelay:.075,maxPitch:.1,yawPattern:[.1,-.08,.14,-.12]},
    scope:24,scoped:true,moveScale:.90,sound:'mrad',tracer:[1,.87,.57],loud:1.45,
    view:[.255,-.27,-.62],sightY:.256,vmScale:.73,vmYaw:-.1,vmRoll:.025,
  },
});
SHOP.push({page:'modern',key:'1',id:'bren3',name:'CZ BREN 3',price:3100,kind:'weapon',desc:'均衡现代步枪 · 30发 · 开放瞄具'});
SHOP.push(
  {page:'modern',key:'2',id:'apc9',name:'B&T APC9 PRO',price:1700,kind:'weapon',desc:'紧凑近战 · 30发 · 轻快机动'},
  {page:'modern',key:'3',id:'g28',name:'HK G28',price:3900,kind:'weapon',desc:'半自动精确射手 · 20发 · 光学瞄准'},
  {page:'modern',key:'4',id:'beretta1301',name:'1301 Tactical Mod.2',price:2400,kind:'weapon',desc:'半自动霰弹 · 8发 · 逐发装填'}
);
SHOP.push(
  {page:'modern',key:'5',id:'evolys',name:'FN EVOLYS',price:4500,kind:'weapon',desc:'80发持续火力 · 弹链装填 · 重型'},
  {page:'modern',key:'6',id:'mrad',name:'Barrett MRAD',price:4200,kind:'weapon',desc:'精密栓动 · 10发 · 高倍瞄准'}
);
