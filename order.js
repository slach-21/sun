let orderAttachment=null,riskQueue=cart.length?JSON.parse(localStorage[previewRiskKey]||'[]'):[]
const riskText=()=>'Вырез больше '+divisionLabel()+' стороны. Стекло может сломаться при обработке. Отправьте отдельный запрос, чтобы мастер оценил риск.'
function riskWarning(){return '<p class="risk" role="alert">'+riskText()+'</p>'}
function attachDrawing(file){
 if(!file)return
 const dt=new DataTransfer();dt.items.add(file)
 const input=modal.querySelector('[name=files]')
 input.files=dt.files;input.dispatchEvent(new Event('change'))
}
function riskRequest(a,file=null,batch=false){
 const details={...a,material:materials[a.m],variant:catalog[a.m][a.v][0],onRequest:true,reason:'Вырез больше '+divisionLabel()+' стороны'}
 const sizes=geometry(a).filter(o=>o.type==='cut').map(o=>(o.edge<0?'Внутри':sides[o.edge])+' '+o.width+' × '+o.height+' мм')
 show('Оценка риска поломки',riskWarning()+
 '<div class="notice"><b>'+details.material+' · '+details.variant+' · '+a.t+' мм</b><p>'+a.w+' × '+a.h+' мм · '+a.n+' шт.</p>'+sizes.join(' · ')+'</div>'+contacts(true))
 modal.querySelector('form').dataset.selection=JSON.stringify(details)
 attachDrawing(file)
 if(batch)backTo('К деталям на эскизе',batchList)
}
function showBasket(message=''){
 if(!cart.length)return edit(-1)
 editing=-1;p=piece();more=false;materialChosen=false
 $('builder').hidden=true
 $('orderHome').hidden=false
 save()
 drawBasket(message)
 window.scrollTo(0,0)
}
function drawBasket(message=''){
 const pending=cart.some(a=>calc(a).review)
 const total=orderGross(cart)
 $('orderHome').innerHTML=`<section class="basket"><div class="between"><h1>Ваш заказ</h1><button class="outline" onclick="edit(-1)">＋ Добавить деталь</button></div>
 ${message?'<p role="status" class="savedMark">✓ '+message+'</p>':''}
 ${cart.map((a,i)=>`<div class="basketLine"><div class="basketPlan">${plan(a,-1,false,true)}</div>
 <div><b>${materials[a.m]} · ${catalog[a.m][a.v][0]}</b><small>${a.w} × ${a.h} × ${a.t} мм · ${a.n} шт.</small>
 <div class="basketActions">${link('Редактировать','edit('+i+')')}${link('Удалить','removeItem('+i+')')}</div></div>
 <b>${calc(a).review?'По запросу':money(gross(calc(a).net))}</b></div>
 ${calc(a).review?riskWarning()+link('Отдельный запрос','riskRequest(cart['+i+'])'):''}`).join('')}

 ${pending?'':`<div class="between total">Без доставки<b>${money(total)}</b></div>
 ${cart.some(a=>calc(a).quote)?info('Услуги по запросу в сумму не входят.'):''}
 <button class="primary" onclick="order();checkout(1)">Перейти к оформлению →</button>`}</section>${outsideOrder()}`
}

function outsideOrder(){
 if(!riskQueue.length)return ''
 return `<section class="outsideOrder"><h2>Не добавлено в заказ</h2><small>Эти детали не входят в итоговую сумму.</small>
 ${riskQueue.map((a,i)=>`<div class="excludedItem">
 <div class="excludedPreview">${sampleFigure(a)}</div>
 <div><b>${materials[a.m]} · ${catalog[a.m][a.v][0]}</b>
 <h3>${a.w} × ${a.h} × ${a.t} мм · ${a.n} шт.</h3>
 <small>${geometry(a).map(o=>o.d?'Отверстие Ø '+o.d+' мм':(o.edge<0?'Внутренний вырез':'Вырез '+sides[o.edge].toLowerCase())+' '+o.width+' × '+o.height+' мм').join(' · ')}</small></div>
 <div class="riskActions"><p>Вырез больше ${divisionLabel()} стороны. Есть риск поломки при обработке.</p><div class="between"><button class="outline" onclick="riskRequest(riskQueue[${i}])">Отдельный запрос</button>${link('Убрать','riskQueue.splice('+i+',1);save();drawBasket()')}</div></div></div>`).join('')}</section>`
}
function save(){localStorage[previewCartKey]=JSON.stringify(cart);localStorage[previewRiskKey]=JSON.stringify(cart.length?riskQueue:[]);update()}
function add(){
 if(requestOnly(p)){quick(true);return}
 if(error())return
 if(calc(p).review)return riskRequest(p)
 const notice=editing<0?'Деталь добавлена в заказ':'Изменения сохранены'
 if(editing>=0)cart[editing]=p
 else cart.push(p)
 p=piece();editing=-1;more=false
 showBasket(notice)
}
function edit(i){
 $('builder').hidden=false;$('orderHome').hidden=true
 manual=materialChosen=i>=0;viewMode='auto'
 if(!cart.length){orderAttachment=null;riskQueue=[]}
 p=i<0?piece():structuredClone(cart[i]);editing=i;more=p.v>=6;modal.close();render();window.scrollTo(0,0)
}
function removeItem(i){
 cart.splice(i,1)
 if(editing===i)editing=-1
 else if(editing>i)editing--
 save()
 if(!cart.length){
 orderAttachment=null;riskQueue=[];modal.close()
 if($('builder').hidden)edit(-1)
 else render()
 return
 }
 if(!$('orderHome').hidden)drawBasket()
 if(modal.open)refreshItems()
}
function contacts(fast){
 return `<form onsubmit="submitRequest(event,${fast})">
 <label>Заказчик<select name="client" onchange="$('company').disabled=!this.selectedIndex;$('company').hidden=!this.selectedIndex"><option>Частное лицо</option><option>Фирма</option></select></label>
 <fieldset hidden disabled id="company" style="border:0;padding:0;margin:0"><label>Название фирмы<input name="companyName" required minlength="2"  autocomplete="off"></label><div id="results"></div><label>Регистрационный код<input name="code" required pattern="[0-9]{8}" placeholder="8 цифр"></label></fieldset>
 <label>Имя<input name="customer" autocomplete="name" required></label>
 <div class="row contactRow"><label>Эл. почта<input type="email" name="email" autocomplete="email" required></label><label>Телефон <small>необязательно</small><input type="tel" name="phone" autocomplete="tel" inputmode="tel"></label></div>
 ${fast?'':'<label id="address">Адрес доставки<input name="address" autocomplete="street-address" required></label>'}
 <label class="comment">Комментарий <small>необязательно</small><textarea name="comment" rows="2" placeholder="Что важно учесть мастеру?"></textarea></label>
 <label class="upload">Чертёж с размерами · обязательно<small style="display:block;margin-top:6px">Подойдёт фото рисунка от руки или PDF. Укажите размеры всех деталей и отступы для отверстий и вырезов, если они есть.</small><span>＋ Прикрепить фото или PDF</span><output>Файлы не выбраны</output><input oninvalid="if(this.validity.valueMissing)this.closest('form').querySelector('#message').textContent='Прикрепите чертёж с размерами — фото или PDF.'" onchange="this.closest('form').querySelector('#message').textContent='';this.previousElementSibling.textContent=Array.from(this.files,f=>f.name).join(', ')||'Файлы не выбраны'" required type="file" name="files" accept="image/jpeg,image/png,image/webp,image/heic,application/pdf" multiple></label><small>До 15 МБ суммарно.</small>

 <div id="message" class="error" role="alert"></div><button class="primary">Проверить заявку</button></form>`
}
function quick(include=false){
 if(!include&&(!manual||$('builder').hidden)){
 const chosen=materialChosen&&!$('builder').hidden
 show('Быстрый запрос',(aiReady?'<div class="quickAI">'+link('Распознать с ИИ · фото или PDF','quickImport()')+'</div>':'')+(chosen?'<div class="quickMaterial">Материал · <b>'+materials[p.m]+'</b></div>':'')+contacts(true))
 if(chosen)modal.querySelector('form').dataset.selection=JSON.stringify({m:p.m,material:materials[p.m]})
 return
 }
 if(!$('builder').hidden&&calc(p).review&&!error())return riskRequest(p)
 const selected=!$('builder').hidden&&(materialChosen||include||requestOnly(p)||JSON.stringify(p)!==JSON.stringify(piece()))
 const name=materials[p.m]+' · '+catalog[p.m][p.v][0]+(p.t?' · '+p.t+' мм':'')
 show('Быстрый запрос',(aiReady?'<div class="quickAI">'+link('Распознать с ИИ · фото или PDF','quickImport()')+'</div>':'')+(selected?'<div class="notice"><b>'+name+'</b><p>'+(requestOnly(p)?'Под заказ · цена по запросу':'Выбранные параметры')+'</p><label><input id="includeSize" type="checkbox" '+(p.w!==800||p.h!==600||p.n!==1?'checked':'')+'>Указать '+p.w+' × '+p.h+' мм, '+p.n+' шт.</label><small>'+[edges[p.edge],p.bevel?'Фацет':'',p.film?'Защитная плёнка':'',p.holes.length?'Отверстия':'',p.hinge?p.hinge.model+' × '+p.hinge.q:'',p.cuts.length?'Вырезы':''].filter(Boolean).join(' · ')+'</small></div>':'')+contacts(true))
}
function order(){
 if(cart.some(a=>calc(a).review)){modal.close();showBasket();return}
 if(!cart.length){show('Ваш заказ','<p>В заказе пока нет деталей.</p>'+link('К калькулятору','modal.close()'));return}
 show('Ваш заказ',`<div class="steps">${['Детали','Доставка','Контакты'].map((name,i)=>'<button type="button" onclick="checkout('+i+')">'+(i+1)+' · '+name+'</button>').join('')}</div>
 <div id="step0"><button class="outline nextPiece" onclick="edit(-1)">＋ Добавить ещё одну деталь</button><div id="items"></div>
 <div id="subtotal"></div>${info('На последнем шаге понадобится чертёж с размерами, даже если вы создали деталь в редакторе.')}
 <button class="primary" onclick="checkout(1)">Выбрать доставку →</button></div>
 <div id="step1" hidden><label>Доставка<select onchange="zone=this.selectedIndex;totals()" id="zone"></select></label>${routePanel()}<label id="distance" hidden>Расстояние от Таллинна, км<input id="km" disabled required type="number" step="any" min="1" oninput="totals()"></label><div id="totals"></div>
 <button class="primary" onclick="checkout(2)">К контактам →</button>
 <button class="link wide" onclick="checkout(0)">← К деталям</button></div>
 <div id="step2" hidden><div id="finalSum"></div><div class="toolRow"><button class="outline" onclick="downloadPDF(false,true)">Расчёт заказа (PDF)</button><button class="outline" onclick="downloadPDF(true,true)">Чертёж для мастерской (PDF)</button></div>${contacts(false)}<button class="link wide" onclick="checkout(1)">← К доставке</button></div>`)
 refreshItems()
 attachDrawing(orderAttachment)
 checkout(0)
}
function checkout(step){
 if(step===2&&!$('km').checkValidity()){
 checkout(1);$('km').reportValidity();return
 }
 modal.querySelectorAll('.steps button').forEach((btn,i)=>{
 $('step'+i).hidden=step!==i
 btn.classList.toggle('current',step===i)
 btn.disabled=i>step
 })
 modal.scrollTop=0
}
let lastCourier=false
function refreshItems(){
 const courier=cart.every(courierFits)
 const options=courier?['Самовывоз','Курьер по всей Эстонии']:['Самовывоз','Таллинн','Харьюмаа за пределами Таллинна','Остальная Эстония']
 if(courier&&zone)zone=1
 if(!courier&&lastCourier)zone=0
 lastCourier=courier
 $('zone').replaceChildren(...options.map(name=>new Option(name,name)))
 $('zone').selectedIndex=zone
 $('items').innerHTML=cart.map((c,i)=>`<div class="entry"><b>${i+1}. ${materials[c.m]} · ${catalog[c.m][c.v][0]}</b><p>${shapes[c.shape]||shapes.rect} · ${c.w} × ${c.h} × ${c.t} мм · ${edges[c.edge]}</p><div id="breakdown${i}"></div><div class="between"><div style="width:125px">${stepper('cart['+i+'].n',c.n,'changeQty('+i+')')}</div><b id="price${i}"></b></div><div class="between more">${link('Изменить','edit('+i+')')}${link('Удалить','removeItem('+i+')')}</div></div>`).join('')
 totals()
}
function changeQty(i){
 let c=cart[i]
 c.n=Math.min(999,Math.max(1,Math.floor(c.n)))
 document.querySelectorAll('#items input')[i].value=c.n
 save();totals();if(!$('orderHome').hidden)drawBasket()
}
function totals(){
 const ship=delivery(cart,zone,+$('km').value), needKm=zone===3&&ship.name==='Доставка фирмы'
 $('routing').hidden=!needKm
 $('distance').hidden=!needKm
 $('km').disabled=!needKm
 if(!needKm)$('km').value=''
 const shippingLabel=ship.packages===1?'Курьер · 1 упаковка':ship.packages?'Курьер · '+ship.packages+' уп. × '+money(gross(tariffs.courier)):ship.name
 $('address').hidden=!zone;$('address').firstElementChild.disabled=!zone
 const prices=cart.map(calc),net=prices.reduce((s,r,i)=>{ $('breakdown'+i).innerHTML=priceLines(r,cart[i]); $('price'+i).textContent=money(gross(r.net))+(r.quote?' + услуги':'');return s+r.net},0)
 const subtotal=orderGross(cart),total=(Math.round(subtotal*100)+grossCents(ship.cost||0))/100
 const pending=prices.some(r=>r.quote)
 $('subtotal').innerHTML='<div class="between total">Без доставки<b>'+money(subtotal)+'</b></div>'+(pending?info('Услуги по запросу в сумму не входят.'):'')
 $('finalSum').innerHTML=line('Итого с НДС',money(total))+line($('zone').value,ship.cost==null?'Укажите километры':ship.cost?'включено '+money(gross(ship.cost)):'бесплатно')+(pending?info('Сумма без услуг по запросу.'):'')
 $('totals').innerHTML=line('Детали',money(subtotal))+line(shippingLabel,ship.cost==null?'Укажите километры':money(gross(ship.cost)))+line('В том числе НДС '+limits.tax+'%',money(total*vat/(1+vat)))+'<div class="between total">'+(ship.cost==null?'Без доставки':'Итого')+'<b>'+money(total)+'</b></div>'+(prices.some(r=>r.quote)?info('Услуги по запросу оплачиваются отдельно.'):'')+(needKm?info('Тариф от Таллинна — '+money(gross(tariffs.km))+'/км с НДС.'):'')
 return {ship,net,total:ship.cost==null?null:total,region:$('zone').value,km:needKm?+$('km').value:null}
}
async function submitRequest(e,fast){
 e.preventDefault()
 const form=e.target,data=new FormData(form),files=[...form.elements.files.files],msg=$('message')
 if(!files.length||files.some(f=>!f.size||!(/\.(jpe?g|png|pdf|webp|heic)$/i.test(f.name)))){msg.textContent='Приложите непустое фото (JPG, PNG, WebP, HEIC) или PDF.';return}
 if(fast&&form.dataset.selection)data.set('selection',form.dataset.selection)
 else if(fast&&$('includeSize')){
 const selected={...p,material:materials[p.m],variant:catalog[p.m][p.v][0],onRequest:requestOnly(p)}
 if(!$('includeSize').checked){delete selected.w;delete selected.h;delete selected.n}
 data.set('selection',JSON.stringify(selected))
 }
 if(files.reduce((a,f)=>a+f.size,0)>15*1024*1024){msg.textContent='Размер файлов превышает 15 МБ.';return}
 if(!fast){
 if(cart.some(a=>calc(a).review)){msg.textContent=riskText();return}
 const t=totals()
 if(t.ship.cost==null){msg.textContent='Укажите расстояние от Таллинна.';return}
 data.set('order',JSON.stringify({...t,items:cart.map(c=>({...c,material:materials[c.m],variant:catalog[c.m][c.v][0],...calc(c)}))}))
 }

 if(!fast)lastReceipt={id:'',items:structuredClone(cart),delivery:totals()}
 show('Заявка проверена','<p>Данные не отправлены мастеру.</p>'+(fast?'':receiptButtons())+link('К калькулятору','modal.close()'))
}
render()
if(cart.length&&!manual)showBasket()
