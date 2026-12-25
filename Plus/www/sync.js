(() => {
  if (!window.PennyNative) return;
  const api={configure:o=>nativeCall('configure',o),preview:o=>nativeCall('preview',o),openSettings:()=>nativeCall('settings')};
  const providers = ['JazzCash','Easypaisa','SadaPay','NayaPay','HBL','Meezan','UBL'];
  const historyKey = 'penny.processed.v3';
  const seen = () => new Set(JSON.parse(localStorage.getItem(historyKey) || '[]'));
  const remember = ids => localStorage.setItem(historyKey, JSON.stringify([...new Set([...seen(), ...ids])].slice(-3000)));
  let busy = false, pending = [];
  function entry(r) {
    return check({id:'alert:'+r.id, amount:cents(r.amount)/100, date:localDate(new Date(r.time)),
      type:r.incoming?'income':'expense', category:r.category, createdAt:r.time,
      description:r.provider + (r.sms?' · SMS':' · Wallet') + (r.incoming?' received':' payment'),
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
        dialog('Automatic transactions',
          '<div class="syncpanel"><strong>Notification access '+(state.granted?'on':'off')+'</strong><p>Listener: '+(state.connected?'connected':'not connected')+' · Last match: '+(state.lastMatch?new Date(state.lastMatch).toLocaleString():'none')+'</p><p>Android grants access to notifications across apps. Penny filters selected sources on this phone and keeps the latest 1,000 matches, without full messages.</p><button class="soft" data-permit>Manage notification access</button></div>'+
          (settings.currency==='PKR'?'':'<p>Imports paused. Only PKR wallets are supported.</p>')+
          toggle('auto','Auto-add payments','Saves recognized outgoing payments even when Penny is closed. Transfers can count as expenses. Review incoming money and possible repeats below.')+
          toggle('receipts','Instant confirmation','Expand a saved payment notification to choose Food, Transport or More for a category and note. Notification permission is '+(state.allowed?'on.':'off.'))+
          '<button class="soft" data-testreceipt>Test purpose buttons</button>'+
          toggle('sms','Include Messages alerts','Recognized sender names or 8558 / 3737 in your default SMS app. SMS senders can be spoofed.')+
          providers.map((p,i)=>toggle(p,p,i>3?'SMS only':'Wallet app or enabled SMS')).join('')+
          '<button class="primary full syncbtn" data-savesync>Save preferences</button>'+
          '<p class="sub">You can also share payment text from Messages to Penny+ and confirm the amount. Only new notifications are captured. You can also paste past alerts or import a Penny CSV in Settings.</p><button class="soft" data-past>Paste past messages</button>'+
          '<h3>Review ('+pending.length+')</h3>'+
          pending.map(({r,e,possible},i)=>'<label class="syncrow"><input type="checkbox" data-pick="'+i+'"><span>'+esc(e.description)+' · Rs '+esc(e.amount)+'<small>'+e.date+' · '+new Date(r.time).toLocaleTimeString()+(possible?' · Possible duplicate':'')+'</small></span></label>').join('')+
          (pending.length?'<div class="actions"><button class="soft" data-skip>Dismiss selected</button><button class="primary" data-accept>Add selected</button></div>':'<p>No payments waiting for review.</p>'));
      }
    } catch(err){if(show)say(err.message || 'Unable to read alerts.');}
    finally {busy=false;}
  }
  let shared=null;
  window.checkShared=()=>{
    if(demo || sheet.open || dataError)return;
    const r=nativeCall('shared');
    if(!r.amount)return;
    if(settings.currency!=='PKR')return say('Use a PKR wallet and share the payment again.');
    shared={...r,id:uid(),sms:true,time:Date.now()};
    const maybe=duplicate(entry(shared),saved);
    dialog('Shared payment','<div class="syncpanel"><strong>'+esc(r.incoming?'Received':'Paid')+' · Rs '+esc(r.amount)+'</strong><p>'+esc(r.category)+(maybe?' · Possible duplicate. Check Activity first.':'')+'</p></div>'+
      '<label>Provider<select id="shareProvider">'+[...providers,'Other bank'].map(p=>'<option '+(p===(r.provider||'Other bank')?'selected':'')+'>'+p+'</option>').join('')+'</select></label>'+
      '<label>Payment date<input type="date" id="shareDate" value="'+today+'" max="'+today+'"></label>'+
      '<p class="sub">Confirm the amount and date against your own records.</p><div class="actions"><button class="soft" data-close>Cancel</button><button class="primary" data-saveshare>Save payment</button></div>');
  };
  document.addEventListener('click',async ev=>{
    const b=ev.target.closest('button');
    if(!b||demo||dataError)return;
    const d=b.dataset;
    try{
      if('saveshare' in d && shared){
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
      if('permit' in d){sheet.close();return await api.openSettings();}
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
