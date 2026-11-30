// Pembaca .xlsx / .csv sederhana (tanpa layanan luar)
(function(){
const xml = s => new DOMParser().parseFromString(s,'application/xml');
const tags = (n,t) => Array.from(n.getElementsByTagNameNS('*',t));
async function readXlsx(file){
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const text = async p => zip.file(p) ? zip.file(p).async('string') : null;
  const richText = n => tags(n,'t').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join('');
  const ss = await text('xl/sharedStrings.xml');
  const shared = ss ? tags(xml(ss),'si').map(richText) : [];
  // lembar pertama sesuai urutan di workbook
  let path='xl/worksheets/sheet1.xml';
  const wb=await text('xl/workbook.xml'), rels=await text('xl/_rels/workbook.xml.rels');
  if(wb&&rels){
    const first=tags(xml(wb),'sheet')[0];
    const id=first&&(first.getAttribute('r:id'));
    const rel=tags(xml(rels),'Relationship').find(r=>r.getAttribute('Id')===id);
    if(rel){const t=rel.getAttribute('Target');path=t.startsWith('/')?t.slice(1):'xl/'+t;}
  }
  const sheet=await text(path);
  if(!sheet) throw new Error('Lembar Excel tidak ditemukan');
  return tags(xml(sheet),'row').map(row=>{
    const out=[];
    tags(row,'c').forEach((c,i)=>{
      const ref=(c.getAttribute('r')||'').match(/^[A-Z]+/);
      const col=ref?[...ref[0]].reduce((a,ch)=>a*26+ch.charCodeAt(0)-64,0)-1:i;
      const type=c.getAttribute('t'), v=tags(c,'v')[0];
      out[col]= type==='s' ? shared[+v?.textContent]??'' : type==='inlineStr' ? richText(c) : v?.textContent??'';
    });
    return out;
  });
}
function readCsv(s){
  s=s.replace(/^﻿/,'');
  const head=s.split(/\r?\n/)[0], d=head.split(';').length>head.split(',').length?';':head.includes('\t')?'\t':',';
  const rows=[[]]; let cell='',q=false;
  for(let i=0;i<s.length;i++){const ch=s[i];
    if(q){ if(ch==='"'){ if(s[i+1]==='"'){cell+='"';i++;} else q=false; } else cell+=ch; }
    else if(ch==='"'&&!cell) q=true;
    else if(ch===d){rows.at(-1).push(cell);cell='';}
    else if(ch==='\n'){rows.at(-1).push(cell);cell='';rows.push([]);}
    else if(ch!=='\r') cell+=ch;
  }
  rows.at(-1).push(cell); return rows;
}
window.readTable = async f => /\.csv$/i.test(f.name) ? readCsv(await f.text()) : readXlsx(f);
})();
