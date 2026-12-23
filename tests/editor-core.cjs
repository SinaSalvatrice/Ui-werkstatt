// No DOM libraries or SDK required: exercise the original model and its actual
// native export path in a VM, leaving visual/device checks to editor-smoke.cjs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../app/src/main/assets/index.html'),'utf8');
const css=html.slice(html.indexOf('<style>')+7,html.indexOf('</style>'));
const script=html.slice(html.indexOf('<script>')+8,html.lastIndexOf('</script>'));
new vm.Script(script); // Full JavaScript parse, including all event handlers.
const storage=new Map(),outputs=[];
const context=vm.createContext({window:{AndroidWerkstatt:{saveFile:(name,data,type)=>outputs.push({name,data,type})}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},document:{getElementById:()=>({textContent:''}),querySelector:()=>({textContent:css})}});
vm.runInContext(script.slice(0,script.indexOf('$("searchElements").addEventListener')),context);
const result=vm.runInContext(`(()=>{
  renderAll=()=>{};renderButtons=()=>{};notify=()=>{};
  change(()=>project.elements.push({id:'first',type:'button',...defaults('button'),viewId:'main',x:10,y:15,w:100,h:40}));
  const second=addView('Zweite Ansicht');switchView(second);
  const empty=visibleEls().length;
  change(()=>project.elements.push({id:'second',type:'text',...defaults('text'),viewId:second,x:20,y:25,w:120,h:40}));
  const secondCount=visibleEls().length;switchView('main');const firstCount=visibleEls().length;
  saveProject();exportHTML();persist();
  return JSON.stringify({empty,secondCount,firstCount,total:project.elements.length,views:project.views.length});
})()`,context);
assert.deepEqual(JSON.parse(result),{empty:0,secondCount:1,firstCount:1,total:2,views:2});
assert.equal(outputs.length,2);
assert.equal(JSON.parse(outputs[0].data).elements.length,2);
assert.ok(outputs[0].name.endsWith('.ui.json'));
assert.ok(outputs[1].name.endsWith('.html'));
assert.match(outputs[1].data,/data-ui-page="main"/);
assert.match(outputs[1].data,/data-ui-page="[^"]+" hidden/);
assert.equal(JSON.parse(storage.get('ui-werkstatt-project-v1')).views.length,2);
assert.match(html,/id="fileOpen" type="file" accept="\.json,application\/json"/);
assert.match(html,/window\.androidBack=/);
console.log('PASS editor JS syntax, independent views, persistence and real JSON/HTML native bridge exports');
