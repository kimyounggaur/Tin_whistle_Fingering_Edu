// 올림표와 내림표. 글꼴에는 없는 글자라서 그림(index.html의 i-sharp, i-flat)으로 바꾸고, 화면 읽기 프로그램에는 '샤프', '플랫'으로 읽힌다
const MARK = { "♯": '<svg class="s" aria-hidden="true"><use href="#i-sharp"/></svg>', "♭": '<svg class="s f" aria-hidden="true"><use href="#i-flat"/></svg>' };
export const pretty = (t) => t.replace(/[♯♭]/g, (c) => MARK[c]);
export const say = (t) => t.replaceAll("♯", " 샤프").replaceAll("♭", " 플랫").replace(/([프랫])(\d)/g, "$1 $2");
