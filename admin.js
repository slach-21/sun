// Included only in the non-submitting static builds.
const testMode=new URLSearchParams(location.search).get('admin')==='1'
const previewCartKey=testMode?'glassTestCart':'glassCart'
const previewRiskKey=testMode?'glassTestRisk':'glassRisk'
;(()=>{
 const footer=document.querySelector('footer')
 if(!testMode){
   footer.insertAdjacentHTML('beforeend',' · <a href="?admin=1">Админка · тест</a>')
   return
 }
 const key='offing-prices-v1'
 const labels={bevel:'Фацет / м',film:'Плёнка / м²',cut:'Боковой вырез до 50 мм / шт.',grind:'Тех. шлифовка / м',courier:'Курьер / упаковка',tallinn:'Таллинн',harju:'Харьюмаа',km:'Остальная Эстония / км'}
 const validName=n=>typeof n==='string'&&/^[\p{L}\p{N} .,+()\/-]{1,45}$/u.test(n)&&n.trim().length
 const validPrice=n=>Number.isFinite(n)&&n>=.01&&n<=100000
 const base=catalog.map((list,m)=>structuredClone(list.slice(0,stockCount[m])))
 function apply(data){
   const lists=structuredClone(base)
   for(const {m,v,t,price,name,img} of data.rows){
     if(!Number.isInteger(m)||!lists[m]||!Number.isInteger(v)||v<0||v>lists[m].length||!Number.isInteger(t)||t<1||t>100||m===2&&!temper[t]||m===4&&t!==24||!validPrice(price))throw Error()
     if(v===lists[m].length){
       if(!validName(name)||!Number.isInteger(img)||img<0||img>8)throw Error()
       lists[m].push([name,img,{}])
     }
     lists[m][v][2][t]=price
   }
   for(const k of Object.keys(labels))if(!validPrice(data.fees[k]))throw Error()
   for(const k of Object.keys(labels))tariffs[k]=data.fees[k]
   lists.forEach((list,m)=>{stockCount[m]=list.length;catalog[m]=list.concat(special[m])})
 }
 function reset(){
   for(const k of [key,previewCartKey,previewRiskKey])localStorage.removeItem(k)
 }
 let data={rows:[],fees:{...tariffs}}
 try{if(localStorage[key]){const saved=JSON.parse(localStorage[key]);apply(saved);data=saved}}
 catch{reset()}
 document.body.insertAdjacentHTML('afterbegin','<div id="testBar"><button>Управление ценами</button><span>Тест · только у вас</span><a href="?">Выйти</a></div>')
 const bar=document.getElementById('testBar')
 bar.querySelector('button').onclick=()=>panel()
 let m=0,v=0,t=4
 const options=(arr,selected)=>arr.map(([k,n])=>'<option value="'+k+'" '+(k===selected?'selected':'')+'>'+n+'</option>').join('')
 const priceField=(id,label,value)=>'<label>'+label+'<input id="'+id+'" type="number" step="0.01" min="0.01" max="100000" required inputmode="decimal" value="'+value+'"></label>'
 function panel(tab=0,message=''){
   const list=catalog[m].slice(0,stockCount[m]),fresh=v===list.length
   const rates=fresh?{}:list[v][2]
   const thickness=Object.keys(rates).map(Number)
   const add=fresh||!rates[t]
   const tabs=['Материалы','Услуги','Доставка']
   const keys=Object.keys(labels).slice(tab===1?0:4,tab===1?4:8)
   const fields=tab?keys.map(k=>priceField(k+'Fee',labels[k],tariffs[k])).join(''):
     '<label>Материал<select id="category">'+options(materials.map((n,i)=>[i,n]),m)+'</select></label>'+
     '<label>Тип<select id="variant">'+options([...list.map(([n],i)=>[i,n]),...(m===4?[]:[[list.length,'＋ Добавить тип']])],v)+'</select></label>'+
     (fresh?'<label>Название<input id="newName" required maxlength="45" placeholder="Например, Графит"></label><label>Образец<select id="texture">'+options(['Прозрачное','Зеркало','Закалённое','Бронза','Стеклопакет','Осветлённое','Серое','Матовое','Узорчатое'].map((n,i)=>[i,n]),m)+'</select></label>':
     '<label>Толщина<select id="thick">'+options([...thickness.map(n=>[n,n+' мм']),...(m===4?[]:[[0,'＋ Добавить толщину']])],t)+'</select></label>')+
     (add?'<label>Новая толщина, мм<input id="newThick" type="number" min="1" max="100" required></label>':'')+
     priceField('rateInput',m===2?'Стекло без закалки, €/м²':'Цена, €/м²',rates[t]??'')+
     '<output id="grossRate"></output>'+
     (m===4||add?'':'<div class="priceAdds"><button type="button" id="addType">＋ Новый тип</button><button type="button" id="addSize">＋ Толщина</button></div>')
   show('Управление ценами','<div id="pricePanel"><small>Цены в евро без НДС. Изменения видны только в этом браузере.</small><div class="priceTabs">'+tabs.map((n,i)=>'<button aria-pressed="'+(i===tab)+'">'+n+'</button>').join('')+'</div><form>'+fields+'<div role="status">'+message+'</div><button class="primary">'+(add&&!tab?'Добавить в каталог':'Сохранить цены')+'</button></form><button class="link" id="tryPrice">'+(tab?'Вернуться к расчёту':'Проверить в калькуляторе →')+'</button><button class="link danger" id="resetTest">Сбросить тестовые данные</button></div>')
   const root=$('pricePanel')
   root.querySelectorAll('.priceTabs button').forEach((el,i)=>el.onclick=()=>panel(i))
   const status=root.querySelector('[role=status]')
   $('resetTest').onclick=()=>{if(confirm('Вернуть исходные цены и очистить тестовую корзину?')){reset();location.reload()}}
   $('tryPrice').hidden=!tab&&add
   $('tryPrice').onclick=()=>{
     if(tab)return modal.close()
     edit(-1);Object.assign(p,{m,v,t});startManual()
   }
   if(!tab){
     if($('addType')){
       $('addType').onclick=()=>{v=list.length;t=0;panel();$('newName').focus()}
       $('addSize').onclick=()=>{t=0;panel();$('newThick').focus()}
     }
     $('category').onchange=e=>{m=+e.target.value;v=0;t=+Object.keys(catalog[m][0][2])[0];panel()}
     $('variant').onchange=e=>{v=+e.target.value;t=+Object.keys(list[v]?.[2]||{})[0]||0;panel()}
     if(!fresh)$('thick').onchange=e=>{t=+e.target.value;panel()}
     const preview=()=>{
       const value=+$('rateInput').value,extra=m===2?temper[add?+$('newThick').value:t]:0
       $('grossRate').textContent=validPrice(value)&&extra!=null?'С НДС'+(extra?' и закалкой':'')+' · '+money(gross(value+extra))+'/м²':''
     }
     $('rateInput').oninput=preview
     if(add)$('newThick').oninput=preview
     preview()
   }
   root.querySelector('form').onsubmit=e=>{
     e.preventDefault()
     const next=structuredClone(data)
     let size=t
     if(tab)for(const k of keys)next.fees[k]=+$(k+'Fee').value
     else{
       size=add?+$('newThick').value:t
       const name=fresh?$('newName').value.trim():list[v][0]
       if(!validName(name)&&fresh)return status.textContent='Укажите название буквами и цифрами.'
       if(fresh&&catalog[m].some(([n])=>n.toLowerCase()===name.toLowerCase()))return status.textContent='Такой тип уже есть.'
       if(add&&rates[size])return status.textContent='Эта толщина уже есть. Выберите её в списке.'
       if(m===2&&!temper[size])return status.textContent='Закалка доступна для 4, 5, 6 и 8 мм.'
       if(v<base[m].length)next.rows=next.rows.filter(row=>row.m!==m||row.v!==v||row.t!==size)
       next.rows.push({m,v,t:size,name,img:fresh?+$('texture').value:list[v][1],price:+$('rateInput').value})
     }
     try{localStorage[key]=JSON.stringify(next)}catch{return status.textContent='Браузер не смог сохранить изменения.'}
     apply(next);data=next;t=size
     render()
     if(!$('orderHome').hidden)drawBasket()
     panel(tab,'✓ Сохранено в этом браузере')
   }
 }
 window.addEventListener('DOMContentLoaded',()=>panel())
})()
