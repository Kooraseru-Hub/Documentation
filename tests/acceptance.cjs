const fs=require('node:fs');
let rejected=false;
for(const [name,count] of [['static',require('../fixtures/references.json').sources.length*2],['interaction',9]]){
 const filename='parity-visual/'+name+'-report/results.json';
 if(!fs.existsSync(filename)){console.error('Missing '+name+' visual evidence');rejected=true;continue;}
 const {summary,snapshots}=JSON.parse(fs.readFileSync(filename,'utf8'));
 const valid=summary.total===count&&summary.passed===count&&summary.changed===0&&summary.newSnapshots===0&&summary.missing===0&&snapshots.length===count&&snapshots.every(s=>s.status==='passed'&&s.diffCount===0);
 console.log(name+': '+JSON.stringify(summary));
 if(!valid)rejected=true;
}
const structure='parity-evidence/report.json';
if(!fs.existsSync(structure)){console.error('Missing scoped HTML evidence');rejected=true;}
else{
 const rows=JSON.parse(fs.readFileSync(structure,'utf8'));
 const counts=rows.reduce((tot,row)=>{for(const key of ['missing','unexpected','attributes','classes','tag'])tot[key]=(tot[key]||0)+(row.counts[key]||0);return tot;},{});
 console.log('Scoped HTML differences: '+JSON.stringify(counts));
 if(Object.values(counts).some(n=>n>0))rejected=true;
}
for(const key of ['STATIC_CANDIDATE','REFERENCE_INTERACTIONS','CANDIDATE_INTERACTIONS','INTERACTION_BASELINE','CONTROLS']){
 if(process.env[key]!=='success'){console.error(key+': '+process.env[key]);rejected=true;}
}
const conclusion=rejected?'NOT MATCHED':'MATCHED';
console.log('Exact reference acceptance: '+conclusion);
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'\n### Exact reference acceptance: '+conclusion+'\n');
if(rejected)process.exitCode=1;
