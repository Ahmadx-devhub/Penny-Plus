(() => {
  if (!window.PennyNative) return;
  const api={configure:o=>nativeCall('configure',o),preview:o=>nativeCall('preview',o),};
  const providers = ['JazzCash','Easypaisa','SadaPay','NayaPay','HBL','Meezan','UBL'];
  const historyKey = 'penny.processed.v3';
  const seen = () => new Set(JSON.parse(localStorage.getItem(historyKey) || '[]'));
  const remember = ids => localStorage.setItem(historyKey, JSON.stringify([...new Set([...seen(), ...ids])].slice(-3000)));
  let busy = false, pending = [];
  function entry(r) {
    return check({id:'alert:'+r.id, amount:cents(r.amount)/100, date:localDate(new Date(r.time)),
      type:r.incoming?'income':'expense', category:r.category, createdAt:r.time,
      description:r.provider + (r.image?' · Receipt':r.sms?' · SMS':' · Wallet') + (r.incoming?' received':' payment'),
      provider:r.provider, reference:r.ref});
  }
  function duplicate(e, list) {
    return list.some(x => x.type===e.type && cents(x.amount)===cents(e.amount) &&
      (e.reference && e.reference===x.reference && x.provider===e.provider ||
       Math.abs(x.createdAt-e.createdAt)<600000 || (!x.provider && e.date===x.date)));
  }
  async function sync(show=false) {
    if (busy || demo || dataError || (!show && (sheet.open || document.hidden))) return;
    busy=true;
    try {
      const state=nativeCall(show?'list':'read');
      if(state.version!==ledgerVersion){
        state.entries.forEach(check);
        compute(state.entries,month,today);
        saved=state.entries;ledgerVersion=state.version;chat=[];render();
      }
      if(!show)return;
      const done=seen(), review=[];
      const ids=new Set(saved.map(e=>e.id));
      for (const r of state.rows) {
        if(r.posted || done.has(r.id)||ids.has('alert:'+r.id))continue;
        const e=entry(r);
        review.push({r,e,possible:r.possible||duplicate(e,saved)});
      }
      if(show){
        pending=review.reverse();
        const toggle=(key,label,detail='')=>'<label class="syncrow"><input type="checkbox" data-source="'+key+'" '+(state[key]?'checked':'')+'><span>'+label+'<small>'+detail+'</small></span></label>';
        dialog('Payment messages',
          '<div class="syncpanel"><strong>Share from Messages</strong><p>Select a payment message, tap Share and choose Penny+ Share. Confirm the amount and date to save. No background reading or inbox access.</p></div>'+
          '<button class="primary full" data-receipt>Scan receipt screenshot</button><p class="sub">Choose a SadaPay receipt. Text recognition runs on your device. Review before saving.</p>'+
          '<button class="soft" data-past>Paste past messages</button>'+
          toggle('receipts','Instant confirmation','After saving, show amount, provider, category and today’s total. Notification permission is '+(state.allowed?'on.':'off.'))+
          '<button class="soft" data-testreceipt>Send test notification</button>'+
          '<button class="primary full syncbtn" data-savesync>Save preferences</button>');
      }
    } catch(err){if(show)say(err.message || 'Unable to read alerts.');}
    finally {busy=false;}
  }
  let shared=null;
  window.checkShared=async()=>{
    if(demo || sheet.open || dataError)return;
    let r;
    try{
      const img=nativeCall('image');
      if(img.data){
        dialog('Reading receipt','<p id="scanStatus">Looking for the payment amount and date on this device…</p>');
        const progress=$('#scanStatus');
        const bytes=Uint8Array.from(atob(img.data),c=>c.charCodeAt(0));
        r=extractPayment(await receiptText(new Blob([bytes])));
        if(!sheet.open||!progress.isConnected)return;
        if(!r){progress.textContent='No clear payment found. Use a complete SadaPay receipt or add it manually.';return;}
      }else r=nativeCall('shared');
    }catch(err){return dialog('Receipt unavailable','<p>Choose a clear receipt under 8 MB or enter the payment manually.</p>');}
    if(!r.amount)return;
    if(settings.currency!=='PKR')return say('Use a PKR wallet and share the payment again.');
    shared={...r,id:uid(),sms:!r.image,time:r.day?dateObj(r.day).getTime():Date.now()};
    const maybe=duplicate(entry(shared),saved);
    dialog(r.image?'Check receipt':'Shared payment','<div class="syncpanel"><strong>'+esc(r.incoming?'Received':'Paid')+' · Rs '+esc(r.amount)+'</strong><p>'+esc(r.category)+(maybe?' · Possible duplicate. Check Activity first.':'')+'</p></div>'+
      '<label>Provider<select id="shareProvider">'+[...providers,'Other bank'].map(p=>'<option '+(p===(r.provider||'Other bank')?'selected':'')+'>'+p+'</option>').join('')+'</select></label>'+
      '<label>Payment date<input type="date" id="shareDate" value="'+(r.day||today)+'" max="'+today+'"></label>'+
      (r.image?'<label>Amount in PKR<input id="scanAmount" inputmode="decimal" value="'+esc(r.amount)+'"></label><p class="sub">Moving money between your own accounts? Choose Cancel to keep it out of spending.</p>':'')+
      '<p class="sub">Confirm the amount and date against your own records.</p><div class="actions"><button class="soft" data-close>Cancel</button><button class="primary" data-saveshare>Save payment</button></div>');
  };
  document.addEventListener('click',async ev=>{
    const b=ev.target.closest('button');
    if(!b||demo||dataError)return;
    const d=b.dataset;
    try{
      if('receipt' in d){sheet.close();return nativeCall('pick');}
      if('saveshare' in d && shared){
        if(shared.image)shared.amount=(cents($('#scanAmount').value)/100).toFixed(2);
        const day=$('#shareDate').value;
        if(!day||day>today||settings.currency!=='PKR')return say('Check the date and PKR currency.');
        const e=entry({...shared,provider:$('#shareProvider').value,time:day===today?Date.now():dateObj(day).getTime()});
        if(e.reference&&saved.some(x=>x.provider===e.provider&&x.reference===e.reference))return say('This transaction reference is already saved.');
        if(!persist([...saved,e],e.id))return;
        shared=null;sheet.close();month=day.slice(0,7);go('transactions');say('Payment saved.');return;
      }
      if('sync' in d)return sync(true);
      if('past' in d){
        if(settings.currency!=='PKR')return say('Imports require a PKR wallet.');
        dialog('Past messages','<p>Choose one provider and date per batch. Paste one payment per line. Leave out PINs and verification codes.</p>'+
          '<label>Provider<select id="pastProvider">'+providers.map(p=>'<option>'+p+'</option>').join('')+'</select></label>'+
          '<label>Payment date<input id="pastDate" type="date" max="'+today+'" value="'+today+'"></label>'+
          '<textarea id="pastText" maxlength="30000" placeholder="Paid Rs. 450 at Foodpanda"></textarea>'+
          '<button class="primary full" data-previewpast>Review messages</button>');
        return;
      }
      if('previewpast' in d){
        const day=$('#pastDate').value, provider=$('#pastProvider').value;
        if(!day || day>today)return say('Choose a valid past date or today.');
        const text=$('#pastText').value.trim();
        b.disabled=true;
        const {rows}=await api.preview({text});
        b.disabled=false;
        if(!sheet.open || !b.isConnected)return;
        if(!rows.length)return say('No supported payment messages found.');
        const earlier=[...saved];
        pending=rows.map(row=>{
          const r={...row,provider,time:dateObj(day).getTime(),sms:true,id:uid()};
          const e=entry(r), possible=duplicate(e,earlier);
          earlier.push(e);
          return {r,e,possible};
        });
        dialog('Confirm past payments','<p>'+rows.length+' matches for '+day+'. Select only genuine transactions. Unselected lines will be discarded.</p>'+
          pending.map(({r,e,possible},i)=>'<label class="syncrow"><input type="checkbox" data-pick="'+i+'"><span>'+esc(e.description)+' · Rs '+esc(e.amount)+'<small>'+e.category+(possible?' · Possible duplicate':'')+'</small></span></label>').join('')+
          '<button class="primary full syncbtn" data-accept>Add selected</button>');
        return;
      }
      if('testreceipt' in d)return nativeCall('test');

      if('savesync' in d){
        b.disabled=true;
        await api.configure(Object.fromEntries($$('[data-source]').map(i=>[i.dataset.source,i.checked])));
        sheet.close();say('Preferences saved.');return sync();
      }
      if('skip' in d || 'accept' in d){
        const selected=$$('[data-pick]:checked').map(i=>pending[+i.dataset.pick]);
        if(!selected.length)return say('Select at least one alert.');
        if('accept' in d){
          if(settings.currency!=='PKR')return say('Imports require a PKR wallet.');
          if(!persist([...saved,...selected.map(x=>x.e)]))return;
          render();
        }
        remember(selected.map(x=>x.r.id));return sync(true);
      }
    }catch(err){b.disabled=false;say(err.message);}
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync();});
  sheet.addEventListener('close',()=>setTimeout(()=>sync(),100));
  sheet.addEventListener('close',()=>setTimeout(()=>window.checkShared(),150));
  window.refreshWallet=()=>{sync();window.checkShared();};
  setInterval(()=>sync(),4000);
  sync();window.checkShared();
})();
