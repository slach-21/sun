let draft,chosen=-1,viewMode='auto',drag=null
const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
let toCenter=true,zoom=1,viewport=null
const bounds=(v,l,h)=>Math.max(l,Math.min(v,h))
const currentPart=()=>geometry(draft)[chosen]
const sideLabels=['Слева','Справа','Сверху','Снизу']
function dimensionLines(a,o,k,W,H){
 const center=o.d&&toCenter, distances=margins(a,o,center)
 function line(start,end,bottom,value,rotate=false){
 const mid=bounds((start+end)/2,16,Math.max(16,(rotate?H:W)-16))
 return `<g transform="${rotate?'translate('+bottom+' 0) rotate(90)':'translate(0 '+bottom+')'}">
 <path d="M${start} -6v12m0 -6H${end}m0 -6v12" fill="none" stroke="#a64800" stroke-width="2"/>
 <text x="${mid}" y="-8" font-size="21" font-weight="700" fill="#984000" stroke="#f8ffff" stroke-width="4" paint-order="stroke" text-anchor="middle">${value}</text></g>`
 }
 const [l,r,t,b]=distances
 const horizontal=l>0||r>0
 const vertical=t>0||b>0
 const marks=[]
 if(horizontal&&zoom<3){
 if(l>0)marks.push(line(0,l*k,H+39,l))
 if(l*k<W-65&&r*k>55)marks.push(line(W-r*k,W,H+39,r))
 }
 if(vertical&&zoom<3){
 if(t>0)marks.push(line(0,t*k,W+14,t,true))
 if(t*k<H-65&&b*k>55)marks.push(line(H-b*k,H,W+14,b,true))
 }
 if(o.edge>=0){
 const dir=[[0,1],[-1,0],[0,-1],[1,0]][o.edge]
 const reach=o.group.depth*k/2+(zoom>=3?0:26)
 const shift=zoom>=3?((o.edge%2?o.y>a.h/2:o.x>a.w/2)?-29:29):0
 const X=o.x*k+dir[0]*reach+shift*Math.abs(dir[1]),Y=o.y*k+dir[1]*reach+shift*Math.abs(dir[0])
 marks.push(`<g transform="translate(${X} ${Y})"><path stroke="#de6600" stroke-width="2" d="M0 0l${zoom>=3?-shift*Math.abs(dir[1]):-26*dir[0]} ${zoom>=3?-shift*Math.abs(dir[0]):-26*dir[1]}"/><circle data-depth="1" r="${zoom>=3?9:13}" fill="#de6600" stroke="white" stroke-width="3" style="cursor:${dir[0]?'ew':'ns'}-resize"/><path d="M-5 0h10M0 -5v10" stroke="white" stroke-width="2" pointer-events="none"/>
 <text visibility="${zoom>=3?'hidden':'visible'}" x="${dir[0]*23}" y="${dir[1]*36+6}" text-anchor="${dir[0]>0?'start':dir[0]<0?'end':'middle'}" fill="#984000" font-weight="700" font-size="20" stroke="#fff" stroke-width="4" paint-order="stroke" pointer-events="none">${o.group.depth} мм</text></g>`)
 }
 return marks.join('')
}
function measureInputs(o){
 if(o.type==='cut'){
 const gaps=margins(draft,o)
 return `<div class="row cutAxes"><label>Центр X, мм<input type="number" step="0.1" inputmode="decimal" id="axisX" value="${o.x}" oninput="shiftCenter('x',this.value)"></label>
 <label>Центр Y, мм<input type="number" step="0.1" inputmode="decimal" id="axisY" value="${o.y}" oninput="shiftCenter('y',this.value)"></label></div>
 <small>От края стекла до выреза, мм</small>
 <div class="gapFields four">${sideLabels.map((s,i)=>distanceInput(s,i,gaps[i],false)).join('')}</div>
 <div id="slideWrap" ${o.edge<0?'hidden':''}><input id="slide" aria-label="Вдоль кромки" type="range" step="0.1" oninput="slideCut(draft,currentPart(),+this.value);paint()"><small id="rangeText"></small></div>`
 }
 const vals=margins(draft,o,o.d&&toCenter)
 return (o.d?`<div class="mode">${opt(toCenter,'toCenter=true;studioUI()','До центра')}${opt(!toCenter,'toCenter=false;studioUI()','До края отверстия')}</div>`:'<small>От края стекла до начала выреза, мм</small>')+
 '<div class="gapFields four">'+sideLabels.map((s,i)=>distanceInput(s,i,vals[i],o.type==='hinge'&&i<2)).join('')+'</div>'
}
function distanceInput(label,i,n,disabled){
 return `<label>${label}, мм<input id="gap${i}" type="number" step="0.1" inputmode="decimal" value="${n}" ${disabled?'disabled':''} oninput="shiftGap(${i},this.value)"></label>`
}
function shiftCenter(key,value){
 const o=currentPart()
 if(value!=='')moveCut(draft,o,key==='x'?+value:o.x,key==='y'?+value:o.y)
 paint()
}
function shiftGap(i,value){
 const o=currentPart(),n=+value
 if(value!==''){
 if(o.type==='cut')moveCut(draft,o,i===0?n+o.width/2:i===1?draft.w-n-o.width/2:o.x,i===2?n+o.height/2:i===3?draft.h-n-o.height/2:o.y)
 else{
 const delta=(o.d&&toCenter?0:(i<2?o.width:o.height)/2)+n
 positionFeature(o,i===0?delta:i===1?draft.w-delta:o.x,i===2?delta:i===3?draft.h-delta:o.y)
 }
 }
 paint()
}
function syncMeasurements(){
 const o=currentPart()
 if(!o)return
 const side=o.edge>=0, values=margins(draft,o,o.d&&toCenter)
 const selector=$('elementChoice')
 geometry(draft).forEach((v,i)=>{if(selector.options[i])selector.options[i].textContent='№'+(i+1)+' · '+describeFeature(v).split(' · X')[0]})
 if(o.type==='cut'){
 $('slideWrap').hidden=!side
 $('mainOffset').parentElement.hidden=!side
 $('mainOffset').disabled=!side
 for(const i of [0,2]){
 const label=$('gap'+i).parentElement
 const destination=side?$('precision').querySelector('.gapFields'):$('shortPosition')
 if(label.parentElement!==destination){
 if(side)destination.insertBefore(label,$('gap'+(i+1)).parentElement)
 else destination.append(label)
 }
 }
 if(side){
 const s=span(draft,o)
 $('mainOffset').parentElement.firstChild.textContent=s.vertical?'Отступ сверху, мм':'Отступ слева, мм'
 $('mainOffset').max=s.max
 if(document.activeElement!==$('mainOffset'))$('mainOffset').value=s.offset
 }
 $('sideChoice').value=String(o.edge)
 for(const [id,n] of [['axisX',o.x],['axisY',o.y],['measure-size',o.group.size],['measure-depth',o.group.depth]]){
 const el=$(id)
 if(el!==document.activeElement&&el.value!==String(n))el.value=n
 }
 for(const [id,min,max] of [['axisX',o.width/2,draft.w-o.width/2],['axisY',o.height/2,draft.h-o.height/2],...values.map((_,i)=>['gap'+i,0,i<2?draft.w-o.width:draft.h-o.height])]){
 $(id).min=min;$(id).max=max
 }
 }
 if(side){
 const s=span(draft,o)
 Object.assign($('slide'),{min:s.min,max:s.max,value:s.offset})
 $('rangeText').textContent='Отступ до начала выреза · '+s.min+'–'+s.max+' мм'
 }
 values.forEach((v,i)=>{const el=$('gap'+i);if(el&&el!==document.activeElement)el.value=v})
 const mm=margins(draft,o)
 $('readout').textContent=side?sides[o.edge]+' · вдоль края '+o.group.size+' мм · глубина '+o.group.depth+' мм':
 'Центр от левого края '+o.x+' мм, сверху '+o.y+' мм'+(o.d?' · Ø'+o.d+' мм':'')
 $('hint').textContent=side?'Тяните вырез для перемещения, оранжевую точку — для изменения глубины.':(['oval','circle','round'].includes(draft.shape)?'Отступы отсчитываются от габаритного прямоугольника. ':'')+(o.d?'До края отверстия · слева '+mm[0]+', сверху '+mm[2]+' мм.':'Перемещайте по X и Y. У кромки вырез станет боковым.')
}
function zoomPlan(level){
 zoom=bounds(level,1,6)
 const o=currentPart(),k=Math.min(480/draft.w,270/draft.h)
 const x=o?300+(o.x-draft.w/2)*k:300,y=o?180+(o.y-draft.h/2)*k:180
 const w=640/zoom,h=410/zoom
 viewport=zoom===1?null:[bounds(x-w/2,-20,620-w),bounds(y-h/2,-25,385-h),w,h]
 paint()
}
function adjustSize(key,value){
 const o=currentPart()
 const previous=geometry(draft).filter(a=>a.group===o.group&&a.edge>=0).map(a=>[a,span(draft,a).offset])
 o.group[key]=+value
 if(key==='size')for(const [a,offset] of previous)slideCut(draft,a,offset)
 paint()
}
function plan(a,active=-1,iso=false,plain=false){
 const w=a.w||1,h=a.h||1,k=Math.min(480/w,270/h),W=w*k,H=h*k
 const x=(600-W)/2,y=(360-H)/2,ls=geometry(a)
 const shape=['oval','circle'].includes(a.shape)?`<ellipse cx="${W/2}" cy="${H/2}" rx="${W/2}" ry="${H/2}"/>`:`<rect width="${W}" height="${H}" rx="${a.shape==='round'?k*a.radius:0}"/>`
 const tint=['#c5e9e9','#aec8d7','#a9dcd4','#edc08b','#d5e4ec','#e2f5fc','#8397a3','#e7eeee','#bfdede'][catalog[a.m][a.v][1]]
 const selected=ls[active]
 const pieces=ls.map((o,i)=>{
 const X=o.x*k,Y=o.y*k
 const outline=o.d?`<circle r="${o.d*k/2}"/>`:`<rect x="${-o.width*k/2}" y="${-o.height*k/2}" width="${o.width*k}" height="${o.height*k}"/>`
 return `<g transform="translate(${X} ${Y})" data-part="${i}" style="cursor:grab" stroke="${i===active?'#ba4900':'#00596a'}" stroke-width="${active>=0&&zoom>=3?0.9:1.8}" fill="${i===active?'#ffdead':'white'}">${outline}
 <circle r="19" fill="transparent" stroke="none"/><path d="M-5 0H5M0 -5V5" stroke-width="1" visibility="${active>=0&&zoom>=3?'hidden':'visible'}"/>
 ${plain||active>=0&&zoom>=3?'':`<text x="${X>W-25?-14:14}" y="${Y<20?23:-10}" font-size="16" stroke="white" paint-order="stroke" fill="#00405a" font-weight="700">${i+1}</text>`}</g>`
 }).join('')
 return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="${active>=0?(viewport||[-20,-25,640,410]).join(' '):'0 0 600 360'}" role="img" aria-label="Чертёж детали ${w} на ${h} мм">
 <g transform="${iso?'translate(300 177) matrix(.76 .32 -.72 .44 0 0) translate(-'+W/2+' -'+H/2+')':'translate('+x+' '+y+')'}">
 ${iso?'<g transform="translate(6 7)" fill="#538b93">'+shape+'</g>':''}
 <g fill="${tint}" fill-opacity="${plain?.48:.93}" stroke="${a.bevel?'#de6600':'#007a79'}" stroke-width="${a.bevel?5:a.edge?3:1.6}">${shape}</g>
 ${selected?`<path d="M0 ${selected.y*k}H${selected.x*k}V0" fill="none" stroke="#ad4e00" stroke-width="2" stroke-dasharray="6 4"/>`:''}
 ${pieces}
 ${selected?dimensionLines(a,selected,k,W,H):''}
 ${iso||plain?'':`<g stroke="#37707b" stroke-width="1.5" fill="none"><path d="M0 -9v-12M0 -15H${W}m0 -6v12M-9 0h-12M-15 0V${H}m-6 0h12"/></g>
 <g fill="#00405a" text-anchor="middle" font-size="19" font-weight="600"><text x="${W/2}" y="-23">${w} мм</text><text transform="translate(-24 ${H/2}) rotate(-90)">${h} мм</text></g>`}
 </g></svg>`
}
function visual(){
 const custom=p.shape&&p.shape!=='rect'||p.holes.length||p.cuts.length||p.hinge
 if(viewMode==='flat'||custom)return plan(p,-1,viewMode==='iso')
 return drawing()
}
function shapeInputs(a){
 return `<div class="row"><label>Форма<select onchange="changeShape(this.value)">${Object.entries(shapes).map(([v,n])=>'<option value="'+v+'" '+((a.shape||'rect')===v?'selected':'')+'>'+n+'</option>').join('')}</select></label>
 ${a.shape==='round'?field('Радиус, мм','draft.radius',a.radius,'paint()'):''}</div>
 <div class="row">${field(a.shape==='circle'?'Диаметр, мм':'Ширина, мм','draft.w',a.w,a.shape==='circle'?'draft.h=draft.w;paint()':'paint()')}${a.shape!=='circle'?field('Длина, мм','draft.h',a.h,'paint()'):''}</div>`
}
function changeShape(v){
 draft.shape=v
 if(v==='circle')draft.h=draft.w
 if(v==='round')draft.radius??=20
 studioUI()
}
let studioConfirm=null
function openStudio(part=p,index=0,confirm=null){
 studioConfirm=confirm
 zoom=1;viewport=null;toCenter=true
 draft=structuredClone(part);chosen=geometry(draft).length?index:-1
 show('Чертёж детали','<div id="studio"></div>')
 if(confirm)backTo('К списку деталей',batchList)
 modal.classList.add('editorDialog')
 modal.addEventListener('close',()=>{modal.classList.remove('editorDialog');drag=null},{once:true})
 studioUI()
}
function studioUI(){
 const ls=geometry(draft),o=ls[chosen]
 const expanded=$('precision')?.open,dimensions=$('dimensionPanel')?.open&&$('precision')
 $('studio').innerHTML=`<div class="canvasBox"><div class="zoomTools"><span>Вид спереди · мм</span><button aria-label="Уменьшить" onclick="zoomPlan(zoom/2)">−</button><button id="scale" onclick="zoomPlan(1)">100%</button><button aria-label="Увеличить" onclick="zoomPlan(zoom*2)">+</button></div><div id="board"></div><div id="featureZoom" aria-label="Увеличить элемент"></div><b id="readout"></b><small id="hint">Добавьте отверстие или вырез. Нажмите на элемент, чтобы настроить размеры.</small><div class="error" role="alert" id="conflict"></div><button hidden class="link" id="rotateCut" onclick="rotateCut()">Повернуть вырез на 90°</button>
 
 <div class="toolRow"><button class="outline" onclick="insertPart('hole')">＋ Отверстие</button><button class="outline" onclick="insertPart('cut')">＋ Вырез</button></div>
 <details class="templates"><summary>Готовые шаблоны</summary><label>Шаблон<select onchange="insertPart(this.value)"><option value="">Добавить к чертежу…</option><option value="top">Два отверстия сверху</option><option value="four">Четыре по углам</option><option value="center">По центру</option>${[0,2].includes(draft.m)&&draft.t>=4&&draft.t<=6?'<option value="left">Две петли слева</option><option value="right">Две петли справа</option>':''}</select></label></details>
 </div><div class="params">
 ${ls.length?`<label class="chooseFeature" ${ls.length<2?'hidden':''}>Элемент<select id="elementChoice" onchange="chosen=+this.value;zoom=1;viewport=null;studioUI()">${ls.map((v,i)=>'<option value="'+i+'" '+(i===chosen?'selected':'')+'>№'+(i+1)+' · '+describeFeature(v).split(' · X')[0]+'</option>').join('')}</select></label>`:''}
 ${o?`
 ${o.type==='cut'?`<label class="chooseSide">Расположение<select id="sideChoice" onchange="moveSide(+this.value)">${['Внутри',...sides].map((s,i)=>'<option '+(o.edge===i-1?'selected':'')+' value="'+(i-1)+'">'+s+'</option>').join('')}</select></label><div class="row">${parameter('Ширина','size',o.group.size)}${parameter('Глубина','depth',o.group.depth)}</div>`:o.type==='hole'?parameter('Диаметр','d',o.d):'<p>Salice Mini 600 · Ø26 мм</p>'}
 <div id="shortPosition"></div>
 <details id="precision" ${expanded?'open':''}><summary>Точные настройки</summary>
 ${measureInputs(o)}
 </details>
 ${o.group.q>1?'<small>Размеры и сторона меняются для всей группы. Координаты задаются отдельно.</small>':''}
 <div class="more">${link('Удалить элемент','deleteFeature()')}</div>`:'<p>Выберите шаблон или добавьте элемент вручную.</p>'}
 <details id="dimensionPanel" ${!o||dimensions?'open':''}><summary>Форма и размеры стекла</summary>${shapeInputs(draft)}</details>

 <div class="studioBottom"><div id="draftPrice"></div><button id="applyDrawing" class="primary" onclick="applyDrawing()">${studioConfirm?'Подтвердить деталь':'Применить чертёж'}</button></div></div>`
 if(o){

 const basic=$('shortPosition')

 basic.className='shortGrid'
 if(!o.d){
 const axis=document.createElement('label')
 axis.innerHTML='Отступ от края, мм<input id="mainOffset" type="number" step="0.1" min="0">'
 axis.querySelector('input').oninput=e=>{if(e.target.value!=='')slideCut(draft,currentPart(),+e.target.value);paint()}
 basic.append(axis)
 }
 for(const i of [0,2]){
 const el=$('gap'+i)
 if(el.disabled)continue
 el.parentElement.firstChild.textContent=(o.d&&toCenter?['Центр слева','Центр сверху'][i/2]:['Отступ слева','Отступ сверху'][i/2])+', мм'
 basic.append(el.parentElement)
 }
 }
 paint()
}
function parameter(name,key,v){
 return `<label>${name}, мм<input id="measure-${key}" type="number" min="1" max="9999" value="${v}" oninput="adjustSize('${key}',this.value)" required></label>`
}
function moveSide(edge){
 setSide(currentPart().group,edge)
 zoom=1;viewport=null
 studioUI()
}
function insertPart(kind){
 if(!kind)return
 zoom=1;viewport=null
 const {w,h}=draft
 let g
 if(kind==='cut'){
 g={kind:0,side:0,size:Math.min(50,Math.floor(w/limits.divisor)),depth:Math.min(30,Math.floor(h/limits.divisor)),q:1}
 draft.cuts.push(g)
 }else if(['left','right'].includes(kind)){
 draft.hinge=g={...furnitureHinge,q:2,right:kind==='right'}
 }else{
 const dx=Math.round(w*.12),dy=Math.round(h*.12)
 const coords=kind==='four'?[[dx,dy],[w-dx,dy],[dx,h-dy],[w-dx,h-dy]]:kind==='top'?[[dx,dy],[w-dx,dy]]:[[w/2,h/2]]
 g={d:10,q:coords.length,points:coords.map(([x,y])=>({x,y}))}
 draft.holes.push(g)
 }
 chosen=geometry(draft).findIndex(o=>o.group===g)
 studioUI()
}
function deleteFeature(){
 const ls=geometry(draft),o=ls[chosen],g=o.group
 g.points=ls.filter(v=>v.group===g&&v.i!==o.i).map(({x,y})=>({x,y}))
 if(--g.q===0){
 if(o.type==='hinge')delete draft.hinge
 else {const arr=o.type==='hole'?draft.holes:draft.cuts;arr.splice(arr.indexOf(g),1)}
 }
 chosen=Math.min(chosen,ls.length-2);studioUI()
}
function draftError(){
 if(![draft.w,draft.h,...draft.holes.map(x=>x.d),...draft.cuts.flatMap(x=>[x.size,x.depth])].every(n=>Number.isInteger(n)&&n>=1&&n<=9999))return 'Укажите целые размеры от 1 до 9999 мм.'
 if([...$('studio').querySelectorAll('input:not(:disabled)')].some(el=>!el.value||!el.validity.valid))return 'Проверьте значения полей.'
 return geometryError(draft,true)
}
function paint(){
 syncMeasurements()
 $('scale').textContent=Math.round(zoom*100)+'%'
 const issue=draftError()
 if(issue){for(const input of $('studio').querySelectorAll('input:invalid')){const group=input.closest('details');if(group)group.open=true}}
 $('board').innerHTML=plan(draft,chosen)
 $('featureZoom').innerHTML=featureButtons()
 const cut=currentPart()
 const r=calc(draft)
 const canTurn=!issue&&cut?.type==='cut'&&cut.edge<0&&needsCutReview(draft,cut.group)&&cut.height<=draft.w/limits.divisor&&cut.width<=draft.h/limits.divisor
 $('rotateCut').hidden=!canTurn
 $('conflict').textContent=issue||(r.review?riskText():'')
 $('applyDrawing').disabled=!!issue
 $('applyDrawing').textContent=r.review?'Отдельный запрос':studioConfirm?'Подтвердить деталь':'Применить чертёж'
 const item=currentPart()
 if(item?.type==='cut'&&!issue){
 const position=draft.cuts.indexOf(item.group)
 const fee=r.lines[r.lines.length-draft.cuts.length+position][1]
 $('readout').textContent+=' · '+(fee===null?'По запросу':money(gross(fee*draft.n)))
 }
 $('draftPrice').textContent=issue||r.review?'':'Общая цена · '+money(gross(r.net))+(r.quote?' + услуги по запросу':'')
}

function applyDrawing(){
 if(draftError())return
 geometry(draft).forEach(o=>positionFeature(o,o.x,o.y))
 if(calc(draft).review){
 const batch=!!studioConfirm,previous=dialogBack
 studioConfirm=null;modal.classList.remove('editorDialog')
 if(!batch){p=draft;manual=materialChosen=true;render()}
 riskRequest(draft,batch?scanBatch?.file:uploadFile,batch)
 if(previous&&!batch)backTo('К эскизу и размерам',previous)
 return
 }
 if(studioConfirm){const done=studioConfirm;studioConfirm=null;modal.classList.remove('editorDialog');done(draft);return}
 p=draft;manual=materialChosen=true;viewMode='flat';modal.close();render()
}

document.addEventListener('pointerdown',e=>{
 const board=e.target.closest('#board')
 if(!board||drag)return
 const target=e.target.closest('[data-part]'),depth=!!e.target.closest('[data-depth]')
 if(!target&&!depth&&!viewport)return
 e.preventDefault()
 if(target)chosen=+target.dataset.part
 const svg=board.querySelector('svg'),inv=svg.getScreenCTM().inverse()
 const o=currentPart()
 drag={id:e.pointerId,inv,start:new DOMPoint(e.clientX,e.clientY).matrixTransform(inv),o,depth,pan:!target&&!depth,viewport,initial:o?.group.depth}
 modal.setPointerCapture(e.pointerId)
 if(document.activeElement?.tagName==='INPUT')document.activeElement.blur()
 if(target)studioUI()
})
document.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.id)return
 const {w,h}=draft,k=Math.min(480/w,270/h)
 const {o,start,inv,initial}=drag,point=new DOMPoint(e.clientX,e.clientY).matrixTransform(inv)
 const dx=(point.x-start.x)/k,dy=(point.y-start.y)/k
 if(drag.pan){
 const [x,y,vw,vh]=drag.viewport
 viewport=[bounds(x-dx*k,-20,620-vw),bounds(y-dy*k,-25,385-vh),vw,vh]
 }else if(drag.depth){
 const value=initial+[dy,-dx,-dy,dx][o.edge]
 o.group.depth=bounds(Math.round(value),1,Math.max(1,(o.edge%2?w:h)-1))
 $('measure-depth').value=o.group.depth
 }else if(o.type==='cut'){
 moveCut(draft,currentPart(),o.x+dx,o.y+dy,Math.min(7,4/(k*zoom)))
 }else{
 const u=o.width/2+.1,v=o.height/2+.1
 positionFeature(o,bounds(o.x+dx,u,w-u),bounds(o.y+dy,v,h-v))
 }
 paint()
})
for(const ev of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(ev,e=>{if(e.pointerId===drag?.id)drag=null})


function featureZoom(i){
 chosen=i
 studioUI()
 zoomPlan(4)
}
function featureButtons(){
 const items=geometry(draft)
 if(!items.length||items.length>4)return ''
 return items.map((o,i)=>`<button type="button" aria-pressed="${chosen===i}" onclick="featureZoom(${i})">${o.d?'◯ '+(o.type==='hinge'?'Петля':'Отверстие')+' Ø '+o.d:'⊔ Вырез '+o.width+' × '+o.height} мм</button>`).join('')
}
function rotateCut(){
 const g=currentPart().group
 ;[g.size,g.depth]=[g.depth,g.size]
 zoom=1;viewport=null;studioUI()
}
