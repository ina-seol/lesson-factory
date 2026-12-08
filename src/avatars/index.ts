import {createAvatar} from '@dicebear/core';
import * as pixel from '@dicebear/pixel-art';
import * as adventurer from '@dicebear/adventurer';
import layers from './lpc-layers.json';
import credits from './lpc-credits.json';

export type AvatarStyle = 'rpg' | 'pixel' | 'adventurer';
export type AvatarSlot = 'skin' | 'hair' | 'hairColor' | 'face' | 'outfit' | 'headwear' | 'accessory' | 'background';
export type AvatarConfig = {version:1; seed:string; style:AvatarStyle; parts:Record<AvatarSlot,number>};
export const avatarStyles: {id:AvatarStyle;label:string}[] = [
  {id:'rpg', label:'도트 모험가 · 전신'}, {id:'pixel', label:'픽셀 아트 · 상반신'}, {id:'adventurer', label:'일러스트 · 얼굴'}
];
const bg = ['efe6db','dbe9f3','f8dfdc','e2e7f7','e6e7d0','e3d9ef','d2ebe1','faeec9','e4e3ef','dae8c8','f2deea','d4e8eb'];
const skin = ['f8dabe','f2c59d','e4af81','c8946d','af8060'];
const hairColor = ['392e3a','794a3e','ca8b41','bc634b','8e72bc','536f9b','ce7190','688a81'];
const cloth = ['497c96','eb8077','775d9c','56aaa4','c78146','d880a7','6f7799','638859','9270af','dba748'];
const hair = ['둥근 곱슬','앞머리 번','단발','짧은 곱슬','땋은 머리','삐친 앞머리','짧은 드레드','플랫톱','반묶음','긴 단발','양갈래','픽시 컷','뾰족 머리','가르마','긴 생머리','내추럴 컷'];
const top = ['멜빵','줄무늬 셔츠','카디건','폴로 셔츠','가죽 조끼','겨울 재킷','단추 티셔츠','브이넥','기본 티셔츠','짙은 티셔츠'];
const slotLabels:Record<AvatarSlot,string>={skin:'피부색',hair:'머리 모양',hairColor:'머리색',face:'표정',outfit:'옷',headwear:'머리 장식',accessory:'액세서리',background:'배경색'};
const slots = Object.keys(slotLabels) as AvatarSlot[];
const numbered=(s:string,n:number)=>Array.from({length:n},(_,i)=>s+' '+(i+1));
const rpgChoices:Record<AvatarSlot,string[]>={
  skin:['밝은 복숭아','복숭아','따뜻한 꿀색','구릿빛','깊은 갈색'],hair,
  hairColor:['흑갈색','밤색','금색','적갈색','보라','파랑','장밋빛','청록'],
  face:['화난 얼굴','볼그레','눈 감기','살짝 감기','위 보기','웃음','왼쪽 보기','오른쪽 보기','차분함','슬픔','수줍음','놀람'],
  outfit:[...top.map(s=>s+' · 바지'),...top.map(s=>s+' · 치마')],
  headwear:['없음','두건','중절모','왕관','티아라','실크해트','헤어밴드','요정 모자','별 마법사 모자','마법사 모자','항해 모자','삼각모','겨울 모자'],
  accessory:['없음','안경','반달 안경','두꺼운 뿔테','동글 안경','테 안경','선글라스','컬러 안경','마스크','귀걸이','단안경'],
  background:['모래','하늘','살구','연보라','올리브','라일락','민트','버터','안개','새싹','장미','물빛']
};
const styleChoices:Record<AvatarStyle,Record<AvatarSlot,string[]>>={
  rpg:rpgChoices,
  pixel:{...rpgChoices,hair:numbered('헤어',16),face:numbered('표정',12),outfit:numbered('상의',20),headwear:['없음',...numbered('모자',10)],accessory:['없음',...numbered('안경',10)]},
  adventurer:{...rpgChoices,hair:numbered('헤어',16),face:numbered('표정',12),outfit:[],headwear:[],accessory:['없음',...numbered('안경',5),...numbered('귀걸이',6)]}
};
function getOptions(style:AvatarStyle){
  return slots.filter(key=>styleChoices[style][key].length).map(key=>({key,label:slotLabels[key],choices:styleChoices[style][key]}));
}
const licenseUrls:Record<string,string>={'CC0':'https://creativecommons.org/publicdomain/zero/1.0/','CC-BY-SA 3.0':'https://creativecommons.org/licenses/by-sa/3.0/','CC-BY 3.0':'https://creativecommons.org/licenses/by/3.0/','CC-BY 4.0':'https://creativecommons.org/licenses/by/4.0/','OGA-BY 3.0':'https://static.opengameart.org/OGA-BY-3.0.txt'};
export const avatarCredits=[
  ...[pixel,adventurer].map(({meta})=>({title:meta.title!,author:meta.creator!,source:meta.source!,license:meta.license!.name,licenseUrl:meta.license!.url,changes:'DiceBear 9 · 원작 조합, 색상과 배경 선택'})),
  ...credits.map(c=>({title:'LPC · '+c.path,author:c.author,source:c.urls.find(u=>u.startsWith('https:'))||'https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator',license:c.license,licenseUrl:licenseUrls[c.license],changes:'정면 프레임 추출, 크기·색 조정 및 레이어 합성. '+c.notes}))
];
const cache = new Map<string,string>();
const visibility = (c:AvatarConfig)=>getOptions(c.style).map(o=>c.parts[o.key]%o.choices.length);
const signature = (c:AvatarConfig)=>c.style+':'+visibility(c).join('-');
function randomize(style:AvatarStyle,options:{previous?:AvatarConfig;locks?:AvatarSlot[];exclude?:AvatarConfig[]}={}):AvatarConfig{
  const used=new Set(options.exclude?.map(signature));
  const values=crypto.getRandomValues(new Uint32Array(4));
  const seed=Array.from(values,n=>n.toString(16).padStart(8,'0')).join('');
  const config:AvatarConfig={version:1,seed,style,parts:{skin:0,hair:0,hairColor:0,face:0,outfit:0,headwear:0,accessory:0,background:0}};
  const unlocked=getOptions(style).filter(o=>!options.previous||!options.locks?.includes(o.key));
  const counts=styleChoices[style];
  for(const key of slots)config.parts[key]=(options.previous?.parts[key]||0)%Math.max(1,counts[key].length);
  for(let attempt=0;attempt<64;attempt++){
    const roll=(n:number)=>crypto.getRandomValues(new Uint32Array(1))[0]%n;
    const pick=(pool:number[])=>pool[roll(pool.length)];
    const changeable=new Set(unlocked.map(o=>o.key));
    const set=(slot:AvatarSlot,value:number)=>{if(changeable.has(slot))config.parts[slot]=value;};
    for(const option of unlocked)set(option.key,roll(option.choices.length));
    // Match warm, cool and botanical accents to the outfit already on the character.
    const palettes=[
      {hair:[0,1,5,7],bg:[1,6,11]}, {hair:[0,1,3,6],bg:[2,7,10]},
      {hair:[0,2,4,5],bg:[3,5,8]}, {hair:[0,1,2,7],bg:[4,6,9]}
    ];
    const family=[0,1,2,3,1,1,0,3,2,3][config.parts.outfit%10];
    const palette=palettes[family];
    set('hairColor',pick(palette.hair));
    set('background',pick(palette.bg));
    if(style==='rpg'){
      set('face',pick([1,1,2,3,4,5,5,5,6,7,8,10,10,11]));
      set('headwear',roll(100)<62?0:pick([[2,6,10,11],[3,4,6,12],[4,5,8,9],[1,6,7,12]][family]));
      set('accessory',roll(100)<(config.parts.headwear?88:60)?0:pick([1,2,4,5,9,9,10]));
    }else{
      if(roll(100)<65)set('headwear',0);
      if(roll(100)<70)set('accessory',0);
    }
    if(!used.has(signature(config)))return config;
  }
  // Find an available combination deterministically even for a nearly filled locked selection.
  for(let tries=0;tries<=used.size;tries++){
    for(const o of unlocked){config.parts[o.key]=(config.parts[o.key]+1)%o.choices.length;if(config.parts[o.key]!==0)break;}
    if(!used.has(signature(config)))break;
  }
  return config;
}
function restore(value:unknown):AvatarConfig|null{
  try{
    const v=typeof value==='string'?JSON.parse(value):value;
    if(!v||v.version!==1||typeof v.seed!=='string'||!v.seed.length||v.seed.length>128||!avatarStyles.some(s=>s.id===v.style)||!v.parts)return null;
    const style=v.style as AvatarStyle;
    const parts={} as AvatarConfig['parts'];
    for(const key of slots){
      const n=v.parts[key];if(!Number.isSafeInteger(n)||n<0||n>255)return null;
      parts[key]=n%Math.max(1,styleChoices[style][key].length);
    }
    return {version:1,style,seed:v.seed,parts};
  }catch{return null;}
}
function customize(c:AvatarConfig,key:AvatarSlot,index:number):AvatarConfig{
  if(!Number.isInteger(index)||index<0||index>=styleChoices[c.style][key].length)return c;
  return {...c,parts:{...c.parts,[key]:index}};
}
function render(c:AvatarConfig):string {
  const key=signature(c);const cached=cache.get(key); if(cached)return cached;
  const p=c.parts;
  let url:string;
  if(c.style==='rpg'){
    const ordered=[layers.base[p.skin],layers.outfit[p.outfit],layers.face[p.face][p.skin],layers.hair[p.hair][p.hairColor],layers.headwear[p.headwear-1],layers.accessory[p.accessory-1]];
    const imgs=ordered.filter(Boolean).map(png=>'<image width="64" height="64" href="data:image/png;base64,'+png+'"/>').join('');
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 7 55 57" shape-rendering="crispEdges" style="image-rendering:pixelated"><rect x="0" y="0" width="64" height="70" fill="#'+bg[p.background]+'"/>'+imgs+'</svg>';
    url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  }else{
    const variant=(n:number,prefix='variant')=>prefix+String(n+1).padStart(2,'0');
    const common={seed:key,backgroundColor:[bg[p.background]],skinColor:[skin[p.skin]],hairColor:[hairColor[p.hairColor]],hair:[variant(p.hair%8,p.hair<8?'short':'long')],hairProbability:100};
    if(c.style==='pixel'){
      url=createAvatar(pixel,{...common,hair:common.hair as pixel.Options['hair'],clothing:[variant(p.outfit)] as pixel.Options['clothing'],clothingColor:[cloth[p.outfit%10]],eyes:[variant(p.face)] as pixel.Options['eyes'],mouth:[variant(p.face,'happy')] as pixel.Options['mouth'],hatProbability:p.headwear?100:0,hat:[variant(Math.max(0,p.headwear-1))] as pixel.Options['hat'],hatColor:[cloth[Math.max(0,p.headwear-1)%10]],glassesProbability:p.accessory?100:0,glasses:[variant((p.accessory+6)%7,p.accessory<=7?'light':'dark')] as pixel.Options['glasses'],beardProbability:0,accessoriesProbability:0,eyesColor:['493a43'],glassesColor:['45384b']}).toDataUri();
    }else{
      url=createAvatar(adventurer,{...common,hair:(p.hair<8?common.hair:[['long02','long03','long07','long08','long09','long10','long11','long12'][p.hair-8]]) as adventurer.Options['hair'],eyes:[variant(p.face)] as adventurer.Options['eyes'],mouth:[variant(p.face)] as adventurer.Options['mouth'],eyebrows:[variant(p.face%10)] as adventurer.Options['eyebrows'],featuresProbability:0,earringsProbability:p.accessory>5?100:0,earrings:[variant(Math.max(0,p.accessory-6))] as adventurer.Options['earrings'],glassesProbability:p.accessory>0&&p.accessory<=5?100:0,glasses:[variant(Math.max(0,(p.accessory-1)%5))] as adventurer.Options['glasses']}).toDataUri();
    }
  }
  if(cache.size>=256)cache.delete(cache.keys().next().value!);
  cache.set(key,url);return url;
}
export const avatarProvider={randomize,render,customize,getOptions,serialize:(c:AvatarConfig)=>JSON.stringify(c),restore};
