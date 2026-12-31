const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const here=__dirname,root=path.resolve(here,'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const wf=n=>JSON.parse(fs.readFileSync(path.join(here,n),'utf8'));
const h=wf('daily-health.json'),o=wf('weekly-opportunities.json'),b=wf('weekly-backlinks.json');
const fixture=(body,statusCode=200)=>({statusCode,body,headers:{}});
const run=(w,name,map)=>new Function('$',w.nodes.find(n=>n.name===name).parameters.jsCode)(n=>({first:()=>({json:map[n]})}))[0].json;
for(const w of [h,o,b]){
 assert.equal(w.active,false);
 assert.equal(w.nodes.filter(n=>n.type==='n8n-nodes-base.scheduleTrigger').length,1);
 assert.equal(w.nodes.filter(n=>n.type==='n8n-nodes-base.manualTrigger').length,1);
 for(const n of w.nodes) {
  assert.ok(!n.credentials);
  if(n.type.endsWith('httpRequest')){
   assert.equal(n.parameters.method||'GET','GET');
   assert.equal(n.parameters.options.redirect.redirect.followRedirects,false);
   assert.equal(n.parameters.options.timeout,12000);
   assert.ok(/^(https:\/\/(sergij-srt\.github\.io\/automateiq\/|raw\.githubusercontent\.com\/Sergij-srt\/automateiq\/main\/\.github\/seo\/|api\.github\.com\/repos\/Sergij-srt\/automateiq\/actions\/)|=\{\{ 'https:\/\/api\.github\.com\/repos\/Sergij-srt\/automateiq\/actions\/runs\/')/.test(n.parameters.url));
  }
 }
 for(const [key,c] of Object.entries(w.connections)){
  assert.ok(w.nodes.some(n=>n.name===key));
  for(const group of c.main) for(const edge of group) assert.ok(w.nodes.some(n=>n.name===edge.node));
 }
}
const names={'Home':'index.html','GHL service':'services/gohighlevel-lead-follow-up/index.html','n8n service':'services/n8n-workflow-diagnosis/index.html','Beds24 service':'services/beds24-whatsapp-ai-agent/index.html','Housecall service':'services/housecall-pro-ai-voice-agent/index.html','Sitemap':'sitemap.xml'};
const pages=Object.fromEntries(Object.entries(names).map(([k,p])=>[k,fixture(read(p))]));
assert.equal(run(h,'SEO health report',pages).status,'healthy');
assert.equal(run(h,'SEO health report',{...pages,Home:fixture('',403)}).status,'review_required');
assert.equal(run(h,'SEO health report',{...pages,Sitemap:fixture('<urlset><loc>https://bad.example/</loc></urlset>')}).status,'review_required');
const prospects=run(o,'Opportunity review queue',{'Public prospect registry':fixture(read('.github/seo/prospects.csv'))});
assert.equal(prospects.count,prospects.reviewQueue.length+prospects.blocked.length+prospects.researchNeeded.length);
assert.throws(()=>run(o,'Opportunity review queue',{'Public prospect registry':fixture('bad')}),/Unexpected registry/);
const selected=run(b,'Select completed main run',{'Latest main SEO runs':fixture({workflow_runs:[{head_branch:'main',status:'completed',event:'push',id:123,conclusion:'success',created_at:new Date().toISOString()}]})});
assert.throws(()=>run(b,'Select completed main run',{'Latest main SEO runs':fixture({workflow_runs:[{head_branch:'main',status:'completed',event:'push',id:'https://bad.example/'}]})}),/No valid/);
const reportData={'Select completed main run':selected,'Run jobs':fixture({jobs:[{name:'backlinks',conclusion:'success'}]}),'Run artifact list':fixture({artifacts:[{id:12,name:'automateiq-growth-123-1',expired:false}]}),'Approved placement registry':fixture(read('.github/seo/backlinks.csv'))};
assert.equal(run(b,'Backlink report',reportData).status,'report_available');
assert.equal(run(b,'Backlink report',{...reportData,'Run artifact list':fixture({artifacts:[]})}).status,'review_required');
(async()=>{if(process.argv.includes('--live')){
 const live={};
 for(const n of h.nodes.filter(n=>n.type.endsWith('httpRequest'))){const r=await fetch(n.parameters.url,{redirect:'manual',signal:AbortSignal.timeout(12000)});live[n.name]={statusCode:r.status,body:await r.text(),headers:Object.fromEntries(r.headers)};}
 assert.equal(run(h,'SEO health report',live).status,'healthy');
 console.log('PASS live public entry points (6 GET requests)');
 }
 console.log('PASS 3 inactive workflows, safe request constraints, current repo fixtures and rejection cases');
})().catch(e=>{console.error(e);process.exitCode=1;});
