// 텍스트는 이 함수 안에서만 처리한다. 반환되는 분류 항목은 고정된 열거형이다.
const hints = {
  cause: /이유|원인|병목|진단|추적|왜\s*(그|이|안|생)|\b(cause|reason|bottleneck|diagnos|trace)/u,
  research: /조사|출처|논문|검색|근거|자료\s*찾|수집|리서치|반례|증거|\b(research|evidence|sources?|search|citation)/u,
  comparison: /비교|대조|차이|평가|장단점|대안|우선순위|견적|타당|비용|\b(compar|difference|evaluate|tradeoff)/u,
  analysis: /분석|계산|예측|통계|전환율|이탈률|집계|코호트|가설|표본|평균|추정|분포|추이|비율|신뢰구간|\b(analy|calculat|estimate|median|cohort|forecast)/u,
  review: /검토|검증|검산|확인해|점검|리뷰|감사\s*로그|재현|증명|\b(review|audit|validat|verif|reproduce)/u,
  explanation: /설명|이해|정리해|해석|가르쳐|의미|배경|요약|번역|원리|문서화|분류|표로|보고서|추출|\b(explain|summari|translat|describe|document)/u,
  engineering: /구현|개발|코드\s*짜|구축|추가해|기능\s*추가|설치|세팅|설정해|도입|적용해|연동|데이터베이스|멱등|api\s*.{0,6}만들|\b(implement|install|integrate|build|code|develop|configur)/u,
  operations: /배포|연결|마이그레이션|롤백|자동화|운영|커밋|푸시|되돌리|복구|실행|테스트|\b(deploy|rollback|release|automat|migrat|tests?)/u,
  repair: /오류|버그|고쳐|수정|고치|해결|실패|충돌|오타|재시도|디버|안\s*(돼|되|나와|나오)|문제.{0,6}잡|\b(fix|error|fail|bug|debug|retry|resolve)/u,
  revision: /최적화|개선|리팩토링|다듬|정리하고|줄이|줄여|바꿔|교체|최대한|끝까지|도전|다시\s*(해|만들)|\b(refactor|optimi|improve|revis|challenge)/u,
  dissatisfaction: /짜증|답답|멍청|바보|못\s*(해|한다|하네)|틀렸|틀리|싫|별로|아쉽|실망|화나|화가\s*나|마음에\s*안|무능|최악|잘못|아니잖|안\s*좋|형편없|엉뚱|불만|화내|아니야|꺼져|미친|😡|👎|\b(bad|wrong|hate|stupid|terrible|frustrat|disappoint)/u,
  ideas: /기획|상상|창의|제안해|아이디어|전략|콘셉트|컨셉|발상|구상|독창|네이밍|이름을?\s*지|브레인|\b(imagin|creative|brainstorm|concept|idea)/u,
  visual: /그려|그림|영상|포스터|캐릭터|마스코트|일러스트|아이콘|로고|이미지(?!\s*업로드)|애니메이션|콘티|시각화|\b(draw|picture|image|video|poster|artwork|logo)/u,
  layout: /디자인|화면.{0,8}(꾸며|설계)|시안|레이아웃|팔레트|색감|배색|목업|타이포|\b(layout|design|prototype)/u,
  writing: /카피|문구|대본|블로그|에세이|슬로건|메일.{0,10}(써|작성)|편지.{0,10}써|작곡|작사|제안서|초안|글을?\s*써|제목|\b(copywriting|draft|slogan|lyrics|script)/u,
  fiction: /세계관|이야기|결말|스토리(?!지)|동화|소설|반전|시를\s*|판타지|지어\s*줘|\b(story|stories|poem|fiction|fantasy)/u,
  empathy: /마음이\s*힘|위로|격려|공감|응원|토닥|지지해|힘내|안심|불안|속상|상처|힘들|고민|다독|부담을?\s*덜|\b(empath|encourag|comfort|reassur|supportive)/u,
  kindness: /배려|칭찬|친절|사과|미안|진심|다정|따뜻|부드럽|정중|감사\s*인사|상냥|존중|예의|\b(kind|gentle|polite|apolog|compassion)/u,
  appreciation: /고마|고맙|감사(?!\s*(로그|보고|위원))|덕분|수고|고생|잘\s*했|훌륭|정말\s*좋|좋아|좋네|최고|멋지|대단|완벽|사랑|행복|👍|🙏|😊|❤️|\b(thank|great|awesome|love|appreciat|happy|amazing)/u,
  question: /[?？]|왜|어떻게|무엇|뭐|어디|어떤|알려|궁금|언제|추천해|\b(how|why|what|which|who|when|where)\b/u,
  repeat: /다시|한번\s*더|한\s*번\s*더|\b(again|redo)\b/u,
  creation: /만들|만약|작성해|생성해|\b(make|creat|write)/u
}
export function normalize(text) {
  if(typeof text!=='string'||text.trimStart().startsWith('[ChatChew · GIF v1]'))return ''
  return text.slice(0,8192).normalize('NFKC').toLowerCase()
    .replace(/<pasted_content\b[^>]*>[\s\S]*?(?:<\/pasted_content>|$)/gi,' ')
    .replace(/```[\s\S]*?(?:```|$)|^\s*>.*$|`[^`\n]*`/gm,' ')
    .replace(/https?:\/\/\S+|(?<!\S)\S+@\S+\.\S+|\[image\s+#\d+\]/g,' ')
    .replace(/[\u200B-\u200D\uFEFF]/g,'').replace(/\s+/g,' ').trim()
}
export function observe(text){
  if(!text||/^[\/<]|츄|챗츄|경험치|먹이|스탯|열매|\b(?:chatchew|barim|get_pet|feed_pet|xp|pet)\b/u.test(text))return []
  if(!/[\p{Letter}\p{Number}\p{Extended_Pictographic}]/u.test(text))return []
  return Object.keys(hints).filter(k=>hints[k].test(text)).sort()
}
