/* Print views for the Dodam lesson workspace. All lesson text is escaped. */
(() => {
  if (typeof window === "undefined") return;
  'use strict';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
  const chunks = (values, length) => Array.from({length: Math.ceil(values.length / length)},
    (_, i) => values.slice(i * length, (i + 1) * length));
  const css = `<style>
    @page {size:A4 landscape;margin:8mm}
    .dodam-print,.dodam-print * {box-sizing:border-box}
    .dodam-print {color:#202731;font:11pt/1.45 "Malgun Gothic",Arial,sans-serif;text-align:left}
    .dodam-print h1,.dodam-print h2,.dodam-print p {margin:0;color:inherit;letter-spacing:normal}
    .dodam-print .dp-page {margin:0 auto 12px;background:white;width:min(100%,281mm);min-height:186mm;padding:2mm;break-after:page}
    .dodam-print .dp-page:last-child {break-after:auto}
    .dodam-print .dp-spread {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0}
    .dodam-print .dp-copy {min-width:0;padding:0 3.5mm}
    .dodam-print .dp-copy:first-child {border-right:1px dashed #899098}
    .dodam-print .dp-title {border:1px solid #32373a;padding:2mm 2.5mm}
    .dodam-print .dp-title h1 {font:bold 15pt/1.2 "Trebuchet MS","Malgun Gothic",sans-serif;overflow-wrap:anywhere;text-align:center}
    .dodam-print .dp-name {margin-top:2mm;text-align:right;font-size:8.5pt}
    .dodam-print h2 {margin:3.3mm 0 1.6mm;font:700 12pt/1.15 "Trebuchet MS","Malgun Gothic",sans-serif}
    .dodam-print .dp-wordgrid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3mm}
    .dodam-print .dp-row {display:grid;grid-template-columns:5mm minmax(0,1.4fr) minmax(0,1fr);align-items:center;gap:1.1mm;min-height:9mm;break-inside:avoid}
    .dodam-print .dp-express {grid-template-columns:5mm minmax(0,2.8fr) minmax(0,1fr)}
    .dodam-print .dp-trace {width:100%;height:8.5mm;display:block}
    .dodam-print .dp-index {width:4.8mm;height:4.8mm;display:grid;place-items:center;border:1px solid #444;border-radius:100%;font:8pt/1 Arial}
    .dodam-print .dp-meaning {font-size:8.5pt;overflow-wrap:anywhere;word-break:keep-all}
    .dodam-print .dp-grammar {border:1px solid #baafc8;padding:2.8mm 3mm;min-height:23mm;white-space:pre-line;font-size:10pt;overflow-wrap:anywhere;line-height:1.55}
    .dodam-print .dp-example {margin-top:1.2mm;font-family:"Trebuchet MS","Malgun Gothic",sans-serif}
    .dodam-print .dp-rule {display:block;border-bottom:1px solid #adb2bb;height:6.5mm}
    .dodam-print .dp-game header {border-bottom:2px solid #555;padding-bottom:2.5mm;margin-bottom:3.5mm}
    .dodam-print .dp-game h1 {font-size:18pt;overflow-wrap:anywhere}
    .dodam-print .dp-game p {margin-top:1mm;font-size:10pt}
    .dodam-print .dp-cards {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-block-start:1px dashed #777;border-inline-start:1px dashed #777}
    .dodam-print .dp-card {min-height:33mm;border-block-end:1px dashed #777;border-inline-end:1px dashed #777;display:grid;place-content:center;padding:3mm;text-align:center;overflow-wrap:anywhere;font:600 17pt/1.25 "Trebuchet MS","Malgun Gothic",sans-serif;break-inside:avoid}
    .dodam-print .dp-puzzle-body {display:flex;align-items:flex-start;gap:9mm}
    .dodam-print .dp-puzzle-grid {border-collapse:collapse;table-layout:fixed;flex-shrink:0;font-family:Arial,sans-serif}
    .dodam-print .dp-puzzle-grid td {padding:0;width:var(--cell);height:var(--cell);position:relative;border:1px solid #404953;text-align:center;font-size:var(--letter);font-weight:600}
    .dodam-print .dp-puzzle-grid td.dp-void {border:0}
    .dodam-print .dp-puzzle-grid .dp-num {position:absolute;top:0;left:.45mm;font-size:6.5pt;line-height:1.1}
    .dodam-print .dp-clues {min-width:0;flex:1}
    .dodam-print .dp-clues h2 {margin-top:0}
    .dodam-print .dp-clues ul {list-style:none;padding:0;margin:0 0 3mm}
    .dodam-print .dp-clues li {margin:.6mm 0;overflow-wrap:anywhere}
    .dodam-print .dp-scramble {display:grid;grid-template-columns:1fr 1fr;gap:3mm 7mm}
    .dodam-print .dp-scramble section {padding:3mm;border:1px solid #9aa2a8;break-inside:avoid}
    .dodam-print .dp-jumble {display:block;margin:1mm 0;font:600 17pt/1.3 "Courier New",monospace;letter-spacing:1mm;overflow-wrap:anywhere}
    .dodam-print .dp-solution {display:block;border-bottom:1px solid #707880;height:8mm}
    @media print {.dodam-print .dp-page {width:100%;min-height:0;margin:0;padding:0}.dodam-print {-webkit-print-color-adjust:exact;print-color-adjust:exact}}
  </style>`;

  function trace(text, wide) {
    const width = wide ? 360 : 130;
    const letterWidth = Array.from(text).reduce((n, c) => n + (/[ijlI.,' ]/.test(c) ? 6 : /[MWmw]/.test(c) ? 19 : 13), 0);
    const fit = letterWidth > width - 4 ? ' textLength="' + (width - 4) + '" lengthAdjust="spacingAndGlyphs"' : '';
    return '<svg class="dp-trace" viewBox="0 0 ' + width + ' 34" preserveAspectRatio="none" role="img" aria-label="' + escape(text) + '">' +
      [2, 12, 22, 32].map((y,i) => '<line x1="0" x2="' + width + '" y1="' + y + '" y2="' + y + '" stroke="' + (i===2?'#869cb3':'#b5b8ba') + '" stroke-width="0.8"' + (i===1?' stroke-dasharray="2,1"':'') + '/>').join('') +
      '<text x="2" y="22" font-family="Georgia,serif" font-size="23" fill="#aaa"' + fit + '>' + escape(text) + '</text></svg>';
  }
  function row(item, index, wide) {
    return '<div class="dp-row' + (wide ? ' dp-express' : '') + '"><span class="dp-index">' + (index+1) + '</span>' +
      trace(String(item.en || ''),wide) + '<span class="dp-meaning">' + (escape(item.ko) || '____________') + '</span></div>';
  }
  function portfolio(lesson) {
    const words = chunks(lesson.words || [],10);
    const expressions = chunks(lesson.expressions || [],4);
    const examples = chunks(lesson.examples || [],4);
    const grammar = String(lesson.grammar || '').trim();
    const grade = lesson.grade ? escape(String(lesson.grade).replace(/학년\s*$/,'')) : '____';
    const count = Math.max(1,words.length,expressions.length,examples.length);
    return Array.from({length:count},(_,page) => {
      const ws = words[page] || [], es = expressions[page] || [];
      const middle = Math.ceil(ws.length/2);
      const header = '<div class="dp-title"><h1>' + escape(lesson.title) + '</h1><p class="dp-name">' +
        grade + '학년 ____반 ____번　이름 __________________</p></div>';
      const vocab = ws.length || !page ? '<h2>1. New Words</h2><div class="dp-wordgrid">' +
        [ws.slice(0,middle),ws.slice(middle)].map((col,i) => '<div>' +
          col.map((word,j) => row(word,page*10+i*middle+j,false)).join('') + '</div>').join('') + '</div>' : '';
      const phrases = es.length || !page ? '<h2>2. Key Expressions</h2>' + es.map((ex,j) => row(ex,page*4+j,true)).join('') : '';
      const notes = (!page || examples[page]) ? '<h2>3. Grammar</h2><div class="dp-grammar">' +
        (!page ? escape(grammar) : '') + (examples[page] || []).map(ex => '<p class="dp-example">• ' + escape(ex) + '</p>').join('') +
        (!page && !grammar && !examples[page] ? '오늘 배운 표현의 규칙과 예문을 적어 보세요.<span class="dp-rule"></span><span class="dp-rule"></span>' : '') + '</div>' : '';
      const copy = '<section class="dp-copy">' + header + vocab + phrases + notes + '</section>';
      return '<article class="dp-page dp-spread">' + copy + copy + '</article>';
    }).join('');
  }
  function game(lesson) {
    const pairs = (lesson.words || []).filter(word => word.en && word.ko);
    if (!pairs.length) return '<p>영어 단어와 우리말 뜻을 입력하면 짝 맞추기 카드가 만들어집니다.</p>';
    return chunks(pairs,8).map((page,i) => {
      const cards = [...page.map(p => p.en), ...page.map(p => p.ko).reverse()];
      return '<article class="dp-page dp-game"><header><h1>' + escape(lesson.title) + ' · 단어 짝 맞추기</h1>' +
        '<p>점선을 따라 카드를 오려 섞고 뒤집어 놓으세요. 차례로 두 장씩 펼쳐 영어와 우리말 뜻이 맞으면 그 짝을 가져가세요.</p>' +
        '<p>이름 __________________　　카드 묶음 ' + (i+1) + '</p></header><div class="dp-cards">' +
        cards.map(text => '<div class="dp-card">' + escape(text) + '</div>').join('') + '</div></article>';
    }).join('');
  }
  const puzzleLabels = {
    crossword:['가로세로 낱말 퍼즐','번호와 방향에 맞는 우리말 힌트를 읽고 빈칸에 영어 철자를 한 글자씩 쓰세요.'],
    scramble:['철자 섞기','우리말 뜻을 보고 뒤섞인 영어 철자를 바르게 배열해 단어를 쓰세요.'],
    search:['숨은 단어 찾기','목록의 영어 단어를 격자에서 찾아 선으로 이으세요. 찾은 단어는 목록에 표시하세요.']
  };
  function puzzleGrid(puzzle, kind) {
    const width = Math.max(...puzzle.grid.map(r => r.length),1);
    const cell = Math.min(11, 154/width, 150/Math.max(1,puzzle.grid.length));
    const rows = puzzle.grid.map((row,r) => '<tr>' + row.map((letter,c) => {
      if (!letter) return '<td class="dp-void"></td>';
      const number = puzzle.numbers?.[r+','+c];
      const content = kind === 'search' ? escape(letter) : (number ? '<span class="dp-num">' + escape(number) + '</span>' : '');
      return '<td>' + content + '</td>';
    }).join('') + '</tr>').join('');
    return '<table class="dp-puzzle-grid" style="--cell:'+cell+'mm;--letter:'+Math.min(15,cell*1.65)+'pt;width:'+(cell*width)+'mm" aria-label="'+puzzleLabels[kind][0]+' 격자"><tbody>'+rows+'</tbody></table>';
  }
  function clues(kind, entries) {
    if (kind === 'search') return '<h2>찾을 단어</h2><ul>' +
      entries.map(e => '<li>□ <b>' + escape(e.en) + '</b>　' + escape(e.ko) + '</li>').join('') + '</ul>';
    return ['가로','세로'].map((label,index) => {
      const group = entries.filter(e => index === 0 ? e.dr === 0 : e.dr !== 0).sort((a,b)=>a.number-b.number);
      if (!group.length) return '';
      return '<h2>' + label + '</h2><ul>' + group.map(e =>
        '<li><b>' + escape(e.number) + '.</b> ' + escape(e.ko) + ' (' + escape(e.answer.length) + '글자)</li>').join('') + '</ul>';
    }).join('');
  }
  function printablePuzzle(kind,lesson) {
    const puzzle = window.DodamPuzzles.build(kind,lesson.words || []);
    const [title,directions] = puzzleLabels[kind];
    const header = '<header><h1>' + escape(lesson.title) + ' · ' + title + '</h1><p>' + directions +
      '</p><p>____학년 ____반　이름 __________________</p></header>';
    const page = html => '<article class="dp-page dp-game">' + header + html + '</article>';
    if (puzzle.error || !puzzle.entries.length) return page('<p>' + escape(puzzle.error || '수업 단어를 입력해 주세요.') + '</p>');
    if (kind === 'scramble') return chunks(puzzle.entries,8).map((entries,i) => page('<div class="dp-scramble">' +
      entries.map((e,j) => '<section><b>' + (i*8+j+1) + '.</b> ' + escape(e.ko) +
        '<span class="dp-jumble">' + escape(e.scramble) + '</span><span class="dp-solution"></span></section>').join('') + '</div>')).join('');
    return page('<div class="dp-puzzle-body">' + puzzleGrid(puzzle,kind) +
      '<div class="dp-clues">' + clues(kind,puzzle.entries) + '</div></div>');
  }
  window.renderPrint = (kind,lesson) => {
    const content = kind === 'game' ? game(lesson) : Object.hasOwn(puzzleLabels,kind) ? printablePuzzle(kind,lesson) : portfolio(lesson);
    return css + '<main class="dodam-print">' + content + '</main>';
  };
})();
