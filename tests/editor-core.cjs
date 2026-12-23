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

// Rotation moves the same toolbar nodes, never clones or loads the editor.
const fakeNode = id => ({id,children:[],classList:{toggle(){}}});
const mainNode=fakeNode('main'), appNode=fakeNode('app'), toolsNode=fakeNode('tools');
const panel=fakeNode('panel'), work=fakeNode('work'), workbar=fakeNode('workbar'),viewbar=fakeNode('viewbar'), vp=fakeNode('viewport');
function append(parent,...nodes){for(const node of nodes){if(node.parent)node.parent.children=node.parent.children.filter(x=>x!==node);parent.children.push(node);node.parent=parent;}}
function insert(parent,node,before){append(parent,node);parent.children.pop();parent.children.splice(parent.children.indexOf(before),0,node);}
for(const el of [appNode,work,toolsNode]){el.append=(...nodes)=>append(el,...nodes);el.insertBefore=(node,before)=>insert(el,node,before);}
append(appNode,panel,toolsNode,mainNode);append(work,workbar,viewbar,vp);
const media={matches:true};let fits=0,renders=0;
const layoutSource=script.slice(script.indexOf('function layoutLandscape(){'),script.indexOf('landscapeMedia.addEventListener'));
const rot=vm.createContext({landscapeMedia:media,app:appNode,main:mainNode,work,panelNav:panel,workBar:workbar,viewBar:viewbar,landscapeTools:toolsNode,$:()=>vp,fitMode:true,requestAnimationFrame:f=>f(),fit:()=>fits++,renderCanvas:()=>renders++});
vm.runInContext(layoutSource+'layoutLandscape()',rot);
assert.deepEqual(toolsNode.children.map(n=>n.id),['panel','workbar','viewbar']);assert.deepEqual(work.children.map(n=>n.id),['viewport']);
media.matches=false;vm.runInContext('layoutLandscape()',rot);
assert.deepEqual(appNode.children.map(n=>n.id),['panel','tools','main']);assert.deepEqual(work.children.map(n=>n.id),['workbar','viewbar','viewport']);
media.matches=true;vm.runInContext('fitMode=false;layoutLandscape()',rot);assert.equal(renders,1);assert.equal(fits,2);
assert.match(css,/grid-template-rows:40px 40px minmax\(0,1fr\) 18px/);
for(const h of [280,320,412])assert.ok((h-98)/h>=.65);
console.log('PASS landscape/portrait toolbar node reuse, fitted/manual zoom and compact rows >=65% viewport height');

// Landscape keeps both sidebars docked, matching Windows rather than the
// portrait full-width panels. Widths remain bounded at common phone sizes.
assert.match(css,/grid-template-columns:clamp\(110px,18vw,220px\) minmax\(0,1fr\) clamp\(164px,24vw,280px\)/);
assert.match(css,/\.app\.landscape-layout \.main \.sidebar\{display:flex;position:relative/);
assert.match(css,/\.app\.landscape-layout \.sidebar \.palette\{[^}]*overflow-y:auto/);
assert.match(css,/\.app\.landscape-layout \.sidebar \.property-area,[^}]*overflow-y:auto/);
for(const w of [600,800,844,915,1050,1600]){
  const left=Math.max(110,Math.min(w*.18,220));const right=Math.max(164,Math.min(w*.24,280));
  assert.ok(w-left-right>=300);assert.ok(left>=110&&right>=164);
}
console.log('PASS Windows-style left/centre/right workspace at phone landscape widths, independently scrollable sidebars');

// The native root, not the WebView, owns system-bar / cutout / keyboard insets.
const java=fs.readFileSync(path.join(__dirname,'../app/src/main/java/de/circuitcurios/uiwerkstatt/MainActivity.java'),'utf8');
assert.match(java,/FrameLayout root = new FrameLayout\(this\)/);
assert.match(java,/root\.addView\(web, new FrameLayout\.LayoutParams\(\s*ViewGroup\.LayoutParams\.MATCH_PARENT, ViewGroup\.LayoutParams\.MATCH_PARENT\)\)/);
assert.match(java,/getWindow\(\)\.setDecorFitsSystemWindows\(false\)/);
assert.match(java,/root\.setOnApplyWindowInsetsListener/);
assert.match(java,/getInsetsIgnoringVisibility\(\s*WindowInsets\.Type\.displayCutout\(\)\)/);
assert.match(java,/getInsets\(WindowInsets\.Type\.systemBars\(\)\)/);
assert.match(java,/android\.graphics\.Insets\.max\(cutout, bars\)/);
assert.match(java,/BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE/);
assert.match(java,/controller\.hide\(WindowInsets\.Type\.statusBars\(\) \| WindowInsets\.Type\.navigationBars\(\)\)/);
assert.match(java,/if \(hasFocus\) enterFullscreen\(\)/);
assert.match(java,/if \(hasWindowFocus\(\)\) enterFullscreen\(\)/);
assert.match(java,/getInsets\(WindowInsets\.Type\.ime\(\)\)/);
for (const side of ['left','top','right','bottom']) assert.ok(java.includes('Math.max(safe.'+side+', ime.'+side+')'));
assert.match(java,/return WindowInsets\.CONSUMED/);
assert.doesNotMatch(java,/web\.setPadding|web\.setOnApplyWindowInsetsListener/);
assert.match(java,/setContentView\(root\);\s*root\.requestApplyInsets\(\)/);
console.log('PASS native safe-area ownership configuration (not a device inset test)');
