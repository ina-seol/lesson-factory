(() => {
  "use strict";
  if (typeof window === "undefined") return;
  const names = { flash: "단어 깜빡이", game: "단어 짝 맞추기", quiz: "4지선다 퀴즈", crossword:"십자말풀이", search:"숨은 단어 찾기", scramble:"철자 맞추기" };
  const modes = ["단어 익히기", "우리말 뜻 말하기", "영어 단어 말하기", "철자 맞히기"];
  const shuffle = list => {
    const result = [...list];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
  const btn = (action, label, options = "") =>
    `<button type="button" data-do="${action}" ${options}>${label}</button>`;
  const css = `
  .dd-board{position:fixed;inset:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;border:0;box-sizing:border-box;padding:clamp(12px,2.4vw,60px);overflow:auto;color:#1d283c;background:radial-gradient(ellipse at 0 0,#cde3ff,transparent 49%),radial-gradient(ellipse at 100% 100%,#dddaf5,transparent 48%),#f2f5fb;font:500 clamp(16px,1.15vw,36px)/1.5 'Escoredream',system-ui,sans-serif;overscroll-behavior:contain}
  .dd-board[open]{display:flex;flex-direction:column;gap:clamp(10px,1.5vh,32px)}
  .dd-board *{box-sizing:border-box}.dd-board button,.dd-board select{min-height:46px;padding:.55em 1em;border-radius:.85em;border:1px solid #c3d2e4;background:linear-gradient(#fff,#f0f5fc);color:#293a55;box-shadow:inset 0 1px white,0 2px 5px #3447670e;font:inherit;font-weight:650;cursor:pointer;touch-action:manipulation;white-space:normal}
  .dd-board button:disabled{cursor:default;opacity:.55}.dd-board button.primary,.dd-board button[aria-pressed=true]{background:linear-gradient(#2286ff,#0563dc);color:white;border-color:#0867de}.dd-board button:focus-visible,.dd-board select:focus-visible{outline:4px solid #1176df;outline-offset:2px}
  .dd-board .db-head,.dd-board .db-row{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:.7em}
  .dd-board .db-head{border-bottom:1px solid #b9cbe0;padding:0 0 .7em}.dd-board .db-head strong{display:block;font-size:clamp(22px,2vw,70px);line-height:1.25}.dd-board small{font-size:.88em;color:#536079}
  .dd-board .db-actions{display:flex;align-items:center;justify-content:center;gap:.45em;flex-wrap:wrap}.dd-board .db-host{flex:1;display:flex;flex-direction:column;gap:.8em;min-width:0}
  .dd-board .db-card{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.4em;text-align:center;background:linear-gradient(145deg,#fffffff5,#ffffffb8);box-shadow:0 16px 54px #273e6720,inset 0 1px #fff;border:1px solid #fff;border-radius:clamp(18px,2vw,60px);padding:clamp(18px,2.4vw,80px);min-width:0}
  .dd-board .db-word{margin:0;font-weight:800;line-height:1.16;font-size:clamp(42px,7.5vw,250px);letter-spacing:-.035em;overflow-wrap:anywhere;max-width:100%}
  .dd-board .db-answer{font-weight:650;font-size:clamp(26px,3.6vw,130px);color:#234f84;overflow-wrap:anywhere}
  .dd-board .db-symbol{font-size:clamp(50px,6vw,160px);line-height:1.15}.dd-board .db-image{object-fit:contain;max-width:45%;max-height:22vh}
  .dd-board .db-prompt{font-size:clamp(24px,3.35vw,125px);line-height:1.32;font-weight:750;overflow-wrap:anywhere;margin:.25em auto}
  .dd-board .db-pairs,.dd-board .db-choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));width:100%;gap:clamp(8px,1.05vw,32px)}
  .dd-board .db-pairs section{display:grid;gap:clamp(6px,.8vh,20px)}.dd-board .db-pairs button,.dd-board .db-choices button{font-size:clamp(21px,2.4vw,90px);overflow-wrap:anywhere;font-weight:700}
  .dd-board .db-choices button{text-align:left;display:flex;gap:.65em;align-items:center;min-height:clamp(80px,13vh,360px)}.dd-board .db-num{font-size:.7em;color:#3265a6;background:#deebfa;border-radius:50%;display:inline-grid;place-items:center;width:1.8em;height:1.8em;flex-shrink:0}
  .dd-board button.db-right{background:#dcf6e7;color:#11603b;opacity:1;border-color:#5dba89}.dd-board button.db-wrong{background:#ffe9e7;color:#85281b;opacity:1;border-color:#e09185}
  .dd-board .db-status{font-weight:650;font-size:clamp(18px,1.55vw,54px);margin:0;text-align:center}.dd-board .db-tools{justify-content:center}.dd-board .db-stat{font-variant-numeric:tabular-nums;font-weight:750;color:#31537d}
  @media(max-width:620px){.dd-board .db-choices{grid-template-columns:1fr}.dd-board .db-choices button{min-height:55px}.dd-board .db-head{align-items:flex-start}.dd-board .db-head button{padding:.45em .65em}.dd-board .db-card{padding:15px}.dd-board .db-actions{gap:.3em}.dd-board .db-word{font-size:clamp(36px,11vw,68px)}}
  `;
  function puzzleBoard(kind, lesson, host, info) {
    const puzzle = window.DodamPuzzles?.build(kind,lesson.words);
    if(!puzzle || puzzle.error) return info(puzzle?.error || "단어 퍼즐을 불러올 수 없어요.");
    const {grid,entries,numbers}=puzzle;
    const isSearch=kind==="search", isCross=kind==="crossword";
    const done=new Set(), ink=new Map(), used=new Set();
    let index=0, selectedCell=null, typed="", message="", finished=false;
    let searchCells=new Set();
    const cellKey=(r,c)=>r+","+c;
    const pathOf=e=>Array.from(e.answer,(_,i)=>cellKey(e.row+i*e.dr,e.col+i*e.dc));
    function nextUnsolved() {
      const next=entries.findIndex((_,i)=>!done.has(i));
      if(next!==-1) {index=next;typed="";used.clear();}
      else finished=true;
    }
    function check() {
      const e=entries[index];
      if(typed!==e.answer) { message="철자를 다시 확인해 보세요."; draw(); return; }
      done.add(index);
      if(isCross) pathOf(e).forEach((k,i)=>ink.set(k,e.answer[i]));
      message="맞았어요! "+e.en+" · "+e.ko;
      nextUnsolved();draw();
    }
    function draw() {
      const e=entries[index];
      const style=`<style>
        .dd-board .pz-layout{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(250px,.9fr);width:100%;gap:clamp(15px,2vw,70px);align-items:center}
        .dd-board .pz-grid{display:grid;align-self:center;justify-self:center;width:min(100%,72vh);gap:2px;background:#e0e8f3;padding:5px;border-radius:10px}
        .dd-board .pz-cell{position:relative;border:1px solid #afc3da;border-radius:3px;aspect-ratio:1;min-width:0;min-height:0;line-height:1;padding:0;display:grid;place-items:center;color:#263954;background:white;font-weight:800;font-family:system-ui,sans-serif}
        .dd-board .pz-cell small{font-size:clamp(8px,.75vw,24px);position:absolute;left:3%;top:2%;line-height:1;color:#42526b}.dd-board .pz-blank{background:#c3d0e1;aspect-ratio:1;border-radius:2px}
        .dd-board .pz-active{background:#d6e9ff;box-shadow:inset 0 0 0 2px #0780fa}.dd-board .pz-found{background:#cff2dc;color:#195d37}
        .dd-board .pz-panel{display:flex;flex-direction:column;gap:.55em;min-width:0}.dd-board .pz-hints,.dd-board .pz-keys{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:.35em}.dd-board .pz-hints button,.dd-board .pz-hints span{font-size:clamp(16px,1.3vw,45px);padding:.35em .6em}
        .dd-board .pz-key{font-size:clamp(23px,3vw,96px);min-width:1.7em;padding:.2em .4em}
        .dd-board .pz-entry{font:750 clamp(24px,3vw,100px)/1.3 system-ui,sans-serif;min-width:0;width:100%;text-align:center;letter-spacing:.08em;color:#123f79;border:1px solid #abc0d9;border-radius:12px;padding:.25em;background:#f7faff}
        .dd-board .pz-token{font-size:clamp(18px,1.75vw,60px);font-weight:700;border-radius:.5em;background:#edf2fa;padding:.2em .55em}.dd-board .pz-token.found{background:#d5f2de;color:#24583a}
        @media(max-width:820px){.dd-board .pz-layout{grid-template-columns:1fr}.dd-board .pz-grid{width:min(100%,52vh)}}
      </style>`;
      if(finished) {
        host.innerHTML=style+`<div class="db-card"><p class="db-prompt">${entries.length}개 단어를 모두 완성했어요!</p><div class="db-actions">${btn("pz-reset","다시 하기",'class="primary"')}${btn("award","포인트 지급")}${btn("close","수업으로 돌아가기")}</div></div>`;
        return;
      }
      const currentPath=isCross?pathOf(e):[];
      let gridView="";
      if(isCross || isSearch) {
        const cols=grid[0].length;
        const tiles=grid.map((row,r)=>row.map((letter,c)=>{
          const k=cellKey(r,c);
          if(!letter) return '<span class="pz-blank"></span>';
          const cellText=isSearch?letter:(ink.get(k)||"");
          const found=searchCells.has(k)||ink.has(k),active=selectedCell===k || currentPath.includes(k);
          return btn("pz-cell",`${isCross && numbers[k] ? "<small>"+numbers[k]+"</small>" : ""}${esc(cellText)}`,`data-cell="${k}" aria-label="${r+1}행 ${c+1}열 ${esc(cellText)}" class="pz-cell ${found?"pz-found":""} ${active?"pz-active":""}"`);
        }).join("")).join("");
        gridView=`<div class="pz-grid" style="grid-template-columns:repeat(${cols},minmax(0,1fr));font-size:clamp(14px,${45/cols}vw,90px)">${tiles}</div>`;
      }
      let controls="";
      if(isSearch) {
        controls=`<p class="db-prompt">숨은 영어 단어를 찾으세요.</p><p>단어의 첫 글자와 마지막 글자를 차례로 누르세요.</p><div class="pz-hints">${entries.map((v,i)=>`<span class="pz-token ${done.has(i)?"found":""}">${done.has(i)?"✓ ":""}${esc(v.en)} · ${esc(v.ko)}</span>`).join("")}</div>`;
      } else if(isCross) {
        controls=`<div class="pz-hints">${entries.map((v,i)=>btn("pz-clue",esc(v.number+(v.dr?" 세로":" 가로")),`data-index="${i}" ${done.has(i)?"disabled class=db-right":""} aria-pressed="${i===index}"`)).join("")}</div>
          <label class="db-prompt" for="dd-pz-input">${e.number} ${e.dr?"세로":"가로"} · ${esc(e.ko)}</label>
          <input type="text" class="pz-entry" id="dd-pz-input" value="${esc(typed)}" placeholder="${e.answer.length}글자" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="${e.answer.length}">
          <div class="pz-keys">${btn("pz-submit","정답 확인",'class="primary"')}</div>`;
      } else {
        controls=`<p class="db-prompt">${esc(e.ko)}</p><p>알파벳을 눌러 영어 단어를 완성하세요.</p>
          <div class="pz-entry" aria-live="polite">${esc(typed.padEnd(e.answer.length,"_").split("").join(" "))}</div>
          <div class="pz-keys">${[...e.scramble].map((ch,i)=>btn("pz-letter",ch,`class="pz-key" data-index="${i}" ${used.has(i)?"disabled":""}`)).join("")}</div>
          <div class="pz-keys">${btn("pz-undo","한 글자 지우기",typed?"":"disabled")}${btn("pz-clear","모두 지우기",typed?"":"disabled")}${btn("pz-submit","정답 확인",`class="primary" ${typed.length!==e.answer.length?"disabled":""}`)}</div>`;
      }
      host.innerHTML=style+`<div class="db-row"><strong>${names[kind]}</strong><span class="db-stat">${done.size} / ${entries.length} 단어</span></div>
        <div class="db-card"><div class="${gridView?"pz-layout":"pz-panel"}">${gridView}<div class="pz-panel">${controls}<p class="db-status" role="status">${esc(message)}</p></div></div></div>`;
    }
    function onCell(k) {
      if(isCross) {
        const candidates=entries.map((_,i)=>i).filter(i=>!done.has(i) && pathOf(entries[i]).includes(k));
        if(!candidates.length) return;
        index=candidates[(candidates.indexOf(index)+1)%candidates.length];typed="";message="";draw();host.querySelector("input")?.focus();return;
      }
      if(!selectedCell) {selectedCell=k;message="이제 마지막 글자를 눌러 주세요.";draw();return;}
      if(k===selectedCell) {selectedCell=null;message="";draw();return;}
      const [r,c]=selectedCell.split(",").map(Number), [r2,c2]=k.split(",").map(Number);
      selectedCell=null;
      const deltaR=r2-r,deltaC=c2-c, dr=Math.sign(deltaR),dc=Math.sign(deltaC),len=Math.max(Math.abs(deltaR),Math.abs(deltaC))+1;
      let hit=-1, path=[];
      if(!deltaR || !deltaC || Math.abs(deltaR)===Math.abs(deltaC)) {
        path=Array.from({length:len},(_,i)=>cellKey(r+dr*i,c+dc*i));
        const value=Array.from({length:len},(_,i)=>grid[r+dr*i][c+dc*i]).join("");
        hit=entries.findIndex((v,i)=>!done.has(i) && (v.answer===value || v.answer===[...value].reverse().join("")));
      }
      if(hit!==-1) {
        done.add(hit);path.forEach(cell=>searchCells.add(cell));message="찾았어요! "+entries[hit].en+" · "+entries[hit].ko;
        if(done.size===entries.length) finished=true;
      } else message="목록에 남은 단어를 다시 찾아보세요.";
      draw();
    }
    host.addEventListener("input",event=>{
      if(event.target.id==="dd-pz-input"){ typed=event.target.value.toUpperCase().replace(/[^A-Z]/g,""); event.target.value=typed; }
    });
    host.addEventListener("keydown",event=>{
      if(event.target.id==="dd-pz-input" && event.key==="Enter" && !event.isComposing){event.preventDefault();check();}
    });
    host.addEventListener("click",event=>{
      const b=event.target.closest("[data-do]"); if(!b || b.disabled) return;
      switch(b.dataset.do) {
        case "pz-reset": done.clear();used.clear();ink.clear();searchCells.clear();index=0;selectedCell=null;typed=message="";finished=false;draw();break;
        case "pz-letter": {const i=Number(b.dataset.index);used.add(i);typed+=entries[index].scramble[i];message="";draw();break;}
        case "pz-undo": used.delete([...used].at(-1));typed=typed.slice(0,-1);message="";draw();break;
        case "pz-clear": used.clear();typed=message="";draw();break;
        case "pz-submit": check();break;
        case "pz-cell": onCell(b.dataset.cell);break;
        case "pz-clue": index=Number(b.dataset.index);typed=message="";draw();host.querySelector("input")?.focus();break;
      }
    });
    draw();
  }

  let activeClose;
  window.openBoard = function openBoard(kind, lesson = {}) {
    if (!names[kind]) return;
    activeClose?.();
    const words = (Array.isArray(lesson.words) ? lesson.words : []).filter(w => w && w.en).map(w => ({
      ...w, en: String(w.en).trim(), ko: String(w.ko || "").trim()
    })).filter(w => w.en);
    const questions = (Array.isArray(lesson.quiz) ? lesson.quiz : []).filter(q =>
      q && q.question && q.choices?.length === 4 && new Set(q.choices.map(c => String(c).trim())).size === 4 &&
      q.choices.every(c => String(c ?? "").trim()) && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4
    );
    const dlg = document.createElement("dialog");
    dlg.className = "dd-board";
    dlg.setAttribute("aria-label", names[kind]);
    dlg.innerHTML = `<style>${css}</style><div class="db-head"><div><small>${esc(lesson.title)}</small><strong>${names[kind]}</strong></div><div class="db-actions">${document.fullscreenEnabled ? btn("full","전체 화면") : ""}${btn("award","포인트 지급")}${btn("close","수업으로 돌아가기")}</div></div><div class="db-host"></div>`;
    document.body.append(dlg);
    const previousFocus = document.activeElement;
    const host = dlg.querySelector(".db-host");
    let enteredFullscreen = false;
    let timer, auto = false, delay = 2500, index = 0, mode = 0, revealed = false, scrambled = "";
    let flashWords = words;
    let pack = [], round = 0, left = [], right = [], pending = null, status = "", matched = new Set();
    let wrong = new Set(), solved = false, score = 0, completed = false;
    function stop() {
      clearTimeout(timer);
      auto = false;
    }
    function cleanup() {
      stop();
      window.removeEventListener("hashchange", close);
      if (enteredFullscreen && document.fullscreenElement === document.documentElement) document.exitFullscreen().catch(() => {});
      dlg.remove();
      if (activeClose === close) activeClose = null;
      if (previousFocus?.isConnected) previousFocus.focus();
    }
    function close() { if (dlg.open) dlg.close(); cleanup(); }
    activeClose = close;
    dlg.addEventListener("cancel", e => { e.preventDefault(); close(); });
    window.addEventListener("hashchange", close);
    dlg.showModal();

    function info(message) { host.innerHTML = `<div class="db-card"><p class="db-prompt">${esc(message)}</p></div>`; }
    function end(message, restart) {
      host.innerHTML = `<div class="db-card"><p class="db-prompt">${esc(message)}</p><div class="db-actions">${btn(restart,"다시 하기",'class="primary"')}${btn("close","수업으로 돌아가기")}</div></div>`;
    }
    function setFlashWord() {
      const value = flashWords[index]?.en || "";
      scrambled = value.split(/(\s+)/).map(part => {
        if (!/^[A-Za-z]{2,}$/.test(part)) return part;
        const result = shuffle([...part]).join("");
        return result === part ? part.slice(1) + part[0] : result;
      }).join("");
    }
    function flash() {
      if (!words.length) return info("수업 준비에서 영어 단어를 한 개 이상 입력해 주세요.");
      const w = flashWords[index];
      const hasMeaning = words.some(item => item.ko);
      const canReveal = mode === 0 ? !!w.ko : true;
      const prompt = [w.en, w.en, w.ko, scrambled][mode];
      const answer = mode <= 1 ? w.ko : w.en;
      let media = w.emoji ? `<span class="db-symbol" aria-hidden="true">${esc(w.emoji)}</span>` : "";
      if (/^(https?:\/\/|data:image\/(?:png|jpeg|webp|gif);base64,)/i.test(w.image || "")) media = `<img class="db-image" src="${esc(w.image)}" alt="">`;
      host.innerHTML = `<div class="db-row"><label>활동 <select data-mode>${modes.map((m,i) => `<option value="${i}" ${mode === i ? "selected" : ""} ${!hasMeaning && (i === 1 || i === 2) ? "disabled" : ""}>${i+1}. ${m}</option>`).join("")}</select></label><span class="db-stat">${index+1} / ${flashWords.length}</span></div>
        <div class="db-card">${media}<p class="db-word">${esc(prompt)}</p>${revealed && answer ? `<div class="db-answer">${esc(answer)}</div>` : ""}</div>
        <div class="db-actions">${btn("prev","이전", index === 0 ? "disabled" : "")}${canReveal ? btn("reveal",revealed ? "정답 가리기" : mode <= 1 ? "뜻 보기" : "단어 보기",'class="primary"') : ""}${btn("next", index === flashWords.length-1 ? "마치기" : "다음")}</div>
        <div class="db-actions db-tools"><label>전환 간격 <select data-delay>${[1500,2500,4000,6000].map(ms => `<option value="${ms}" ${ms === delay ? "selected" : ""}>${ms/1000}초</option>`).join("")}</select></label>${btn("auto", auto ? "자동 재생 멈춤" : "자동 재생",`aria-pressed="${auto}"`)}${window.speechSynthesis ? btn("speak","영어 듣기") : ""}</div>`;
    }
    function advance() {
      if (++index >= flashWords.length) {
        stop(); completed = true; end("단어 연습을 마쳤어요.", "flash-reset");
      } else { revealed = false; setFlashWord(); flash(); }
    }
    function schedule() {
      clearTimeout(timer);
      if (auto) timer = setTimeout(() => {
        if (!revealed && (mode > 0 || flashWords[index].ko)) { revealed = true; flash(); }
        else advance();
        schedule();
      }, delay);
    }
    function initFlash() {
      stop(); index = 0; completed = false; revealed = false;
      flashWords = mode === 1 || mode === 2 ? shuffle(words.filter(w => w.ko)) : [...words];
      setFlashWord(); flash();
    }
    function initGame() {
      round = 0; completed = false;
      const seenEn = new Set(), seenKo = new Set();
      pack = shuffle(words.filter(w => {
        const en = w.en.toLowerCase(), ko = w.ko.toLowerCase();
        if (!ko || seenEn.has(en) || seenKo.has(ko)) return false;
        seenEn.add(en); seenKo.add(ko); return true;
      }));
      if (pack.length < 2) return info("짝 맞추기에는 영어 단어와 우리말 뜻이 서로 다른 짝이 두 개 이상 필요해요.");
      startRound();
    }
    function startRound() {
      const count = Math.ceil(pack.length / 6);
      const group = pack.slice(Math.floor(round * pack.length / count), Math.floor((round+1)*pack.length/count));
      left = shuffle(group); right = shuffle(group);
      matched = new Set(); pending = null; status = "영어 단어와 그 뜻을 하나씩 눌러 짝을 지으세요."; game();
    }
    function game() {
      const finished = left.length === matched.size;
      const column = (list, side) => `<section aria-label="${side === "en" ? "영어" : "우리말"}">${list.map((w,i) => {
        const done = matched.has(w), selected = pending?.word === w && pending.side === side;
        return btn(`pair-${side}-${i}`,`${done ? "✓ " : ""}${esc(w[side])}`,`aria-pressed="${selected}" ${done ? 'class="db-right" disabled' : ''}`);
      }).join("")}</section>`;
      host.innerHTML = `<div class="db-row"><strong>${round+1} / ${Math.ceil(pack.length/6)} 라운드</strong><span class="db-stat">${matched.size} / ${left.length} 쌍</span></div>
        <div class="db-card"><p class="db-status" role="status">${esc(status)}</p><div class="db-pairs">${column(left,"en")}${column(right,"ko")}</div></div>
        ${finished ? `<div class="db-actions">${btn("round", round+1 === Math.ceil(pack.length/6) ? "결과 보기" : "다음 라운드",'class="primary"')}</div>` : ""}`;
    }
    function pair(side, i) {
      const word = (side === "en" ? left : right)[i];
      if (!word || matched.has(word)) return;
      if (!pending || pending.side === side) {
        pending = pending?.word === word && pending.side === side ? null : { word, side };
        status = pending ? (side === "en" ? "짝이 되는 우리말 뜻을 눌러 주세요." : "짝이 되는 영어 단어를 눌러 주세요.") : "영어 단어와 그 뜻을 하나씩 눌러 짝을 지으세요.";
      } else {
        if (pending.word === word) {
          matched.add(word); status = matched.size === left.length ? "모든 짝을 찾았어요!" : `맞았어요! ${word.en} · ${word.ko}`;
        } else status = "서로 다른 짝이에요. 다시 골라 보세요.";
        pending = null;
      }
      game();
    }
    function quiz() {
      if (!questions.length) return info("수업 준비에서 서로 다른 보기 네 개와 정답이 있는 문제를 만들어 주세요.");
      const q = questions[index];
      host.innerHTML = `<div class="db-row"><strong>문제 ${index+1} / ${questions.length}</strong><span class="db-stat">첫 시도 정답 ${score}</span></div>
        <div class="db-card"><h2 class="db-prompt">${esc(q.question)}</h2><div class="db-choices">${q.choices.map((c,i) => {
          const correct = solved && i === q.answer, miss = wrong.has(i);
          return btn("choice-"+i,`<span class="db-num">${i+1}</span><span>${esc(c)}${correct ? " ✓" : miss ? " ×" : ""}</span>`,`class="${correct ? "db-right" : miss ? "db-wrong" : ""}" ${solved || miss ? "disabled" : ""}`);
        }).join("")}</div></div><div class="db-actions"><p class="db-status" role="status">${solved ? "정답이에요!" : wrong.size ? "다른 보기를 골라 보세요." : "정답 하나를 선택하세요."}</p>${solved ? btn("quiz-next",index+1 === questions.length ? "결과 보기" : "다음 문제",'class="primary"') : ""}</div>`;
    }
    function choose(n) {
      if (solved || wrong.has(n)) return;
      if (n === questions[index].answer) { solved = true; if (!wrong.size) score++; }
      else wrong.add(n);
      quiz();
    }
    dlg.addEventListener("change", e => {
      if (e.target.matches("[data-mode]")) { mode = Number(e.target.value); initFlash(); }
      if (e.target.matches("[data-delay]")) { delay = Number(e.target.value); schedule(); }
    });
    dlg.addEventListener("click", e => {
      const b = e.target.closest("[data-do]"); if (!b || b.disabled) return;
      const a = b.dataset.do;
      if (a === "award") { window.dispatchEvent(new CustomEvent("dodam:award",{detail:{reason:names[kind]}})); return; }
      if (a === "close") return close();
      if (a === "full") {
        const toggle = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        toggle.then(() => { enteredFullscreen = !!document.fullscreenElement; b.textContent = enteredFullscreen ? "전체 화면 해제" : "전체 화면"; }).catch(() => { b.textContent = "전체 화면은 F11"; });
        return;
      }
      if (a.startsWith("pair-")) { const [,side,i] = a.split("-"); return pair(side,Number(i)); }
      if (a.startsWith("choice-")) return choose(Number(a.slice(7)));
      switch (a) {
        case "flash-reset": initFlash(); break;
        case "game-reset": initGame(); break;
        case "quiz-reset": index = 0; score = 0; completed = solved = false; wrong.clear(); quiz(); break;
        case "speak": {
          const speech = new SpeechSynthesisUtterance(flashWords[index].en);
          speech.lang = "en-US"; speech.rate = .83; speechSynthesis.cancel(); speechSynthesis.speak(speech); break;
        }
        case "prev": stop(); index = Math.max(0,index-1); revealed = false; setFlashWord(); flash(); break;
        case "next": stop(); advance(); break;
        case "reveal": stop(); revealed = !revealed; flash(); break;
        case "auto": auto = !auto; flash(); schedule(); break;
        case "round":
          if (++round < Math.ceil(pack.length/6)) startRound();
          else { completed = true; end(`${pack.length}쌍을 모두 찾았어요!`, "game-reset"); }
          break;
        case "quiz-next":
          if (++index === questions.length) { completed = true; end(`${questions.length}문제 중 ${score}문제를 한 번에 맞혔어요.`, "quiz-reset"); }
          else { wrong.clear(); solved = false; quiz(); }
          break;
      }
    });
    dlg.addEventListener("keydown", e => {
      if (e.target.tagName === "SELECT" || completed || e.ctrlKey || e.metaKey || e.altKey) return;
      if (kind === "quiz" && /^[1-4]$/.test(e.key)) host.querySelector(`[data-do="choice-${Number(e.key)-1}"]`)?.click();
      if (kind === "flash" && ["ArrowRight","ArrowLeft"].includes(e.key)) {
        e.preventDefault(); host.querySelector(`[data-do="${e.key === "ArrowRight" ? "next" : "prev"}"]`)?.click();
      }
    });
    if (kind === "flash") initFlash();
    if (kind === "game") initGame();
    if (kind === "quiz") quiz();
    if (["crossword","search","scramble"].includes(kind)) puzzleBoard(kind,lesson,host,info);
  };
})();


