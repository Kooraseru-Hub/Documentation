const {test}=require('node:test');
const assert=require('node:assert/strict');
const {compileReference,entry,markdown}=require('../package/build/renderer/api-source.cjs');
test('engine references retain link destinations and aliases',()=>{
 const tick=String.fromCharCode(96);
 assert.equal(markdown(tick+'Class.BasePart.Touched|Touched'+tick),'['+tick+'Touched'+tick+'](https://create.roblox.com/docs/reference/engine/classes/BasePart#Touched)');
 assert.equal(markdown(tick+'local'+tick),tick+'local'+tick);
});
test('event signatures retain typed arguments and engine signal return type',()=>{
 const result=entry({name:'Part.Touched',parameters:[{name:'otherPart',type:'BasePart'}],capabilities:['Basic'],simulationAccess:true},'event');
 assert.equal(result.signature,'Part.Touched(otherPart: BasePart): RBXScriptSignal');
 assert.equal(result.summarySignature,'Touched(otherPart: BasePart): RBXScriptSignal');
 assert.deepEqual(result.metadata,[{label:'Capabilities',value:'Basic'},{label:'Simulation access',value:'Yes'}]);
});
test('reference YAML emits rich member parameter and enum item slots',()=>{
 const result=compileReference({name:'Test',methods:[{name:'Test:Method',summary:'Summary',description:'Description',parameters:[{name:'x',type:'number',summary:'**Important**'}]}]});
 assert.match(result,/<ApiParameterTable slot="parameters">/);
 assert.match(result,/\*\*Important\*\*/);
 assert.match(compileReference({name:'Enum',items:[{name:'X',value:1,summary:'Item'}]}),/<ApiEnumItem name=\{"X"\}/);
});

test('inherited-only classes have a summary and descendants',()=>{
 const result=compileReference({name:'Child',inherits:['Parent'],descendants:['Grandchild'],inheritedMembers:[{name:'Parent',href:'/parent/',members:[{kind:'property',signature:'Value: number',href:'/parent/#value'}]}]});
 assert.match(result,/## Summary/);assert.match(result,/### Inherited members/);assert.match(result,/### Inherited by/);assert.match(result,/<ApiDescendants names=\{\["Grandchild"\]\}/);
});
