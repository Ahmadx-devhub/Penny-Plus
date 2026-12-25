// Local OCR. Bundle the worker, core and model into temporary URLs so the WebView
// never needs a CDN or worker-side network access.
async function receiptText(file){
  const img=await createImageBitmap(file);
  const width=Math.min(1260,img.width*2), height=Math.round(img.height*width/img.width);
  if(height>4200 || width<150){img.close();throw Error('Choose a readable receipt screenshot.');}
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(img,0,0,width,height);img.close();
  const pixels=ctx.getImageData(0,0,width,height), d=pixels.data;
  for(let i=0;i<d.length;i+=4){
    const colored=d[i]-d[i+1]>15 && d[i]>200;
    const v=colored?255-d[i+1]:d[i+1];
    d[i]=d[i+1]=d[i+2]=Math.min(255,Math.max(0,(v-130)*2+130));
  }
  // Invert the coral header as a whole, including white type.
  const orig=ctx.getImageData(0,0,width,height).data;
  for(let y=0;y<height;y++){
    let coral=0;
    for(let x=0;x<width;x+=12){const i=4*(y*width+x);if(orig[i]>215&&orig[i]-orig[i+1]>45)coral++;}
    if(coral>width/36)for(let x=0;x<width;x++){
      const i=4*(y*width+x);
      d[i]=d[i+1]=d[i+2]=Math.max(0,Math.min(255,(245-orig[i+1])*2.35));
    }
  }
  ctx.putImageData(pixels,0,0);
  const root=new URL('./ocr/',location.href);
  const [core,model,image]=await Promise.all([
    fetch(new URL('core.js',root)).then(r=>r.text()),
    fetch(new URL('eng.traineddata.gz',root)).then(r=>new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()),
    new Promise(resolve=>canvas.toBlob(resolve)).then(b=>b.arrayBuffer())
  ]);
  const code=async function({data}){
    try{
      const m=await TesseractCore({TesseractProgress:()=>{}});
      m.FS.writeFile('/eng.traineddata',new Uint8Array(data.model));
      m.FS.writeFile('/input',new Uint8Array(data.image));
      const api=new m.TessBaseAPI();
      if(api.Init(null,'eng',1,null))throw Error('model');
      api.SetVariable('tessedit_pageseg_mode','6');
      api.SetImageFile(1,0);
      api.Recognize(null);
      postMessage({text:api.GetUTF8Text()});
    }catch(e){postMessage({error:String(e)});}
  };
  const link=URL.createObjectURL(new Blob([core,'\n;self.onmessage=',code.toString()],{type:'application/javascript'}));
  const worker=new Worker(link);
  let timer;
  try{return await new Promise((resolve,reject)=>{
    timer=setTimeout(()=>reject(Error('timeout')),30000);
    worker.onerror=e=>reject(Error(e.message));
    worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data.text);
    worker.postMessage({model,image},[model,image]);
  });}finally{clearTimeout(timer);worker.terminate();URL.revokeObjectURL(link);}
}
function extractPayment(t){
  if(!/\bsada\s?pay\b/i.test(t)||/\b(otp|failed|declined|cancelled|pending|password|reversed)\b/i.test(t))return null;
  const first=t.split(/service fee|tax|balance/i)[0];
  const m=first.match(/money\s+(sent|received)\b[^0-9]{0,45}?(?:rs\.?|pkr)\s*([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{1,10})(?:\.([0-9]{1,2}))?(?![0-9]|[.,][0-9])/i);
  if(!m)return null;
  const amount=m[2].replaceAll(',','')+'.'+(m[3]||'00').padEnd(2,'0');
  if(!(+amount>0))return null;
  const dt=first.match(/\b(\d{1,2})\s+([a-z]+)\s+(\d{4})\b/i);
  let day='';
  if(dt){
    const month='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(dt[2].slice(0,3).toLowerCase())+1;
    const date=dt[3]+'-'+pad(month)+'-'+pad(dt[1]);
    if(month&&localDate(dateObj(date))===date&&date<=today)day=date;
  }
  const incoming=m[1].toLowerCase()==='received';
  return {image:true,amount,day,provider:'SadaPay',incoming,category:incoming?'Income':'Other',ref:(t.match(/\braast-[0-9]{5,30}\b/i)?.[0]||'').toLowerCase()};
}
