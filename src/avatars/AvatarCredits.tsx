import {avatarCredits} from './index';
import credits from './lpc-credits.json';

function saveCredits(){
  const snapshot={
    project:'도담 영어교실', sourceRevision:'86a3719ee4a7e2e9fb27c7c152e29a741d3e930a',
    source:'https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator',
    modifications:'LPC 정면 한 프레임을 추출해 크기·위치·색을 조정하고 레이어로 결합했습니다. 각 파생 레이어에는 원본의 선택 라이선스를 적용합니다.',
    dicebear:avatarCredits.slice(0,2), layers:credits
  };
  const href=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}));
  const anchor=document.createElement('a');anchor.href=href;anchor.download='dodam-avatar-credits.json';anchor.click();
  setTimeout(()=>URL.revokeObjectURL(href),1000);
}
export function AvatarCredits(){
  return <section className="editor-section"><h2>캐릭터 출처와 라이선스</h2>
    <p>전신 캐릭터는 Universal LPC의 아동 스프라이트와 의상·장식 레이어를 조합합니다. 픽셀 아트와 일러스트는 DiceBear를 기기 안에서 실행해 표시합니다.</p>
    <details><summary>스타일과 레이어별 작가 보기</summary>
      <p>전신 도트의 정면 프레임을 추출하고 크기·위치·색을 조정했습니다. 각 파생 레이어에 아래 라이선스가 적용됩니다.</p>
      <ul style={{maxHeight:'22rem',overflow:'auto',overflowWrap:'anywhere',lineHeight:1.6}}>
        {avatarCredits.map(c=><li key={c.title}><a href={c.source} target="_blank" rel="noreferrer">{c.title}</a> · {c.author} · <a href={c.licenseUrl} target="_blank" rel="noreferrer">{c.license}</a></li>)}
      </ul>
      <button type="button" className="btn" onClick={saveCredits}>전체 출처 파일 저장</button>
    </details>
  </section>;
}
