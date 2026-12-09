export const LEVELS=[
 [0,'새싹 모험가','#347351'],[50,'초보 모험가','#32777a'],[100,'숙련 모험가','#3564a7'],[200,'용감한 기사','#6350a5'],
 [300,'엘리트 기사','#984b83'],[500,'마스터','#a34f28'],[800,'영웅','#994539'],[1000,'레전드','#856016']
] as const;
export function growth(points:number){
 let i=0;
 while(i+1<LEVELS.length&&points>=LEVELS[i+1][0])i++;
 const [floor,title,color]=LEVELS[i],next=LEVELS[i+1]?.[0];
 return {level:i+1,title,color,remaining:next?next-points:0,progress:next?(points-floor)/(next-floor):1};
}
