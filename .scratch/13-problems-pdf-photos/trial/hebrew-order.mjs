// Trial of the Hebrew line order of spec 13 § 4.1: visual(text) gives the characters of a right-to-left line from left to right, brackets mirrored. Not used by the app.
// Equal to the browser's own order on the lines of LINES (2026-12-26, Chromium): the expected order for tests is taken from a browser, by the place of every character.
export const LINES = ['נוסף: 19.12.2026 (5 ימים)', 'נוסף: 19.12.2026, לפני 5 ימים', 'לטיפול: חשמלאי, משה 050-123-4567', 'כבל cat7 פגום', 'כבל 6005 חסר 12 מטר', 'FA/D-03 · דלת', 'דלת FA/D-03.1 · 2', '1A-C154 · מצלמה', 'חדר FA-03', 'חדר FA-23 / FA-24', 'מגנט 3', 'מגנט (PoE) חדש',
  'נקודה (FA/D-03) בקומה 2', 'בקר FC/B05-06 (2 כבלים)', 'תקלות פתוחות: 29', 'עודכן: 26.12.2026 09:41', 'אין מתח 12V', 'חסר 50%', 'Solar(61) קומה 0', 'RJ45 (T568B) פגום', '(FA-03)', 'גובה 1.20 מ׳, רוחב 90 ס"מ', '2 × 6005', '1-6 קצר', 'א-ב 3+4', 'FA/D-03, FA/D-04 ועוד 2', 'דלת 12 13 14', 'a (ב) c', 'PTZ 5 ליד 6', 'קומה -1', 'טל. *2700', 'שלב 1/2', '12:30-14:00 היום'];
const HE=/[\u0590-\u05FF\uFB1D-\uFB4F]/, DIG=/\d/, LET=/[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u0400-\u04FF]/, TERM=/[#$%\u20aa\u20ac\u00b0]/;
export const MARKS=/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g; export const isHe=(c)=>HE.test(c);
const OPEN={'(':')','[':']','<':'>'}, CLOSE={')':'(',']':'[','>':'<'}, MIR={...OPEN,...CLOSE};
export function visual(s){ const c=[...String(s).replace(MARKS,'')]; const n=c.length; const t=c.map(x=>HE.test(x)?'R':DIG.test(x)?'N':LET.test(x)?'L':'?');
  for(let i=1;i<n-1;i++) if(t[i]==='?'&&/[.,:\/+\-]/.test(c[i])&&t[i-1]==='N'&&t[i+1]==='N') t[i]='N';
  for(let i=0;i<n;i++) if(t[i]==='?'&&TERM.test(c[i])){ let j=i; while(j<n&&t[j]==='?'&&TERM.test(c[j]))j++; if((i>0&&t[i-1]==='N')||(j<n&&t[j]==='N')) for(let k=i;k<j;k++)t[k]='N'; }
  let last='R'; for(let i=0;i<n;i++){ if(t[i]==='R'||t[i]==='L')last=t[i]; else if(t[i]==='N'&&last==='L')t[i]='L'; }
  const side=(x)=>x==='L'?'L':'R'; const st=[],pairs=[]; for(let i=0;i<n;i++) if(t[i]==='?'){ if(OPEN[c[i]])st.push(i); else if(CLOSE[c[i]]){ for(let k=st.length-1;k>=0;k--) if(c[st[k]]===CLOSE[c[i]]){pairs.push([st[k],i]);st.length=k;break;} } } pairs.sort((a,b)=>a[0]-b[0]);
  for(const[a,b]of pairs){ let r=false,l=false; for(let i=a+1;i<b;i++){ if(t[i]==='L')l=true; else if(t[i]==='R'||t[i]==='N')r=true; } if(r) t[a]=t[b]='R'; else if(l){ let p='R'; for(let i=a-1;i>=0;i--) if(t[i]!=='?'){p=side(t[i]);break;} t[a]=t[b]=p; } }
  for(let i=0;i<n;i++) if(t[i]==='?'){ let j=i; while(j<n&&t[j]==='?')j++; const a=i?side(t[i-1]):'R', b=j<n?side(t[j]):'R'; for(let k=i;k<j;k++)t[k]=a==='L'&&b==='L'?'L':'R'; i=j-1; }
  const runs=[]; for(let i=0;i<n;i++){const l=t[i]==='R';const r=runs[runs.length-1]; if(r&&r.l===l)r.c.push(c[i]); else runs.push({l,c:[c[i]]});} return runs.reverse().flatMap(r=>r.l?r.c.reverse().map(x=>MIR[x]||x):r.c); }
