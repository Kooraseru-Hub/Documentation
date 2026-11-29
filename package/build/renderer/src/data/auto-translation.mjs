// Translate prose only. Never replace HTML, identifiers, examples, URLs or anchors.
const excluded='pre,code,kbd,samp,script,style,svg,button,input,textarea,[translate=no],[data-api-signature],.api-signature,.docs-api-breadcrumb,[data-summary-signature],[data-member-heading],[class*="signatureContainer"],.parameterName,.returnType,[class*="defaultValue"]';
export function proseNodes(article){
  const walker=article.ownerDocument.createTreeWalker(article,4);
  const nodes=[];
  while(walker.nextNode()){
    const node=walker.currentNode;
    if(!node.parentElement||node.parentElement.closest(excluded))continue;
    const value=node.textContent;
    if(!value||!/[\p{L}]/u.test(value)||(!/\s/u.test(value.trim())&&!node.parentElement.matches("h2,h3,h4,p,li,th")))continue;
    nodes.push(node);
  }
  return nodes;
}
export async function translateArticle(article,translate){
  const nodes=proseNodes(article);
  // All-or-nothing: an unavailable language or failed translation leaves the source intact.
  const translations=new Map();
  for(const node of nodes){
    const raw=node.textContent, value=raw.trim();
    if(!translations.has(value)){
      const translated=await translate(value);
      if(typeof translated!=='string'||!translated.trim())throw Error('Invalid translation');
      translations.set(value,translated.trim());
    }
  }
  for(const node of nodes){
    const raw=node.textContent;
    node.textContent=raw.match(/^\s*/)[0]+translations.get(raw.trim())+raw.match(/\s*$/)[0];
  }
  return nodes.length;
}
