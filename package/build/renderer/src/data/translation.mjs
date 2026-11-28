// Use the browser's on-device Translator API when no authored variant exists.
// Translate only text nodes, never rebuild HTML, and commit atomically on success.
const protectedSelector = [
  'pre','code','[role=code]','.inline-code','[translate=no]','[data-no-translate]',
  'svg','script','style','iframe','textarea','input','select','button',
  '.expressive-code','.api-signature','.dashedType','[data-api-type]',
  '[data-api-summary]','[data-member-heading]','.titleSection','.parameterName',
  '.returnType','.docs-index-group .container','.tags','.docs-outline-utilities'
].join(',');
export function proseNodes(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const result = [];
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    if(!node.parentElement || node.parentElement.closest(protectedSelector))continue;
    if(!/\p{L}/u.test(node.data))continue;
    result.push(node);
  }
  return result;
}
export function bindTranslation(element) {
  const api=globalThis.Translator;
  const section=element.querySelector('[data-machine-languages]');
  const status=element.querySelector('[data-language-status]');
  const label=element.querySelector('[data-language-label]');
  const source=element.dataset.docsLanguage||'en';
  const root=document.querySelector('.docs-article');
  if(!section||!status||!label||!root)return;
  const buttons=[...section.querySelectorAll('button[data-translate-to]')];
  if(!buttons.length)return;
  if(!api){section.hidden=false;status.hidden=false;status.textContent='On-device translation is unavailable in this browser.';return;}
  const originals=new Map(proseNodes(root).map(node=>[node,node.data]));
  const cache=new Map();
  let active=null,working=false;
  const names=code=>new Intl.DisplayNames([code],{type:'language'}).of(code)||code;
  section.hidden=false;
  for(const button of buttons){
    const target=button.dataset.translateTo;
    api.availability({sourceLanguage:source,targetLanguage:target}).then(value=>{
      button.disabled=value==='unavailable';
      if(button.disabled)button.title='This language pair is unavailable on this device.';
    }).catch(()=>{button.disabled=true;});
    button.addEventListener('click',async()=>{
      if(working)return;
      working=true;status.hidden=false;status.textContent='Preparing translation…';
      const previous=buttons.map(b=>b.disabled);buttons.forEach(b=>b.disabled=true);
      let translator;
      try{
        // create() is called directly from the click, preserving transient activation.
        translator=await api.create({sourceLanguage:source,targetLanguage:target,monitor(m){
          m.addEventListener('downloadprogress',event=>{status.textContent='Downloading language model… '+Math.round(event.loaded*100)+'%';});
        }});
        const pending=[...originals];
        const translated=new Array(pending.length);
        let next=0,done=0;
        const worker=async()=>{for(;;){
          const index=next++;if(index>=pending.length)return;
          const [,original]=pending[index],trimmed=original.trim(),key=target+'\0'+trimmed;
          let value=cache.get(key);
          if(value===undefined){value=await translator.translate(trimmed);if(typeof value!=='string'||!value.trim())throw Error('Empty translation');cache.set(key,value);}
          translated[index]=original.match(/^\s*/)[0]+value+original.match(/\s*$/)[0];
          status.textContent='Translating… '+Math.round(++done*100/pending.length)+'%';
        }};
        // Limit concurrency; the model is shared by the browser.
        const results=await Promise.allSettled(Array.from({length:Math.min(4,pending.length)},worker));
        if(results.some(r=>r.status==='rejected'))throw Error('Translation failed');
        pending.forEach(([node],i)=>{node.data=translated[i];});
        root.lang=target;active=target;label.textContent=names(target);
        buttons.forEach(b=>b.toggleAttribute('data-selected',b.dataset.translateTo===target));
        element.querySelectorAll('[aria-current]').forEach(a=>a.removeAttribute('aria-current'));
        status.textContent='Automatically translated. Code and API identifiers remain unchanged.';
        element.querySelector('details').open=false;
      }catch(error){status.textContent='Translation unavailable: '+(error?.message||String(error));}
      finally{translator?.destroy?.();buttons.forEach((b,i)=>b.disabled=previous[i]);working=false;}
    });
  }
  // Reloading an authored variant also resets machine translations without changing the URL scheme.
}
