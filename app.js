const $=id=>document.getElementById(id), modal=$('modal')
const icons={help:'M12 22a10 10 0 1 1 0-20 10 10 0 1 1 0 20M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1',mail:'M2 5h20v14H2zM2 6l10 7L22 6',bag:'M4 7h16l1 14H3zM8 9V6a4 4 0 0 1 8 0v3',check:'M5 12l5 5L20 7',expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',plus:'M4 12h16M12 4v16',down:'M6 9l6 6 6-6',info:'M12 22a10 10 0 1 1 0-20 10 10 0 1 1 0 20M12 11v5m0-9v.3'}
const icon=(i,n=20)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[i]}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)))
const num=(n,k=2)=>n.toLocaleString('ru-RU',{maximumFractionDigits:k,minimumFractionDigits:k})
const money=n=>n==null?'По запросу':num(n)+' €', gross=n=>grossCents(n)/100
const line=(a,b)=>`<div class="line"><span>${a}</span><b>${b}</b></div>`
let p=piece(),cart=JSON.parse(localStorage[previewCartKey]||'[]'),editing=-1,more=false,zone=0
for(const item of cart)if(item.bevel)item.edge=3
const sample=i=>`<i class="sample" style="background-position:${[.35,50,99.65][i%3]}% ${[.35,50,99.65][Math.floor(i/3)]}%"></i>`
const opt=(active,action,html,cl='')=>`<button class="option ${cl} ${active?'selected':''}" aria-pressed="${active}" onclick="${action}">${html}</button>`
const link=(text,action)=>`<button class="link ${/^(Удалить|Убрать)/.test(text)?'danger':''}" onclick="${action}">${text}</button>`
const info=t=>`<div class="info">${icon('info',17)}${t}</div>`
const ways=document.querySelector('.startWays')
let manual=location.hash.startsWith('#part='),materialChosen=manual
function startManual(){
 manual=materialChosen=true
 render()
 document.querySelector('.picks').scrollIntoView({block:'center'})
}
function choose(m,v=0){
 materialChosen=true
 const rates=catalog[m][v][2]
 if(!Object.keys(rates).length)return specialRequest(m,v,0)
 if(m!==p.m){p={...piece(),w:p.w,h:p.h,n:p.n};more=false}
 Object.assign(p,{m,v,t:rates[p.t]?p.t:rates[4]?4:+Object.keys(rates)[0]})
 render()
}
function field(name,key,value,action='update()',max=9999){
 return `<label>${name}<input type="number" min="1" max="${max}" value="${value||''}" oninput="${key}=+this.value;${action}" required></label>`
}
const check=(name,key,val)=>`<label><input type="checkbox" ${val?'checked':''} onchange="${key}=this.checked;render()">${name}</label>`
const stepper=(key,n,fn)=>`<div class="qty"><button aria-label="Уменьшить" onclick="${key}=Math.max(1,${key}-1);${fn}">−</button><input aria-label="Количество" type="number" min="1" max="999" value="${n||''}" oninput="${key}=+this.value;${fn}"><button aria-label="Увеличить" onclick="${key}=Math.min(999,${key}+1);${fn}">+</button></div>`
function edgePic(i){return `<svg viewBox="0 0 110 56"><path fill="#d2eeef" d="M5 26L39 4h66L73 26z"/><path fill="#a0ced0" d="M73 26l32-22v21L73 49z"/><rect x="5" y="26" width="68" height="23" rx="${i*1.6}" fill="${['#80bbb8','#94c4c6','#c4dcde','#489f9e'][i]}" stroke="#569899"/><path stroke="white" opacity=".8" stroke-width="${[1,3,2,4][i]}" d="M8 30h62M8 45h62"/>${i===3?'<path fill="white" opacity=".6" d="M23 47l16-20h9L32 47z"/>':''}</svg>`}
function cutPicture(central){
 return `<svg viewBox="0 0 110 72" width="93" aria-hidden="true">
 <path fill="#cbebeb" fill-rule="evenodd" stroke="#007a79" stroke-width="2" d="${central?'M6 6h98v60H6z M40 24h30v24H40z':'M6 6h98v60H6V48h30V24H6z'}"/>
 <path fill="#fea12f33" stroke="#de6600" stroke-width="2" stroke-dasharray="4 2" d="M${central?40:6} 24h30v24h-30z"/></svg>`
}
function bevelPicture(){
 return `<svg width="124" viewBox="0 0 130 76" aria-label="Кромка со скосом под 45 градусов">
 <path d="M20 24L44 7H124L100 24Z" fill="#bce3e4"/>
 <path d="M86 38L100 24L124 7V34L86 51Z" fill="#459b9b"/>
 <path d="M6 38H86V51H6Z" fill="#8dc9c9"/>
 <path d="M6 38L20 24H100L86 38Z" fill="#ffce91" stroke="#de6600" stroke-linejoin="round"/>
 <path d="M46 31L59 62H75" stroke="#a94b00" fill="none"/><circle cx="46" cy="31" r="2" fill="#a94b00"/>
 <text x="79" y="68" font-size="16" fill="#00405a">45°</text></svg>`
}
function specialList(m,v){
 if(!special[m].length)return ''
 const selected=v>=stockCount[m]
 return `<details class="special" ${selected?'open':''}><summary>${'Под заказ · '+special[m].length}</summary>
 <div class="grid types">${special[m].map(([name,img],i)=>opt(v===i+stockCount[m],'choose('+m+','+(i+stockCount[m])+')',sample(img)+'<div>'+name+'<small>По запросу</small></div>')).join('')}</div>
 </details>`
}
function specialRequest(m,v,t){
 const name=materials[m]+' · '+catalog[m][v][0]+(t?' · '+t+' мм':'')
 const hint='Цену и срок изготовления уточним по вашему эскизу.'
 modal.classList.add('specialRequest')
 show('Быстрый запрос',link('← Вернуться к выбору','modal.close()')+
   '<div class="notice"><b>'+name+'</b><p>Под заказ · '+hint+'</p></div>'+contacts(true))
 modal.querySelector('form').dataset.selection=JSON.stringify({m,v,t:t||null,material:materials[m],variant:catalog[m][v][0],onRequest:true})
 modal.addEventListener('close',()=>modal.classList.remove('specialRequest'),{once:true})
}
function jumpServices(){
 const section=document.querySelector('.services')
 if(section){section.scrollIntoView({block:'start'});section.querySelector('button').focus({preventScroll:true})}
}
function shapeChoices(){
 const icons={rect:'<rect x="2" y="3" width="28" height="18"/>',round:'<rect x="2" y="3" width="28" height="18" rx="6"/>',circle:'<circle cx="16" cy="12" r="10"/>',oval:'<ellipse cx="16" cy="12" rx="14" ry="9"/>'}
 return '<div class="shapeChoices" role="group" aria-label="Форма детали">'+Object.entries(shapes).map(([k,n])=>opt((p.shape||'rect')===k,"pickShape('"+k+"')",'<svg aria-hidden="true" viewBox="0 0 32 24" width="32" height="24" shape-rendering="geometricPrecision" fill="#c6eae9" stroke="#007a79" stroke-width="2">'+icons[k]+'</svg>'+n)).join('')+'</div>'
}
let previousHeight
function pickShape(shape){
 if(shape===p.shape)return
 if(shape==='circle'){previousHeight={part:p,h:p.h};p.h=p.w}
 else if(p.shape==='circle'&&previousHeight?.part===p)p.h=previousHeight.h
 p.shape=shape
 if(shape==='round')p.radius??=Math.max(1,Math.min(20,Math.floor(Math.min(p.w,p.h)/2)))
 viewMode='flat'
 render()
}
function removeBevel(){
 p.bevel=false
 p.edge=p.beforeBevel??3
 delete p.beforeBevel
 render()
}
function render(){
 if(p.bevel)p.edge=3
 $('drawStart').hidden=!manual||p.m===4
 $('builder').classList.toggle('choosing',!manual)
 $('summary').hidden=!manual
 ways.remove()
 const {m,v,t}=p,variants=catalog[m],rates=variants[v][2]
 $('editor').innerHTML=`<section>${cart.length?'<h3 class="pieceTitle">'+(editing<0?'Новая деталь № '+(cart.length+1):'Изменение детали № '+(editing+1))+'</h3>':''}<div class="between start"><h2><span>1</span>Материал</h2><button class="assist" onclick="guide()">${icon("help",17)} Подобрать по назначению</button></div>
 <div class="grid">${materials.map((name,i)=>opt(materialChosen&&i===m,'choose('+i+')',sample(i)+'<b>'+(i===3?'Каминное и противо&shy;пожарное':name)+'</b>'+(materialChosen&&i===m?'<i class="tick">'+icon('check',15)+'</i>':''),'mat')).join('')}</div>
 </section>
 <section class="method"><div class="between"><h2><span>2</span>${manual?"Параметры детали":"Как продолжить?"}</h2>${manual?link("Сменить способ","manual=false;render();window.scrollTo(0,0)"):""}</div><div class="picks">
 <details class="pick" name="materialPick"><summary>${sample(variants[v][1])}<span><small>Тип · ${money(gross(calc(p).rate))}/м²</small>${variants[v][0]}</span>${icon('down',17)}</summary>
 <div class="pickOptions">
 <div class="between"><h3>Тип ${m===1?'зеркала':m===4?'стеклопакета':'стекла'}</h3>${link(icon('help',17)+(m===3?' Что учесть?':' В чём разница?'),'typesHelp()')}</div>
 <div class="grid types">${variants.slice(0,stockCount[m]).map(([name,img,r],i)=>opt(i===v,'choose('+m+','+i+')',sample(img)+'<div>'+name+'<small>'+(r[t]?'':'от ')+money(gross(r[t]?(r[t]+(m===2?temper[t]:0)):Math.min(...Object.entries(r).map(([k,b])=>b+(m===2?temper[k]:0)))))+'/м²</small></div>')).join('')}</div>
 ${specialList(m,v)}
 </div></details>
 <details class="pick" name="materialPick"><summary><span><small>Толщина</small>${t} мм</span>${icon('down',17)}</summary>
 <div class="pickOptions"><div class="between"><h3>Толщина</h3>${link(icon('help',17)+' Как выбрать?','thickness()')}</div>
 <div class="flex thickness">${Object.keys(rates).map(k=>opt(+k===t,'p.t='+k+';render()',k+' мм')).join('')}</div>
 ${info(m===4?'Минимальная площадь для расчёта — '+limits.glazing.toLocaleString('ru-RU')+' м².':m===2?'Закалка рассчитывается минимум за '+limits.hardening.toLocaleString('ru-RU')+' м² на деталь.':m===1?'Для настенного зеркала часто выбирают 4–6 мм.':m===3?'Для камина проверьте требования производителя. Для противопожарной конструкции нужно подтвердить соответствие стекла требованиям проекта.':t===4?'4 мм — частый выбор для окон и рамок.':'Подбор зависит от размеров, нагрузки и крепления.')}
 ${specialThickness([m,v]).length?`<details class="special" ${requestOnly(p)?'open':''}><summary>Другие толщины под заказ</summary><div class="flex">${specialThickness([m,v]).map(k=>opt(false,'specialRequest('+m+','+v+','+k+')',k+' мм')).join('')}</div></details>`:''}</div></details>
 </div>
 ${m===3?info('Для противопожарной конструкции подтвердите соответствие требованиям проекта.'):''}
 ${m===2||m===4?info('Минимальная площадь для расчёта '+(m===2?'закалки':'стеклопакета')+' — '+(m===2?limits.hardening:limits.glazing).toLocaleString('ru-RU')+' м².'):''}
 </section>
 <section class="dimensions"><div class="between"><h2><span>3</span>${m===4?'Размеры и количество':'Форма и размеры'}</h2>${m!==4?link('Чертёж','openStudio()'):''}</div>${m===4?'':shapeChoices()}${p.shape==='round'?field('Радиус углов, мм','p.radius',p.radius):''}<div class="row">${field(p.shape==='circle'?'Диаметр, мм':'Ширина, мм','p.w',p.w,p.shape==='circle'?'p.h=p.w;update()':'update()')}${p.shape==='circle'?'':field('Длина, мм','p.h',p.h)}<div><label>Количество</label>${stepper('p.n',p.n,'update()')}</div></div></section>
 ${m===4?info('Нестандартные стеклопакеты и обработка — по запросу.'):`<section class="services"><h2><span>4</span>Дополнительные услуги</h2>
 <button class="edgePick" onclick="edgeDialog()">${edgePic(p.edge)}<span><small>Обработка края</small>${['Без обработки · острый край','Техническая шлифовка','Матовая шлифовка','Полировка'][p.edge]}</span>${icon('down',18)}</button>
 <div class="addons">
 ${addOns.map((a,i)=>opt(p.extras?.includes(i),'toggleAdded('+i+')',(p.extras?.includes(i)?'✓ ':'＋ ')+a.name)).join('')}
 ${!p.bevel?link(icon('plus',16)+' Фацет',"addService('bevel')"):''}
 ${m===1&&!p.film?link(icon('plus',16)+' Защитная плёнка',"addService('film')"):''}
 ${[0,2].includes(m)&&!p.hinge?link(icon('plus',16)+' Под петлю',"addService('hinge')"):''}
 ${link(icon('plus',16)+(p.holes.length?' Ещё отверстие':' Отверстие'),"addService('hole')")}
 ${link(icon('plus',16)+(p.cuts.length?' Ещё вырез':' Вырез'),"addService('cut')")}
 </div>
 ${p.bevel?`<div class="bevel">${bevelPicture()}<span>Фацет<small>Скос под 45° по периметру</small></span>${link('Убрать','removeBevel()')}</div>`:''}
 ${p.film?`<div class="entry between film">Защитная плёнка ${link('Убрать','p.film=false;render()')}</div>`:''}
 ${p.hinge?hingeOption():''}
 ${p.holes.length||p.cuts.length?'<small class="optional">Укажите размеры и количество для одной детали.</small>':''}
 ${p.holes.map((h,i)=>`<div class="entry hole"><div class="between">Отверстия ${link('Удалить','p.holes.splice('+i+',1);render()')}</div><div class="row">${field('Диаметр, мм','p.holes['+i+'].d',h.d)}${field('Количество','p.holes['+i+'].q',h.q)}</div><div class="more">${link('Отступы на чертеже','editGroup(p.holes['+i+'])')}</div></div>`).join('')}
 ${p.cuts.map((c,i)=>{const k='p.cuts['+i+'].';return `<div class="entry cut"><div class="between">Вырез ${link('Удалить','p.cuts.splice('+i+',1);render()')}</div><div class="cutChoices">${cuts.map((type,j)=>opt(c.kind===j,'setSide(p.cuts['+i+'],'+(j?-1:0)+');render()',cutPicture(j)+'<b>'+type+'</b><small>'+(j?'Внутри полотна':'От края полотна')+'</small>')).join('')}</div>${cutSettings(c,i)}${c.hinge?check('Индивидуальный вырез под петлю',k+'hinge',true):''}<small>Размеры выреза — до ${divisionLabel()} соответствующей стороны.</small></div>`}).join('')}
 ${p.holes.length||p.cuts.length||p.hinge?link('Уточнить позиции на чертеже','openStudio()'):''}
 <small class="optional important">Для заявки понадобится фото или PDF с размерами.</small></section>`}
 <div class="floating between" id="mobile"></div>`
 if(!manual)$('editor').querySelector('.method').append(ways)

 update()
}
function editGroup(group){
 const index=geometry(p).findIndex(o=>o.group===group)
 if(index>=0)openStudio(p,index)
}
function cutSettings(c,i){
 const key='p.cuts['+i+']'
 const o=geometry(p).find(a=>a.group===c)
 if(!o)return ''
 const s=span(p,o)
 return (c.kind?'':`<label>Сторона стекла<select onchange="setSide(${key},+this.value);render()">${sides.map((n,j)=>'<option value="'+j+'" '+(o.edge===j?'selected':'')+'>'+n+'</option>').join('')}</select></label>`)+
 `<div class="row">${field('Ширина, мм',key+'.size',c.size)}${field('Глубина, мм',key+'.depth',c.depth)}${field('Количество',key+'.q',c.q)}</div>
 ${!c.kind&&c.q===1?`<label>До начала выреза ${s.vertical?'сверху':'слева'}, мм<input type="number" step="0.1" min="0" value="${s.offset}" onchange="slideCut(p,geometry(p).find(a=>a.group===${key}),+this.value);update()"></label>`:''}
 <div class="more">${link('Положение на чертеже','editGroup('+key+')')}</div>`
}
function toggleAdded(i){
 p.extras??=[]
 p.extras=p.extras.includes(i)?p.extras.filter(k=>k!==i):[...p.extras,i]
 render()
}
function edgeDialog(){
 if(p.bevel)return show('Полировка края','<p>Для фацета нужна полировка. Чтобы выбрать другую обработку, уберите фацет.</p>'+link('Убрать фацет и выбрать край','removeBevel();edgeDialog()'))
 show('Обработка края',`<div class="grid edges">${edges.map((e,i)=>opt(i===p.edge,'p.edge='+i+';modal.close();render()',edgePic(i)+e+'<small>'+['Острый край','Сняты острые грани','Ровный матовый торец','Гладкий блестящий торец'][i]+'</small>')).join('')}</div>
 ${info('Обработка по всему периметру. Для открытых краёв выберите шлифовку или полировку.')}
`)
}
function addService(kind){
 if(kind==='hole')p.holes.push({d:10,q:1})
 if(kind==='cut')p.cuts.push({kind:0,side:0,size:50,depth:30,q:1})
 if(kind==='hinge'||kind==='bevel'){
 const unavailable=kind==='hinge'&&(p.t<furnitureHinge.min||p.t>furnitureHinge.max)
 const preview=kind==='hinge'?hingeOption().replace(/<input[^>]*>/,''):'<div class="bevel">'+bevelPicture()+'<span>Скос под 45° по периметру. Полировка края обязательна и автоматически войдёт в расчёт.</span></div>'
 const action=unavailable?link('К выбору толщины','showThickness()'):`<button class="primary" onclick="confirmExtra('${kind}')">Добавить</button>`
 show(kind==='hinge'?'Под мебельную петлю':'Фацет',preview+action)
 return
 }
 if(kind==='film')p.film=true
 render()
 focusService(kind)
}
function showThickness(){
 modal.close()
 const picker=document.querySelector('.pick:last-child')
 picker.open=true
 picker.scrollIntoView({block:'center'})
}
function confirmExtra(kind){
 modal.close()
 if(kind==='hinge')return toggleHinge(true)
 p.beforeBevel=p.edge;p.bevel=true;p.edge=3
 render()
 focusService('bevel')
}
function focusService(kind){
 const el=Array.from(document.querySelectorAll('.'+kind)).at(-1)
 el.scrollIntoView({block:'center'})
}
function drawing(){
 const a=Math.min(1,p.w/p.h||1),b=Math.min(1,p.h/p.w||1),x=190*a,y=105*b
 return `<svg width="100%" viewBox="0 0 360 245"><defs><linearGradient id="glass" x2="1" y2=".6"><stop stop-color="#f8ffff"/><stop offset=".38" stop-color="#b2e2e4"/><stop offset=".4" stop-color="#eefeff"/><stop offset=".58" stop-color="#d8f6f7"/><stop offset=".6" stop-color="#b1dee1"/><stop offset="1" stop-color="#ecffff"/></linearGradient><filter id="blur"><feGaussianBlur stdDeviation="7"/></filter></defs>
 <g transform="translate(${180-(x-y)/2} ${48+(190-x)*.15+(105-y)*.31})"><g transform="matrix(1 .31 -1 .63 0 0)" stroke="#247f80">
 <rect y="20" width="${x}" height="${y}" filter="url(#blur)" fill="#43868a" opacity=".24"/>
 <rect x="5" y="5" width="${x}" height="${y}" fill="#549d99"/>
 <rect x="3" y="3" width="${x}" height="${y}" fill="#8bd0c1"/>
 <rect width="${x}" height="${y}" fill="url(#glass)" fill-opacity=".92"/>
 <rect width="${x}" height="${y}" fill="${['#7cc4c1','#8199b6','#66b0b0','#cb823a','#76a2b9','#d5edff','#364758','#ffffff','#a0d4da'][catalog[p.m][p.v][1]]}" opacity="${[1,3,6,7].includes(catalog[p.m][p.v][1])?.54:.1}"/>
 ${p.bevel?'<rect x="4" y="4" width="'+Math.max(0,x-8)+'" height="'+Math.max(0,y-8)+'" fill="none" stroke="#de6600" stroke-width="6" opacity=".65"/>':''}
 </g><g stroke="#547784" stroke-width="1" fill="#294a56" font-size="14" font-weight="600" text-anchor="middle">
 <g transform="translate(${-y} ${y*.63+26}) rotate(17.22)"><path fill="none" d="M0 -7v14M0 0h${x*1.047}v-7v14"/><text stroke="none" x="${x*.523}" y="19">${p.w} мм</text></g>
 <g transform="translate(-13 -14) rotate(-32.2)"><path fill="none" d="M0 -7v14M0 0h-${y*1.18}v-7v14"/><text stroke="none" x="${-y*.59}" y="-8">${p.h} мм</text></g></g></g></svg>`
}
function error(){
 if(p.shape==='round'&&!Number.isInteger(p.radius))return 'Укажите радиус в целых миллиметрах.'
 const ok=n=>Number.isInteger(n)&&n>=1&&n<=9999
 if(![p.w,p.h,p.n].every(ok)||p.n>999)return 'Укажите размеры 1–9999 мм и количество 1–999.'
 if(p.hinge){
 if(p.t<furnitureHinge.min||p.t>furnitureHinge.max)return 'Для Salice Mini 600 выберите стекло 4–6 мм или уберите петлю.'
 if(!ok(p.hinge.q)||p.hinge.q>999||p.w<=p.hinge.diameter+p.hinge.gap||p.h<=p.hinge.q*p.hinge.diameter)return 'Проверьте размеры дверцы и количество петель.'
 }
 if(p.holes.some(h=>!ok(h.q)||!ok(h.d)||h.d>=Math.min(p.w,p.h)))return 'Проверьте диаметр и количество отверстий.'
 if(p.cuts.some(c=>![c.q,c.size,c.depth].every(ok)))return 'Проверьте количество и размеры выреза.'
 return geometryError(p,true)
}
function priceLines(r,part){
 const groups=new Map()
 for(const [label,cost] of r.lines){
 const [name,count]=label.split(' × ')
 const key=name.startsWith('Ø')?'Отверстия '+name:name
 const row=groups.get(key)||{name:key,count:0,value:cost===null?null:0}
 if(count)row.count+=Number(count)*part.n
 if(cost!==null)row.value+=cost*part.n
 groups.set(key,row)
 }
 // Distribute fractional cents so the displayed rows match the VAT-inclusive total.
 const rows=Array.from(groups.values())
 const priced=rows.filter(row=>row.value!==null)
 for(const row of priced){
 const exact=row.value*(1+vat)*100
 row.cents=Math.floor(exact)
 row.fraction=exact-row.cents
 }
 let remainder=grossCents(r.net)-priced.reduce((sum,row)=>sum+row.cents,0)
 priced.sort((a,b)=>b.fraction-a.fraction)
 for(let i=0;i<remainder;i++)priced[i%priced.length].cents++
 if(remainder<0)priced.at(-1).cents+=remainder
 return rows.map(({name,count,cents})=>line(name+(count?' · '+count+' шт.':''),cents==null?nullLabel:money(cents/100))).join('')
}
function update(){
 document.querySelectorAll(".cut").forEach((el,i)=>{const f=el.querySelector('input[step="0.1"]'),o=geometry(p).find(a=>a.group===p.cuts[i]);if(f&&o&&document.activeElement!==f)f.value=span(p,o).offset})
 document.querySelectorAll('.cut').forEach((el,i)=>{const hint=el.lastElementChild;if(!hint||!p.cuts[i])return
 const risk=needsCutReview(p,p.cuts[i])
 hint.classList.toggle('danger',risk)
 hint.textContent=risk?riskText():'Размеры выреза — до '+divisionLabel()+' соответствующей стороны.'})
 const r=calc(p),err=error(),sum=err||requestOnly(p)?'—':r.review?'По запросу':money(gross(r.net)),action=r.review?'Отдельный запрос':editing<0?'Добавить деталь в заказ':'Сохранить изменения'
 $('bag').innerHTML=icon('bag',23)+'<span>'+cart.length+'</span>'

 $('summary').innerHTML=`<div class="between"><h2>Ваша деталь</h2><small>№ ${editing<0?cart.length+1:editing+1}</small></div><div class="preview"><button aria-label="Увеличить чертёж" onclick="show('Размеры детали',plan(p))">${icon('expand',17)}</button>${visual()}</div>
 <div class="viewTools">${link('3D',"viewMode='iso';update()")}${link('Чертёж',"viewMode='flat';update()")}${p.m===4?'':link('Редактировать','openStudio()')}</div>
 ${geometry(p).some(o=>o.auto)?info('Позиции примерные. Уточните их в редакторе или на эскизе.'):''}
 <div class="stats">${[['Толщина',p.t+' мм'],[p.n>1?'Площадь 1 шт.':'Площадь',num(r.area,r.area<.01?5:2)+' м²'],[p.n>1?'Вес 1 шт. ≈':'Вес ≈',num(r.weight,1)+' кг']].map(([a,b])=>'<div><small>'+a+'</small>'+b+'</div>').join('')}</div>
 <div class="rule"></div><h3>${catalog[p.m][p.v][0]} · ${p.t} мм</h3>
 ${line('Количество',p.n+' шт.')}
 ${r.review?'':priceLines(r,p)}
 <div class="rule"></div><div class="between total">${r.quote&&!r.review?"Рассчитано":"Общая цена"}<b>${sum}</b></div><small>Включая НДС ${limits.tax}% · без доставки</small>
 ${err?'<p class="error">'+err+'</p>':r.review?riskWarning():r.quote?info('Услуги по запросу в сумму не входят.'):''}
 ${!err&&!r.review?'<div class="viewTools">'+link('Скачать расчёт (PDF)','downloadPDF()')+link('Ссылка на деталь','sharePart()')+'</div>':''}
 <button class="primary" onclick="add()" ${err?'disabled':''}>${icon('plus')}${action}</button>${cart.length?'<button class="outline wide" onclick="order()">Посмотреть заказ ('+cart.length+')</button>':''}`


 $('mobile').innerHTML=`<button class="detailLink" onclick="$('summary').scrollIntoView()">${err?'Проверить':sum+(r.quote&&!r.review?' + услуги':'')}<small>Подробнее ↓</small></button>${p.m===4?'':link('＋ Услуги','jumpServices()')}<button class="primary" onclick="add()" ${err?'disabled':''}>${r.review?'Отдельный запрос':editing<0?'＋ Добавить деталь':'Сохранить'}</button>`
}

const nullLabel='По запросу'
let dialogBack=null
function dismissDialog(){
 if(dialogBack)dialogBack()
 else modal.close()
}
modal.addEventListener('cancel',e=>{if(dialogBack){e.preventDefault();dismissDialog()}})
function backTo(label,go){
 modal.querySelector('.returnSketch')?.remove()
 dialogBack=()=>{
  dialogBack=null;studioConfirm=null;drag=null
  modal.classList.remove('editorDialog')
  go()
 }
 const btn=document.createElement('button')
 btn.className='link returnSketch';btn.type='button';btn.textContent='← '+label
 btn.onclick=dismissDialog
 modal.firstElementChild.after(btn)
 modal.querySelector('.close').setAttribute('aria-label',label)
}
function show(title,html){
 dialogBack=null
 modal.innerHTML='<div class="between"><h2>'+title+'</h2><button class="close" aria-label="Закрыть" onclick="dismissDialog()">×</button></div>'+html
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function help(){show('Как заказать','<p>1. Выберите материал, толщину и размеры в миллиметрах.</p><p>2. Укажите обработку одной детали. Для одинаковых деталей измените количество.</p><p>3. Добавьте деталь в заказ. Для другой детали нажмите «Добавить ещё».</p><p>4. Выберите доставку, оставьте контакты и приложите чертёж. Итоговую цену подтвердит мастер.</p>'+link('У меня есть готовый чертёж →','quick()'))}
function typesHelp(){
 if(p.m===3)return show('Стекло по назначению','<p>Для каминов и печей укажите модель и размеры стекла.</p><p>Для противопожарной двери или перегородки приложите требования к конструкции и огнестойкости. Применимость стекла нужно подтвердить по документации на конструкцию.</p>')
 show('Типы материала','<p>Прозрачное стекло имеет лёгкий зелёный оттенок на торце. Осветлённое почти бесцветно и точнее передаёт цвета.</p><p>Серое и бронзовое уменьшают яркость света. Матовое рассеивает свет и скрывает детали. Узорчатое имеет рельефную поверхность.</p><p>Серебро — обычное зеркало. Цветные зеркала меняют оттенок отражения.</p><p>В стеклопакете 4/16/4 два стекла по 4 мм разделены камерой 16 мм.</p>')}
function thickness(){show('Как выбрать толщину?', '<p>Ориентиры для первого расчёта</p>'+[['Рамки для фото','2–3 мм'],['Оконное стекло','4 мм'],['Настенное зеркало','4–6 мм'],['Небольшие полки','6–8 мм'],['Душевые и перегородки','8–10 мм']].map(a=>line(...a)).join('')+'<p>Для полок укажите нагрузку и расстояние между опорами. Для душевых и перегородок уточните тип безопасного стекла и креплений у мастера до заказа.</p>'+link('Помочь с выбором →','quick()'))}

function hingeOption(){
 const c=p.hinge, i='salice', model=furnitureHinge
 const available=p.t>=model.min&&p.t<=model.max
 const shape='M7 6H89V74H7Z M14 40a15 15 0 1 0 30 0a15 15 0 1 0-30 0Z'
 const outline='<circle cx="29" cy="40" r="15"/>'
 const pane='<path fill-rule="evenodd" d="'+shape+'" fill="#c6eceb" stroke="#007a79" stroke-width="1.6"/><path d="M55 71L85 22V10L48 71Z" fill="#ffffff85"/>'
 return `<div class="hingeBox"><label class="hinge">
 <svg viewBox="0 0 232 100" role="img" aria-label="Пример выреза в стеклянной дверце до и после установки петли">
 <defs><linearGradient id="steel${i}" x2="0" y2="1"><stop stop-color="#88a2aa"/><stop offset=".35" stop-color="#f8ffff"/><stop offset=".7" stop-color="#bbcbd2"/><stop offset="1" stop-color="#8298a7"/></linearGradient></defs>
 ${pane}<g fill="#fea12f33" stroke="#de6600" stroke-dasharray="4 2" stroke-width="2">${outline}</g>
 <path d="M97 40h19m-6-6 6 6-6 6" stroke="#007a79" fill="none" stroke-width="2"/>
 <g transform="translate(139 0)">${pane}
 <rect x="-14" y="6" width="14" height="68" rx="1" fill="#e1bd93" stroke="#b48b64"/>
 <g fill="url(#steel${i})" stroke="#425e6d">
 <circle cx="29" cy="40" r="18"/>
 <rect x="-10" y="31" width="39" height="18" rx="4"/>
 <rect x="-3" y="25" width="10" height="30" rx="3"/>
 <circle cx="29" cy="40" r="5"/>
 <path d="M26 40h6"/></g></g>
 <g fill="#00405a" font-size="12" text-anchor="middle"><text x="47" y="93">Ø26 мм</text><text x="179" y="93">С петлёй</text></g></svg>
 <span>Под мебельную петлю<small>Salice Mini 600 · Ø26 мм<br>Для стекла 4–6 мм</small></span>
 <input type="checkbox" ${c?'checked':''} ${!available&&!c?'disabled':''} onchange="toggleHinge(this.checked)"></label>
 ${!available?info('Для этой петли нужна толщина от 4 до 6 мм.'):''}
 ${c?`<div class="row"><label>Сторона петель<select onchange="p.hinge.right=!!this.selectedIndex;update()"><option>Слева</option><option ${c.right?'selected':''}>Справа</option></select></label><div><label>Петель на дверцу</label>${stepper('p.hinge.q',c.q,'update()')}</div></div>
 <p>${model.model} · 94°<br>От края стекла до отверстия — ${model.gap} мм, до центра — ${model.gap+model.diameter/2} мм.</p>
 ${info('Укажите высоту центров на эскизе, вид спереди. В цену входит сверление. Сами петли оплачиваются отдельно.')}`:''}</div>`
}
function toggleHinge(on){
 if(on)p.hinge={...furnitureHinge,right:false,q:2}
 else delete p.hinge
 render()
 if(on)focusService('hingeBox')
}
const uses=[
 ['Рамка для фото',0,2,0,'Для предварительного расчёта выбрано прозрачное стекло. Проверьте глубину паза рамки.'],
 ['Зеркало на стену',1,4,3,'Укажите размеры зеркала. Защитную плёнку можно добавить отдельно.'],
 ['Оконное стекло',0,4,0,'Для замены отдельного стекла проверьте толщину старого. Для стеклопакета выберите отдельную категорию.'],
 ['Стеклянная полка',0,6,3,'Для уточнения толщины укажите нагрузку и расстояние между опорами в комментарии к заказу.'],
 ['Дверца шкафа',2,4,3,'Уточните толщину по требованиям петель. В дополнительных услугах можно выбрать петлю Salice Mini 600.'],
 ['Душевая перегородка',2,8,3,'Перед заказом согласуйте размеры, тип стекла и крепления с мастером.'],
 ['Камин или противопожарная конструкция',3,4,0,'Для камина укажите модель. Для противопожарной конструкции приложите требования к огнестойкости для проверки.'],
 ['Стеклопакет',4,24,0,'Вариант 4/16/4. Для другой формулы выберите «Под заказ».']
]
function guide(i){
 const u=uses[i]
 show('Что хотите изготовить?',`<p>Выберите назначение для предварительного расчёта. Все параметры можно изменить.</p>
 <div class="uses">${uses.map(([title,m],j)=>opt(j===i,'guide('+j+')',sample(m)+title)).join('')}</div>
 ${u?`<div class="notice"><b>${materials[u[1]]} · ${u[2]} мм${u[1]===4?'':' · '+edges[u[3]].toLowerCase()}</b><p>${u[4]}</p><small>Сохраним размеры и количество. Обработку и вырезы нужно будет выбрать заново.</small></div><button class="primary" onclick="applyUse(${i})">Применить для расчёта</button>`:`<div class="more">${link('Другая задача · быстрый запрос ↗','quick()')}</div>`}`)
 if(u)modal.scrollTop=modal.scrollHeight
}
function applyUse(i){
 const [,m,t,edge]=uses[i]
 p={...piece(),m,t,edge,w:p.w,h:p.h,n:p.n}
 manual=materialChosen=true;more=false;modal.close();render()
 $('editor').scrollIntoView()
}

