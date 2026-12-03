(() => {
  if (typeof window === "undefined") return;
  "use strict";
  function seeded(text) {
    let seed = 2166136261;
    for (const ch of text) seed = Math.imul(seed ^ ch.charCodeAt(0),16777619);
    return () => {
      seed = Math.imul(seed,1664525) + 1013904223 | 0;
      return (seed >>> 0) / 4294967296;
    };
  }
  function mix(list, random) {
    const result = [...list];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random()*(i+1));
      [result[i],result[j]] = [result[j],result[i]];
    }
    return result;
  }
  const key = (r,c) => r+","+c;
  function crossLayout(order) {
    const cells = new Map(), entries = [];
    function cell(r,c) { return cells.get(key(r,c)); }
    function valid(w,r,c,dr,dc) {
      if (cell(r-dr,c-dc) || cell(r+dr*w.length,c+dc*w.length)) return 0;
      let crosses = 0;
      for (let i=0;i<w.length;i++) {
        const y=r+dr*i,x=c+dc*i, existing=cell(y,x);
        if (existing) {
          if (existing.letter!==w[i] || existing.dirs.has(dr)) return 0;
          crosses++;
        } else if (cell(y+dc,x+dr) || cell(y-dc,x-dr)) return 0;
      }
      return crosses;
    }
    function put(w,row,col,dr,dc) {
      entries.push({...w,row,col,dr,dc});
      for (let i=0;i<w.answer.length;i++) {
        const r=row+dr*i,c=col+dc*i, k=key(r,c);
        if (!cells.has(k)) cells.set(k,{r,c,letter:w.answer[i],dirs:new Set()});
        cells.get(k).dirs.add(dr);
      }
    }
    put(order[0],0,0,0,1);
    const remaining=order.slice(1);
    let added=true;
    while (added && remaining.length) {
      added=false;
      for (let j=0;j<remaining.length;j++) {
        const w=remaining[j]; let best=null;
        for (const p of cells.values()) {
          for (let i=0;i<w.answer.length;i++) {
            if (p.letter!==w.answer[i]) continue;
            for (const dr of [0,1]) {
              const dc=1-dr,r=p.r-dr*i,c=p.c-dc*i,crosses=valid(w.answer,r,c,dr,dc);
              if (!crosses) continue;
              const endR=r+dr*(w.answer.length-1),endC=c+dc*(w.answer.length-1);
              const values=[...cells.values()];
              const h=Math.max(endR,...values.map(v=>v.r))-Math.min(r,...values.map(v=>v.r))+1;
              const width=Math.max(endC,...values.map(v=>v.c))-Math.min(c,...values.map(v=>v.c))+1;
              if (h>19 || width>19) continue;
              const score=crosses*1000-h*width;
              if (!best || best.score<score) best={r,c,dr,dc,score};
            }
          }
        }
        if (best) {
          put(w,best.r,best.c,best.dr,best.dc);remaining.splice(j--,1);added=true;
        }
      }
    }
    const values=[...cells.values()], top=Math.min(...values.map(v=>v.r)), left=Math.min(...values.map(v=>v.c));
    const grid=Array.from({length:Math.max(...values.map(v=>v.r))-top+1},()=>Array(Math.max(...values.map(v=>v.c))-left+1).fill(""));
    for(const v of values) grid[v.r-top][v.c-left]=v.letter;
    const numbers={}; let n=0;
    for(const e of entries) {e.row-=top;e.col-=left;}
    entries.sort((a,b)=>a.row-b.row || a.col-b.col || a.dr-b.dr);
    for(const e of entries) {const k=key(e.row,e.col);e.number=numbers[k] ?? (numbers[k]=++n);}
    return {grid,entries,numbers};
  }
  function build(kind,words) {
    const empty={grid:[],entries:[],numbers:{}}, seen=new Set(), items=[];
    for(const word of Array.isArray(words)?words:[]) {
      const en=String(word?.en || "").trim(), ko=String(word?.ko || "").trim();
      if(!/^[A-Za-z]{2,16}$/.test(en) || !ko) continue;
      const answer=en.toUpperCase();
      if(seen.has(answer)) continue;
      seen.add(answer);items.push({en,ko,answer});
    }
    if(!items.length) return {...empty,error:"뜻이 있는 영어 단어(알파벳 2~16자)를 수업 준비에서 입력해 주세요."};
    const random=seeded(kind+"|"+items.map(w=>w.answer).join("|"));
    if(kind==="scramble") {
      const entries=items.filter(w=>new Set(w.answer).size>1).map((w,i)=>{
        let scrambled=mix(w.answer,random).join("");
        if(scrambled===w.answer) scrambled=w.answer.slice(1)+w.answer[0];
        return {...w,scramble:scrambled,number:i+1};
      });
      return entries.length ? {...empty,entries} : {...empty,error:"서로 다른 알파벳이 들어간 단어를 입력해 주세요."};
    }
    const selected=items.slice(0,12);
    if(kind==="crossword") {
      let best=null;
      for(let trial=0;trial<Math.min(12,selected.length*2);trial++) {
        const order=trial===0?[...selected].sort((a,b)=>b.answer.length-a.answer.length):mix(selected,random);
        const layout=crossLayout(order);
        if(!best || layout.entries.length>best.entries.length || (layout.entries.length===best.entries.length && layout.grid.length*layout.grid[0].length<best.grid.length*best.grid[0].length)) best=layout;
      }
      if(!best || best.entries.length<2) return {...empty,error:"서로 겹치는 알파벳이 있는 단어 두 개 이상을 입력해 주세요."};
      return best;
    }
    if(kind!=="search") return {...empty,error:"활동 종류를 확인해 주세요."};
    // A square at least as wide as the longest word and as tall as the word count
    // also permits a deterministic all-horizontal layout if a mixed layout fails.
    const size=Math.max(7,selected.length, ...selected.map(w=>w.answer.length));
    function searchLayout(horizontal) {
      const grid=Array.from({length:size},()=>Array(size).fill("")), entries=[];
      for (const [i,w] of selected.entries()) {
        let placement;
        if(horizontal) placement={row:i,col:0,dr:0,dc:1};
        else {
          const candidates=[];
          for(const [dr,dc] of [[0,1],[1,0],[1,1],[-1,1]]) for(let r=0;r<size;r++) for(let c=0;c<size;c++) {
            let overlaps=0, valid=true;
            for(let n=0;n<w.answer.length;n++) {
              const value=grid[r+dr*n]?.[c+dc*n];
              if(value===undefined || (value && value!==w.answer[n])) {valid=false;break;}
              if(value) overlaps++;
            }
            if(valid && overlaps<w.answer.length) candidates.push({row:r,col:c,dr,dc,rank:random()+overlaps*.24});
          }
          candidates.sort((a,b)=>b.rank-a.rank);placement=candidates[0];
        }
        if(!placement) return null;
        const {row,col,dr,dc}=placement;
        for(let n=0;n<w.answer.length;n++) grid[row+dr*n][col+dc*n]=w.answer[n];
        entries.push({...w,row,col,dr,dc,number:i+1});
      }
      for(const row of grid) for(let i=0;i<size;i++) if(!row[i]) row[i]=String.fromCharCode(65+Math.floor(random()*26));
      return {grid,entries,numbers:{}};
    }
    return searchLayout(false) || searchLayout(true);
  }
  window.DodamPuzzles={build};
})();
