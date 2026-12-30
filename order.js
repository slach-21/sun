function save(){localStorage.glassCart=JSON.stringify(cart);update()}
function add(){
 if(requestOnly(p)){quick(true);return}
 if(error())return
 if(editing>=0)cart[editing]=p
 else cart.push(p)
 p=piece();editing=-1;more=false
 save();render();order()
}
function edit(i){
 p=i<0?piece():structuredClone(cart[i]);editing=i;more=p.v>=6;modal.close();render();$('editor').scrollIntoView({block:'start'})
}
function removeItem(i){
 cart.splice(i,1)
 if(editing===i)editing=-1
 else if(editing>i)editing--
 save();if(cart.length)refreshItems();else order()
}
function contacts(fast){
 return `<form onsubmit="submitRequest(event,${fast})">
 <label>Заказчик<select name="client" onchange="$('company').disabled=!this.selectedIndex;$('company').hidden=!this.selectedIndex"><option>Частное лицо</option><option>Фирма</option></select></label>
 <fieldset hidden disabled id="company" style="border:0;padding:0;margin:0"><label>Название фирмы<input name="companyName" required minlength="2"  autocomplete="off"></label><div id="results"></div><label>Регистрационный код<input name="code" required pattern="[0-9]{8}" placeholder="8 цифр"></label></fieldset>
 <div class="row"><label>Имя<input name="customer" autocomplete="name" required></label><label>Эл. почта<input type="email" name="email" autocomplete="email" required></label></div>
 ${fast?'':'<label id="address">Адрес доставки<input name="address" autocomplete="street-address" required></label>'}
 <details class="comment"><summary>Добавить комментарий</summary><textarea aria-label="Комментарий" name="comment" rows="2" placeholder="Пожелания, модель петли или другие детали"></textarea></details>
 <label class="upload">Чертёж с размерами · обязательно<small style="display:block;margin-top:6px">Подойдёт фото рисунка от руки или PDF. Укажите размеры всех деталей и отступы для отверстий и вырезов, если они есть.</small><span>＋ Прикрепить фото или PDF</span><output>Файлы не выбраны</output><input oninvalid="if(this.validity.valueMissing)this.closest('form').querySelector('#message').textContent='Прикрепите чертёж с размерами — фото или PDF.'" onchange="this.closest('form').querySelector('#message').textContent='';this.previousElementSibling.textContent=Array.from(this.files,f=>f.name).join(', ')||'Файлы не выбраны'" required type="file" name="files" accept="image/jpeg,image/png,image/webp,image/heic,application/pdf" multiple></label><small>До 15 МБ суммарно.</small>

 <div id="message" class="error" role="alert"></div><button class="primary">Проверить заявку</button></form>`
}
function quick(include=false){
 const selected=include||requestOnly(p)||JSON.stringify(p)!==JSON.stringify(piece())
 const name=materials[p.m]+' · '+catalog[p.m][p.v][0]+(p.t?' · '+p.t+' мм':'')
 show('Быстрый запрос',(aiReady?'<div class="quickAI">'+link('Распознать с ИИ · фото или PDF','quickImport()')+'</div>':'')+(selected?'<div class="notice"><b>'+name+'</b><p>'+(requestOnly(p)?'Под заказ · цена по запросу':'Выбранные параметры')+'</p><label><input id="includeSize" type="checkbox" '+(p.w!==800||p.h!==600||p.n!==1?'checked':'')+'>Указать '+p.w+' × '+p.h+' мм, '+p.n+' шт.</label><small>'+[edges[p.edge],p.bevel?'Фацет':'',p.film?'Защитная плёнка':'',p.holes.length?'Отверстия':'',p.hinge?p.hinge.model+' × '+p.hinge.q:'',p.cuts.length?'Вырезы':''].filter(Boolean).join(' · ')+'</small></div>':'')+contacts(true))
}
function order(){
 if(!cart.length){show('Ваш заказ','<p>В заказе пока нет деталей.</p>'+link('К калькулятору','modal.close()'));return}
 show('Ваш заказ',`<div class="steps">${['Детали','Получение','Контакты'].map((name,i)=>'<button type="button" onclick="checkout('+i+')">'+(i+1)+' · '+name+'</button>').join('')}</div>
 <div id="step0"><button class="outline nextPiece" onclick="edit(-1)">＋ Добавить ещё одну деталь</button><div id="items"></div>
 <div id="subtotal"></div>${info('На последнем шаге понадобится чертёж с размерами, даже если вы создали деталь в редакторе.')}
 <button class="primary" onclick="checkout(1)">Выбрать получение →</button></div>
 <div id="step1" hidden><label>Получение<select onchange="zone=this.selectedIndex;totals()" id="zone"></select></label>${routePanel()}<label id="distance" hidden>Расстояние от Таллинна, км<input id="km" disabled required type="number" step="any" min="1" oninput="totals()"></label><div id="totals"></div>
 <button class="primary" onclick="checkout(2)">К контактам →</button>
 <button class="link wide" onclick="checkout(0)">← К деталям</button></div>
 <div id="step2" hidden><div id="finalSum"></div><div class="toolRow"><button class="outline" onclick="downloadPDF(false,true)">PDF клиента</button><button class="outline" onclick="downloadPDF(true,true)">PDF мастерской</button></div>${contacts(false)}<button class="link wide" onclick="checkout(1)">← К получению</button></div>`)
 refreshItems()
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
 save();totals()
}
function totals(){
 const ship=delivery(cart,zone,+$('km').value), needKm=zone===3&&ship.name==='Доставка фирмы'
 $('routing').hidden=!needKm
 $('distance').hidden=!needKm
 $('km').disabled=!needKm
 if(!needKm)$('km').value=''
 const shippingLabel=ship.packages===1?'Курьер · 1 упаковка':ship.packages?'Курьер · '+ship.packages+' уп. × '+money(gross(packagePrice)):ship.name
 $('address').hidden=!zone;$('address').firstElementChild.disabled=!zone
 const prices=cart.map(calc),net=prices.reduce((s,r,i)=>{ $('breakdown'+i).innerHTML=priceLines(r,cart[i]); $('price'+i).textContent=money(gross(r.net))+(r.quote?' + услуги':'');return s+r.net},0)
 const total=net+(ship.cost||0)
 const pending=prices.some(r=>r.quote)
 $('subtotal').innerHTML='<div class="between total">Без доставки<b>'+money(gross(net))+'</b></div>'+(pending?info('Услуги по запросу в сумму не входят.'):'')
 $('finalSum').innerHTML=line('Итого с НДС',money(gross(total)))+line($('zone').value,ship.cost?'включено '+money(gross(ship.cost)):'бесплатно')+(pending?info('Сумма без услуг по запросу.'):'')
 $('totals').innerHTML=line('Детали',money(gross(net)))+line(shippingLabel,ship.cost==null?'Укажите километры':money(gross(ship.cost)))+line('В том числе НДС 24%',money(total*vat))+'<div class="between total">Итого<b>'+money(gross(total))+'</b></div>'+(prices.some(r=>r.quote)?info('Услуги по запросу оплачиваются отдельно.'):'')+(needKm?info('Тариф от Таллинна — '+money(gross(2))+'/км с НДС.'):'')
 return {ship,net,total:gross(total),region:$('zone').value,km:needKm?+$('km').value:null}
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
 const t=totals()
 if(t.ship.cost==null){msg.textContent='Укажите расстояние от Таллинна.';return}
 data.set('order',JSON.stringify({...t,items:cart.map(c=>({...c,material:materials[c.m],variant:catalog[c.m][c.v][0],...calc(c)}))}))
 }

 if(!fast)lastReceipt={id:'',items:structuredClone(cart),delivery:totals()}
 show('Заявка проверена','<p>Данные не отправлены мастеру.</p>'+(fast?'':receiptButtons())+link('К калькулятору','modal.close()'))
}
render()
