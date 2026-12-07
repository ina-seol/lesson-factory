type Student={id:string;name:string;number:number;points:number};
type Event={at:string;undone:boolean;changes:{studentId:string;before:number;after:number}[]};
export type Period='today'|'week'|'month'|'all';
export function periodStart(period:Period,now=new Date()){
 if(period==='all')return -Infinity;
 const time=new Date(now.getTime()+9*3600000);
 time.setUTCHours(0,0,0,0);
 if(period==='week')time.setUTCDate(time.getUTCDate()-(time.getUTCDay()+6)%7);
 if(period==='month')time.setUTCDate(1);
 return time.getTime()-9*3600000;
}
export function statistics(students:Student[],events:Event[],period:Period,now=new Date()){
 const earned=new Map<string,number>(),boundary=periodStart(period,now);
 let accumulated=0;
 for(const event of events){
  if(event.undone||Date.parse(event.at)<boundary)continue;
  for(const change of event.changes){
   const amount=Math.max(0,change.after-change.before);
   earned.set(change.studentId,(earned.get(change.studentId)||0)+amount);
   accumulated+=amount;
  }
 }
 const rows=students.map(student=>({...student,earned:earned.get(student.id)||0}));
 const balance=rows.reduce((n,s)=>n+s.points,0);
 return {rows,balance,accumulated,average:rows.length?balance/rows.length:0,max:rows.reduce((n,s)=>Math.max(n,s.points),0),min:rows.length?rows.reduce((n,s)=>Math.min(n,s.points),Infinity):0};
}
export function parseBreaks(text:string){
 const parts=text.trim().split(/[,，\s]+/);
 if(parts.length>30||parts.some(s=>!/^\d+$/.test(s)||!Number.isSafeInteger(+s)||+s<1))throw Error('1 이상의 정수를 쉼표로 구분해 30개까지 입력하세요.');
 return [...new Set(parts.map(Number))].sort((a,b)=>a-b);
}
export function csvText(table:(string|number)[][]){
 return '\uFEFF'+table.map(row=>row.map(v=>{
  const cell=typeof v==='string'&&/^\s*[=+@\-\t\r]/.test(v)?"'"+v:String(v);
  return '"'+cell.replaceAll('"','""')+'"';
 }).join(',')).join('\r\n');
}
