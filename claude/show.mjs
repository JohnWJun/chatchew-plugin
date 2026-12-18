// A standalone user request only. Never scan quoted text, a transcript, or assistant output.
export function wantsWindow(prompt) {
  if (typeof prompt !== 'string' || prompt.length > 100) return false;
  // 인사말만 앞에서 걷어 내고 나머지 문장 전체가 열기 요청인지 검사한다.
  const text = prompt.trim().normalize('NFKC')
    .replace(/^(?:안녕(?:하세요|하십니까)?|하이|hello|hi)[\s,.!?~]+/iu, '')
    .replace(/[.!?~]+$/u, '').trim();
  return /^(?:내\s*)?(?:챗츄|츄|chatchew)(?:를|의)?\s*(?:(?:캐릭터|모습|창|화면)(?:을|를)?\s*)?(?:좀\s*)?(?:(?:보여|열어|띄워)\s*(?:줘|주세요|줄래|줄래요)?|보고\s*싶(?:어|어요|다)|보기)$/iu.test(text)
    || /^(?:show|open)\s+(?:me\s+)?(?:my\s+)?(?:chatchew|chew)(?:\s+window)?$/iu.test(text);
}
