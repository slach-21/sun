// Static preview only. The visitor's public basket and the sandbox are separate.
const testMode=new URLSearchParams(location.search).get('admin')==='1'
const previewCartKey=testMode?'glassTestCart':'glassCart'
const previewRiskKey=testMode?'glassTestRisk':'glassRisk'
;(()=>{
const gear='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg>'
const entry=document.createElement('a')
entry.className='adminEntry'
entry.href='?admin=1'
entry.innerHTML=gear+'Админка'
entry.title='Управление ценами и лимитами'
document.querySelector('nav').insertBefore(entry,document.getElementById('bag'))
if(!testMode)return
const storage='offing-prices-v2'
const validName=n=>typeof n==='string'&&/^[\p{L}\p{N} .,+()\/-]{1,45}$/u.test(n)&&n.trim().length
const clone=structuredClone
const initial={rows:[],fees:{...tariffs},rules:{...limits},polish:{...polish},temper:{...temper,10:32,12:32,15:32,19:32},holes:drillBands.map(a=>a[2]),services:[]}
const rawSpecial=clone(special)
const defaults=catalog.map((list,m)=>list.slice(0,stockCount[m]).map(([name,img,rates],v)=>{
 for(const [t,price] of Object.entries(rates))initial.rows.push({m,name,img,t:+t,price,stock:true})
 for(const t of presetThickness([m,v]))initial.rows.push({m,name,img,t,price:null,stock:false})
 return [name,img]
}))
rawSpecial.forEach((list,m)=>list.forEach(([name,img])=>initial.rows.push({m,name,img,t:null,price:null,stock:false})))
function read(){
 const saved=JSON.parse(localStorage.getItem(storage)||'null')
 if(saved)return saved
 const old=JSON.parse(localStorage.getItem('offing-prices-v1')||'null')
 const d=clone(initial)
 if(old){
   Object.assign(d.fees,old.fees)
   for(const row of old.rows){
     const idx=d.rows.findIndex(r=>r.m===row.m&&r.name===row.name&&r.t===row.t)
     if(idx>=0)Object.assign(d.rows[idx],row,{stock:true})
     else d.rows.push({...row,stock:true})
   }
 }
 for(const r of d.rows)if(r.t&&r.m!==4&&!(r.t in d.polish))d.polish[r.t]=null
 return d
}
function validate(d){
 if(!d.rows.every(r=>validName(r.name)&&Number.isInteger(r.m)&&materials[r.m]&&Number.isInteger(r.img)&&r.img>=0&&r.img<=8&&
   (r.t===null||Number.isInteger(r.t)&&r.t>0&&r.t<=100)&&(!r.stock||r.price>0&&r.t&&(r.m!==2||d.temper[r.t]))))throw Error('Для наличия нужны толщина и цена, для закалённого стекла также тариф закалки.')
 if(!d.services.every(s=>validName(s.name)&&['шт.','м','м²'].includes(s.unit)))throw Error('Проверьте название услуги.')
 if(d.rules.short>d.rules.long)throw Error('Короткая сторона упаковки должна быть не больше длинной.')
 for(const r of fields(d))if(r.value==null?!r.optional:!Number.isFinite(r.value)||r.value<r.min||r.value>r.max||(r.whole&&!Number.isInteger(r.value)))throw Error('Проверьте поле «'+r.name+'».')
}
function apply(d){
 Object.assign(tariffs,d.fees);Object.assign(limits,d.rules);vat=limits.tax/100
 Object.assign(polish,d.polish);Object.assign(temper,d.temper)
 drillBands.forEach((a,i)=>a[2]=d.holes[i])
 addOns.splice(0,addOns.length,...clone(d.services))
 pendingThickness.clear()
 defaults.forEach((base,m)=>{
   const list=base.map(([name,img])=>[name,img,{}])
   const rows=d.rows.filter(r=>r.m===m)
   for(const r of rows.filter(r=>r.stock).sort((a,b)=>(a.seq||0)-(b.seq||0))){
     let item=list.find(a=>a[0]===r.name)
     if(!item){item=[r.name,r.img,{}];list.push(item)}
     item[2][r.t]=r.price
   }
   stockCount[m]=list.length
   special[m]=[]
   for(const r of rows.filter(r=>!r.stock)){
     const v=list.findIndex(a=>a[0]===r.name)
     if(v<0){
       if(!special[m].some(a=>a[0]===r.name))special[m].push([r.name,r.img,{}])
     }else if(r.t){
       const key=m+'-'+v
       pendingThickness.set(key,[...(pendingThickness.get(key)||[]),r.t])
     }
   }
   catalog[m]=list.concat(special[m])
 })
}
const tabs=['Материалы','Услуги','Доставка','Лимиты']
function fields(d){
 const out=[]
 function add(tab,group,name,obj,k,unit,optional=false,opts={}){
   out.push({tab,group,name,obj,k,unit,optional,value:obj[k],min:.01,max:100000,...opts})
 }
 d.rows.forEach((r,i)=>add(0,materials[r.m],r.name,r,'price','м²',!r.stock,{row:i,m:r.m,thick:r.t}))
 const service=(g,k,n,u,empty=false)=>add(1,g,n,d.fees,k,u,empty)
 service('Кромка','grind','Техническая шлифовка','м')
 service('Кромка','matte','Матовая шлифовка','м',true)
 service('Кромка','bevel','Фацет с обязательной полировкой','м')
 for(const t of Object.keys(d.polish).filter(t=>t!=='24'))add(1,'Полировка по толщине','Стекло '+t+' мм',d.polish,t,'м',true)
 service('Вырезы и петли','cut','Боковой до '+d.rules.depth+' мм включительно','шт.')
 service('Вырезы и петли','deep','Боковой глубже '+d.rules.depth+' мм','шт.',true)
 service('Вырезы и петли','hinge','Мебельная петля Ø26','шт.')
 drillBands.forEach(([a,b],i)=>add(1,'Отверстия','Ø '+a+(a===73?' и больше':a===b?'':'–'+b)+' мм',d.holes,i,'шт.',a===1||a===73))
 service('Форма','round','Скругление углов','шт.',true)
 service('Форма','circle','Раскрой круга','шт.',true)
 service('Форма','oval','Овальный раскрой','шт.',true)
 service('Зеркала','film','Защитная плёнка','м²')
 for(const t of Object.keys(d.temper))add(1,'Закалка','Стекло '+t+' мм',d.temper,t,'м²')
 for(const s of d.services)add(1,'Дополнительные услуги',s.name,s,'price',s.unit,true)
 for(const [k,n,u] of [['courier','Курьер по Эстонии','уп.'],['tallinn','Таллинн','рейс'],['harju','Харьюмаа вне Таллинна','рейс'],['km','Остальная Эстония','км']])add(2,'Доставка',n,d.fees,k,u)
 for(const [g,k,n,u,max,whole,min] of [
 ['Курьерская упаковка','kg','Вес до','кг',1000],['Курьерская упаковка','short','Короткая сторона до','мм',9999,true,1],['Курьерская упаковка','long','Длинная сторона до','мм',9999,true,1],
 ['Вырезы','divisor','Доля стороны до согласования','1 /',100,true,2],['Вырезы','depth','Граница глубины','мм',9999,true,1],['Вырезы','markup','Наценка за центральный вырез','%',1000,false,0],
 ['Минимальная площадь на деталь','hardening','Закалка','м²',100],['Минимальная площадь на деталь','glazing','Стеклопакет','м²',100],['Налоги','tax','НДС','%',100,false,0]
 ])add(3,g,n,d.rules,k,u,false,{max,whole,min:min??.01})
 return out
}
let saved
try{saved=read();validate(saved);apply(saved)}catch{saved=clone(initial);apply(saved);localStorage.removeItem(previewCartKey);localStorage.removeItem(previewRiskKey)}
let data=clone(saved),tab=0,category=0,missing=false,query='',dirty=false,target=null
const panel=document.createElement('dialog')
panel.id='management'
document.body.append(panel)
entry.onclick=e=>{e.preventDefault();open()}
entry.innerHTML=gear+'Админка'
document.querySelector('header').insertAdjacentHTML('afterend','<div id="testBar">Тестовые цены · только в этом браузере <a href="?">Выйти</a></div>')
function open(){
 data=clone(saved);dirty=false;target=null;missing=false;query=''
 panel.innerHTML=`<div class="manageTitle"><div><h2>Панель управления</h2><small>Цены без НДС · изменения только в этом браузере</small></div><button id="leavePanel" aria-label="Закрыть панель">×</button></div>
 <div class="manageTabs">${tabs.map((n,i)=>'<button data-tab="'+i+'">'+n+'</button>').join('')}</div>
 <div id="manageTools"></div><div id="manageList"></div>
 <div class="manageBottom"><button id="resetTest">Сбросить</button><span id="feedback" role="status"></span><button id="tryPrice">В калькулятор</button><button id="savePrices">Сохранить</button></div>`
 panel.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(!validInputs())return;tab=+b.dataset.tab;target=null;missing=false;query='';draw()})
 $('leavePanel').onclick=()=>{if(!dirty||confirm('Закрыть без сохранения изменений?'))panel.close()}
 panel.oncancel=e=>{e.preventDefault();$('leavePanel').click()}
 $('resetTest').onclick=()=>{
 if(!confirm('Сбросить тестовые цены, лимиты и тестовую корзину?'))return
 for(const k of [storage,'offing-prices-v1',previewCartKey,previewRiskKey])localStorage.removeItem(k)
 location.reload()
 }
 $('savePrices').onclick=saveChanges
 $('tryPrice').onclick=()=>{
   if(dirty&&!saveChanges())return
   panel.close()
   const r=data.rows[target]
   if(target!=null&&r?.stock){edit(-1);Object.assign(p,{m:r.m,v:catalog[r.m].findIndex(x=>x[0]===r.name),t:r.t});startManual()}
 }
 draw()
 panel.showModal()
}
function feedback(msg,bad=false){$('feedback').textContent=msg;$('feedback').classList.toggle('bad',bad)}
function changed(){dirty=true;feedback('Есть изменения');$('savePrices').disabled=false}
function validInputs(){
 for(const el of panel.querySelectorAll('#manageList input'))if(!el.reportValidity())return false
 return true
}
function saveChanges(){
 if(!validInputs())return false
 try{
   validate(data)
   localStorage.setItem(storage,JSON.stringify(data))
   apply(data);saved=clone(data);dirty=false
   render()
   if(!$('orderHome').hidden)drawBasket()
   const top=$('manageList').scrollTop
   draw();$('manageList').scrollTop=top
   feedback('✓ Сохранено')
   return true
 }catch(e){feedback(e.message,true);return false}
}
function countMissing(){return fields(data).filter(f=>f.value==null).length}
function draw(){
 panel.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',!missing&&+b.dataset.tab===tab))
 $('savePrices').disabled=!dirty
 $('manageTools').innerHTML=`<div class="manageFilters">
 ${!missing&&tab===0?'<select id="category" aria-label="Материал">'+materials.map((m,i)=>'<option value="'+i+'" '+(category===i?'selected':'')+'>'+m+'</option>').join('')+'</select>':''}
 <input id="searchRates" type="search" aria-label="Найти позицию" placeholder="Поиск по названию">
 <button id="noPrice" aria-pressed="${missing}">${missing?'Снять фильтр':'Нет цены · '+countMissing()}</button>
 ${!missing&&tab<=1?'<button id="addType">＋ '+(tab?'Услуга':'Позиция')+'</button>':''}</div>`
 $('searchRates').value=query
 $('searchRates').oninput=e=>{if(validInputs()){query=e.target.value;list()}}
 $('noPrice').onclick=()=>{if(validInputs()){missing=!missing;query='';draw()}}
 if($('category'))$('category').onchange=e=>{if(!validInputs()){e.target.value=category;return}category=+e.target.value;query='';draw()}
 if($('addType'))$('addType').onclick=()=>{if(validInputs())create()}
 list()
}
function list(){
 const all=fields(data),box=$('manageList')
 let html='',group=''
 for(const [id,f] of all.entries()){
   if(missing?f.value!=null:f.tab!==tab||tab===0&&f.m!==category)continue
   if(![f.group,f.name,f.thick?f.thick+' мм':''].join(' ').toLowerCase().includes(query.trim().toLowerCase()))continue
   const r=data.rows[f.row]
   if(group!==f.group){
     group=f.group
     const caption=group==='Вырезы и петли'?'Наценка за центральный вырез — '+data.rules.markup+'%. Настраивается в лимитах.':group==='Кромка'?'Полировка и фацет считаются отдельно.':group==='Доставка'?'Самовывоз бесплатный. Для курьера тариф за каждую упаковку.':group==='Вырезы'?'Если вырез больше разрешённой доли, нужен запрос мастеру.':group==='Закалка'?'Добавляется к цене стекла.':group===materials[2]?'Базовая цена стекла без закалки.':''
     html+='<h3>'+group+'</h3>'+(caption?'<p>'+caption+'</p>':'')
   }
   const label=f.name+(r&&r.t?' · '+r.t+' мм':'')
   html+=`<div class="manageRow ${f.value==null?'unpriced':''}" data-id="${id}">
    <label for="pr${id}">${label}<small>${f.tab===3?'':('€ / '+f.unit)}${r?' · '+(r.stock?'В наличии':'Под заказ'):''}</small></label>
    <div class="rateBox">${f.k==='divisor'?'<span>1 /</span>':''}<input id="pr${id}" type="number" step="${f.whole?1:.01}" inputmode="${f.whole?'numeric':'decimal'}" min="${f.min}" max="${f.max}" value="${f.value??''}" placeholder="Нет цены" ${f.optional?'':'required'}>${f.tab===3&&f.k!=='divisor'?'<span>'+f.unit+'</span>':''}</div>
    <div class="rowActions"><small class="needed">Нужна цена</small><small class="grossHint"></small>${r&&!r.stock?'<button class="activate">На склад</button>':''}</div></div>`
 }
 box.innerHTML=html||'<p class="empty">'+(missing&&!query?'Все цены заполнены':'Ничего не найдено')+'</p>'
 if(!missing&&tab===3&&!query)box.insertAdjacentHTML('beforeend','<h3>Ограничения формы</h3><p>Размеры 1–9 999 мм · до 999 шт. · до 150 элементов на деталь. Для петли Ø26 подходит толщина 4–6 мм. Загрузка эскиза до 8 МБ, вложения заявки до 15 МБ. Эти ограничения фиксированы.</p>')
 if(missing)box.insertAdjacentHTML('afterbegin','<p>Показаны пропуски во всех разделах. Для расчёта материала нажмите «На склад» и сохраните.</p>')
 box.scrollTop=0
 for(const el of box.querySelectorAll('.manageRow')){
   const f=all[el.dataset.id],input=el.querySelector('input'),r=data.rows[f.row]
   const hint=()=>{
     const amount=f.obj[f.k]
     const extra=r?.m===2?data.temper[r.t]||0:0
     el.querySelector('.grossHint').textContent=f.tab===3||amount==null||r&&!r.stock?'':money((amount+extra)*(1+data.rules.tax/100))+' с НДС'
   }
   hint()
   input.oninput=()=>{
     f.obj[f.k]=input.value===''?null:+input.value
     el.classList.toggle('unpriced',input.value==='')
     hint()
     if(r)target=f.row
     changed()
     if(!missing)$('noPrice').textContent='Нет цены · '+countMissing()
   }
   if(r&&!r.stock)el.querySelector('button').onclick=()=>{if(validInputs())create(f.row)}
 }
}
function create(index){
 const r=data.rows[index],service=tab===1&&!r,cat=r?.m??category
 const select=(id,label,arr)=>'<label>'+label+'<select id="'+id+'">'+arr.map(([k,n])=>'<option value="'+k+'">'+n+'</option>').join('')+'</select></label>'
 const variants=[...new Set(data.rows.filter(x=>x.m===cat).map(x=>x.name))]
 const textures=['Прозрачное','Зеркало','Закалённое','Бронза','Стеклопакет','Осветлённое','Серое','Матовое','Узорчатое']
 const dialog=document.createElement('dialog')
 dialog.id='createRate'
 dialog.innerHTML=`<form><h2>${r?'Добавить в наличие':service?'Новая услуга':materials[cat]+' · новая позиция'}</h2>
 ${!r&&!service?select('existing','Тип',[['','Новый тип'],...variants.map((n,i)=>[i,n])]):''}
 <label>Название<input id="newName" required maxlength="45" placeholder="${service?'Например, упаковка':'Например, Графит'}"></label>
 ${service?select('unit','Цена за',[['шт.','Деталь'],['м','Метр периметра'],['м²','Квадратный метр']]):
 select('texture','Образец',textures.map((n,i)=>[i,n]))+'<label>Толщина, мм<input id="newThick" type="number" min="1" max="100" step="1" required></label>'}
 <label>Цена без НДС, €${service?'':'/м²'}<input id="rateInput" type="number" min="0.01" max="100000" step="0.01" inputmode="decimal" placeholder="Нет цены"></label>
 ${service?'':'<label class="stockLabel"><input id="available" type="checkbox" checked> В наличии</label>'}
 <small>${service?'Без цены услуга доступна по запросу.':'Для позиции под заказ можно оставить цену пустой.'}</small>
 <p role="alert"></p><div class="between"><button type="button" class="cancelAdd">Отмена</button><button class="primary">Добавить</button></div></form>`
 document.body.append(dialog)
 dialog.onclose=()=>dialog.remove()
 dialog.querySelector('.cancelAdd').onclick=()=>dialog.close()
 const setName=old=>{
   $('newName').value=old?.name||''
   $('newName').readOnly=!!old
   $('texture').value=old?.img??cat
   $('texture').parentElement.hidden=!!old
 }
 if(!service){
   setName(r)
   if(r){$('available').disabled=true;$('newThick').value=r.t??'';$('newThick').readOnly=!!r.t;$('rateInput').value=r.price??''}
   else $('existing').onchange=e=>setName(e.target.value===''?null:data.rows.find(x=>x.m===cat&&x.name===variants[+e.target.value]))
   $('available').onchange=()=>{$('rateInput').required=$('available').checked}
   $('available').onchange()
 }
 dialog.querySelector('form').onsubmit=e=>{
   e.preventDefault()
   const name=$('newName').value.trim(),price=$('rateInput').value?+$('rateInput').value:null
   const warn=msg=>dialog.querySelector('[role=alert]').textContent=msg
   if(!validName(name))return warn('Проверьте название. Используйте буквы и цифры.')
   if(service){
     if(data.services.some(s=>s.name.toLowerCase()===name.toLowerCase())||fields(data).some(f=>f.tab===1&&f.name.toLowerCase()===name.toLowerCase()))return warn('Услуга уже есть.')
     data.services.push({name,price,unit:$('unit').value})
     target=null
   }else{
     const t=+$('newThick').value,stock=$('available').checked
     if(stock&&cat===2&&!data.temper[t])return warn('Нет тарифа закалки для этой толщины. Добавьте под заказ.')
     if(cat===4&&t!==24&&stock)return warn('Для других формул вес требует проверки. Добавьте под заказ.')
     const exists=data.rows.findIndex(x=>x.m===cat&&x.name.toLowerCase()===name.toLowerCase()&&x.t===t)
     if(!r&&variants.some(n=>n!==name&&n.toLowerCase()===name.toLowerCase()))return warn('Выберите существующий тип из списка.')
     if(exists>=0&&exists!==index)return warn('Эта толщина уже добавлена. Измените цену в списке.')
     const obj={m:cat,t,price,stock,name,img:+$('texture').value,seq:1+Math.max(0,...data.rows.map(x=>x.seq||0))}
     target=index??data.rows.length
     data.rows[target]=obj
     category=cat;tab=0
     if(!(t in data.polish)&&cat!==4)data.polish[t]=null
   }
   dialog.close();query=name;missing=false;changed();draw();feedback('Добавлено · сохраните изменения')
 }
 dialog.showModal()
}
window.addEventListener('DOMContentLoaded',open)
})()

