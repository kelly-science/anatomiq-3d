/** Anatomy Lab 388 — locally generated, explicit PDF export, no external services.
 * Kinetica-style flow: prepare once, then Download / Save to Files / Share.
 */
const encoder=new TextEncoder();
const ascii=s=>String(s??'').normalize('NFKD')
  .replace(/[\u0300-\u036f]/g,'').replace(/[\u2013\u2014]/g,'-')
  .replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"')
  .replace(/[^\x20-\x7E]/g,'?').slice(0,240);
const pdfText=s=>ascii(s).replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
const col=(r,g,b)=>`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`;
function drawText(text,x,y,size=11,bold=false,color=[.15,.16,.19]){
  return `q\n${col(...color)}\nBT /${bold?'F2':'F1'} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${pdfText(text)}) Tj ET\nQ\n`;
}
function pageCommands(data,page,numberOfPages){
  const lines=[];
  const rect=(x,y,w,h,r,g,b)=>lines.push(`q\n${col(r,g,b)}\n${x} ${y} ${w} ${h} re f\nQ\n`);
  rect(0,0,612,792,.985,.985,.99);
  rect(0,705,612,87,.16,.16,.19);
  rect(0,703,612,3,.75,.66,.91);
  lines.push(drawText('AnatomIQ',42,753,12,true,[.78,.7,.95]));
  lines.push(drawText('MUSCLE BUILDER REPORT',42,723,23,true,[.98,.98,.99]));
  lines.push(drawText(data.title||'Muscle Builder',42,667,18,true));
  lines.push(drawText(`Student: ${data.student||'Local preview'}`,42,646,10));
  lines.push(drawText(`Completed: ${new Date(data.date||Date.now()).toLocaleDateString('en-US')}`,390,646,10));
  rect(42,615,528,15,.87,.87,.89);
  rect(42,615,528*Math.min(1,(data.completed||[]).length/Math.max(1,data.total||1)),15,.69,.59,.87);
  lines.push(drawText(`${(data.completed||[]).length} / ${data.total||0} muscles completed`,42,593,11,true));
  const stats=[['Incorrect placements',data.incorrect],['Build resets',data.resets],['Hints used',data.hints]];
  for(let i=0;i<3;i++){
    const x=42+i*178;
    rect(x,512,169,62,.936,.931,.961);
    lines.push(drawText(stats[i][0],x+11,548,10,false,[.36,.35,.41]));
    lines.push(drawText(stats[i][1]??0,x+11,525,18,true));
  }
  lines.push(drawText('COMPLETED MUSCLES',42,479,11,true,[.40,.30,.56]));
  const slice=(data.completed||[]).slice(page*40,(page+1)*40);
  slice.forEach((name,i)=>{
    const column=Math.floor(i/20),line=i%20;
    const x=42+column*273,y=451-line*17;
    lines.push(drawText(`${page*40+i+1}. ${ascii(name).slice(0,34)}`,x,y,9.5));
  });
  lines.push(drawText('Student-reported practice activity; not an independently verified exam score.',42,61,9,false,[.43,.42,.47]));
  lines.push(drawText(`AnatomIQ Anatomy Lab   |   Page ${page+1} / ${numberOfPages}`,42,37,9,false,[.48,.46,.52]));
  return lines.join('');
}
/** Returns valid, printable letter-size PDF bytes, with a page per 40 muscles. */
export function makeReportPDF(data){
  if(!data||!Array.isArray(data.completed)||data.completed.length>250)throw Error('Invalid Muscle Builder report data.');
  const count=Math.max(1,Math.ceil(data.completed.length/40));
  const objects={};let next=3;
  const pageIds=[];
  for(let i=0;i<count;i++){
    const pageId=next++,contentsId=next++;pageIds.push(pageId);
    const content=pageCommands(data,i,count),length=encoder.encode(content).length;
    objects[contentsId]=`<< /Length ${length} >>\nstream\n${content}endstream`;
    objects[pageId]=`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${3+2*count} 0 R /F2 ${4+2*count} 0 R >> >> /Contents ${contentsId} 0 R >>`;
  }
  const regular=next++,bold=next++;
  if(regular!==3+2*count||bold!==4+2*count)throw Error('PDF structure error');
  objects[1]='<< /Type /Catalog /Pages 2 0 R >>';
  objects[2]=`<< /Type /Pages /Kids [${pageIds.map(id=>id+' 0 R').join(' ')}] /Count ${count} >>`;
  objects[regular]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  objects[bold]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';
  let doc='%PDF-1.4\n%AnatomIQ\n';const offsets=[0];
  for(let i=1;i<next;i++){
    offsets[i]=encoder.encode(doc).length;
    doc+=`${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const start=encoder.encode(doc).length;
  doc+=`xref\n0 ${next}\n0000000000 65535 f \n`;
  for(let i=1;i<next;i++)doc+=String(offsets[i]).padStart(10,'0')+' 00000 n \n';
  doc+=`trailer\n<< /Size ${next} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return encoder.encode(doc);
}
export function prepareReportExport(data,builder=makeReportPDF){
  const bytes=builder(data);
  const blob=new Blob([bytes],{type:'application/pdf'});
  const name=`AnatomIQ-Muscle-Builder-Report-${new Date(data.date||Date.now()).toISOString().slice(0,10)}.pdf`;
  function download(){const url=URL.createObjectURL(blob);const a=document.createElement('a');
    a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),12000);}
  async function saveToFiles(){
    if(typeof window.showSaveFilePicker==='function'){
      const handle=await window.showSaveFilePicker({suggestedName:name,types:[{description:'PDF document',accept:{'application/pdf':['.pdf']}}]});
      const w=await handle.createWritable();await w.write(blob);await w.close();return;
    }
    download();
  }
  async function share(){
    if(typeof navigator.share==='function'&&typeof File==='function'){
      const file=new File([blob],name,{type:'application/pdf'});
      if(!navigator.canShare||navigator.canShare({files:[file]}))return navigator.share({files:[file],title:'AnatomIQ Muscle Builder report'});
    }
    download();
  }
  return {blob,name,download,saveToFiles,share};
}
