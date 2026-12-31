let scanBatch=null,uploadFile=null
function returnUpload(){
 const file=uploadFile,previousBatch=scanBatch
 importSketch()
 if(file){
 const list=new DataTransfer();list.items.add(file)
 $('scanFile').files=list.files;previewScan(file)
 }
 scanBatch=previousBatch
 if(scanBatch){
 const btn=document.createElement('button')
 btn.id='reopenBatch';btn.className='outline wide';btn.textContent='Вернуться к деталям';btn.onclick=batchList
 $('scanPreview').after(btn)
 }
}
function batchList(){
 const batch=scanBatch
 if(!batch)return
 if(!batch.listed){batch.listed=true;modal.addEventListener('close',()=>{if(scanBatch===batch)scanBatch=null},{once:true})}
 const count=batch.approved.filter(Boolean).length
 const ready=batch.example&&!count?batch.parts.map(sketchDraft):batch.approved.filter(Boolean)
 const eligible=ready.filter(a=>!calc(a).review).length
 const single=batch.example&&eligible===1&&batch.parts.length===2
 const name=single&&(batch.approved[1]||!count)?'правую':'левую'
 const entries=batch.parts.map((a,i)=>{
 const b=batch.approved[i]
 const preview=b||sketchDraft(a)
 if(batch.example&&preview)return sampleRow(preview,i,!!b)
 return `<button class="partReview" onclick="inspectPart(${i})">${preview?'<span class="partThumb">'+plan(preview)+'</span>':''}<span>№ ${i+1} · ${escapeHTML(a.label||'Деталь')}<small>${b?b.w:a.width??'?'} × ${b?b.h:a.height??'?'} мм · ${b?b.n:a.quantity??'?'} шт.</small></span><b>${b?'✓ Проверено':'Проверить'}</b></button>`
 })
 show('Детали на эскизе',`<div id="original"></div>${batch.example?'<small>'+materials[batch.parts[0].m]+' '+batch.parts[0].t+' мм · отступы примерные</small>':'<p>Сверьте размеры с оригиналом и подтвердите нужные детали.</p>'}
 ${batch.warning?'<p class="error">'+escapeHTML(batch.warning)+'</p>':''}
 
 ${entries.join('')}
 <button class="primary" onclick="acceptBatch()">${single?'Добавить '+name+' деталь в заказ':ready.length?(eligible?('Добавить в заказ · '+eligible+' из '+batch.parts.length):'Отдельный запрос на вырез'):'Проверить первую деталь →'}</button>
 ${batch.example?'':link('Добавить деталь вручную','inspectPart(-1)')}`)
 $('original').append(batch.picture)
 backTo(uploadFile?'К загруженному файлу':'К загрузке эскиза',returnUpload)
}
function inspectPart(i){
 const batch=scanBatch
 if(i<0){i=batch.parts.length;batch.parts.push({label:'Вручную',holes:[],cuts:[]})}
 const finish=a=>{batch.approved[i]=a;batchList()}
 if(batch.approved[i])openStudio(batch.approved[i],0,finish)
 else if(batch.example&&i<2){
 openStudio(sketchDraft(batch.parts[i]),i===0?1:0,finish)
 }else reviewScan(batch.parts[i],finish,i)
}
function acceptBatch(){
 if(!scanBatch)return
 const checked=scanBatch.approved.filter(Boolean)
 if(!checked.length){
 if(!scanBatch.example)return inspectPart(0)
 checked.push(...scanBatch.parts.map(sketchDraft))
 }
 const invalid=checked.findIndex(a=>!a||geometryError(a,true))
 if(invalid>=0){
 const index=scanBatch.approved.indexOf(checked[invalid])
 return inspectPart(index<0?invalid:index)
 }
 const allowed=checked.filter(a=>!calc(a).review)
 if(!allowed.length)return riskRequest(checked[0],scanBatch.file,true)
 if(scanBatch.example)for(const [i,info] of scanBatch.parts.entries()){
 const item=scanBatch.approved[i]||sketchDraft(info)
 if(calc(item).review&&!riskQueue.some(a=>JSON.stringify(a)===JSON.stringify(item)))riskQueue.push(item)
 }
 cart.push(...allowed)
 if(scanBatch.file)orderAttachment=scanBatch.file
 scanBatch=null;modal.close();showBasket('Добавлено в заказ · '+allowed.length)
}
let aiReady=false

const tips={limit:'Лимит запросов или оплаты исчерпан.',key:'Проверьте ключ на сервере.',disabled:'Внесите размеры вручную.',format:'Выберите JPG, PNG или PDF до 8 МБ.',api:'Ошибка сервиса распознавания. Попробуйте позже.',incomplete:'Не удалось распознать всё. Загрузите одну деталь.'}
function quickImport(){
 const files=modal.querySelector('[name=files]')?.files
 importSketch()
 if(files?.length){$('scanFile').files=files;previewScan(files[0])}
}
function importSketch(){
 uploadFile=null
 modal.addEventListener('close',()=>{uploadFile=null},{once:true})
 show('Из фото в чертёж',`${trialPanel()}
 ${aiReady?'<p>До 8 деталей на листе. Пронумеруйте их и подпишите размеры в мм. ИИ подготовит чертежи для проверки.</p>':''}
 <label class="upload">Фото или PDF до 8 МБ<span>Выбрать файл</span><input id="scanFile" type="file" accept="image/png,image/jpeg,application/pdf" onchange="previewScan(this.files[0])"></label>
 <div id="scanPreview"></div>
 ${aiReady?'<label><input type="checkbox" id="consent">Передать эскиз в OpenAI для платного распознавания. Уберите личные данные из файла.</label><button class="primary" id="scanButton" onclick="scan()">Распознать с ИИ</button>':''}
 <div id="scanMsg" role="status"></div>
 <button class="outline wide" onclick="reviewScan({holes:[],cuts:[]})">Перенести размеры вручную</button>
 <button class="link wide" onclick="sendSketch()">Быстрый запрос с файлом</button>`)
}
function previewScan(f){
 if(uploadFile!==f){scanBatch=null;$('reopenBatch')?.remove()}
 uploadFile=null
 $('scanPreview').replaceChildren()
 if(!f)return
 if(f.size>8*1024*1024||!['application/pdf','image/jpeg','image/png'].includes(f.type)){
 $('scanMsg').textContent=tips.format;$('scanFile').value='';return
 }
 uploadFile=f
 $('scanMsg').textContent=''
 const url=URL.createObjectURL(f),pic=document.createElement(f.type==='application/pdf'?'iframe':'img')
 pic.src=url;pic.title='Эскиз';$('scanPreview').append(pic)
 const open=document.createElement('a');open.href=url;open.target='_blank';open.rel='noopener';open.textContent='Открыть файл · '+f.name
 $('scanPreview').append(open)
 modal.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true})
}
function sendSketch(){
 const files=$('scanFile').files
 quick()
 backTo('К загрузке эскиза',returnUpload)
 if(files.length){const el=modal.querySelector('[name=files]');el.files=files;el.dispatchEvent(new Event('change'))}
}
function reviewScan(data,finish=null,index=0){
 const picture=finish?scanBatch.picture:$('scanPreview')
 const numInput=(name,value)=>'<label>'+name+'<input type="number" step="0.1" min="0" max="9999" required value="'+(Number.isFinite(value)?value:'')+'"></label>'
 const group=(obj,cut)=>'<div class="entry featureScan" data-cut="'+cut+'"><div class="between">'+(cut?'Вырез':'Отверстие')+'<button type="button" class="link danger" onclick="this.closest(\'.entry\').remove()">Убрать</button></div><div class="row">'+(cut?numInput('Ширина',obj.width)+numInput('Высота',obj.height):numInput('Ø',obj.diameter))+numInput('X центра',obj.x)+numInput('Y центра',obj.y)+'</div>'+(cut?'<select required aria-label="Сторона выреза"><option value="">Сторона…</option>'+['inside','top','right','bottom','left'].map((v,i)=>'<option value="'+i+'" '+(v===obj.side?'selected':'')+'>'+['Внутри',...sides][i]+'</option>').join('')+'</select>':'')+'</div>'
 show(finish?'Деталь №'+(index+1)+' · проверка':'Сверьте с оригиналом',`<form id="review"><div id="original"></div><p>${escapeHTML(data.notes)}</p>
 <p>Размеры в мм. Укажите пропуски. Координаты центра от верхнего левого угла.</p>
 <label>Форма<select id="outline" required><option value="">Выберите…</option>${Object.keys(shapes).map(v=>'<option value="'+v+'" '+(data.shape===v?'selected':'')+'>'+shapes[v]+'</option>').join('')}</select></label>
 <div class="row" id="sizeScan">${numInput('Ширина',data.width)+numInput('Длина',data.height)+numInput('Толщина',data.thickness??(finish?null:p.t))+numInput('Количество',data.quantity??(finish?null:1))}</div>
 <label id="radiusScan" hidden>Радиус<input type="number" min="1" value="${Number.isInteger(data.radius)?data.radius:''}"></label>
 ${data.holes.map(g=>group(g,false)).join('')+data.cuts.map(g=>group(g,true)).join('')}
 <label>Материал<select id="reviewMaterial">${materials.map((m,i)=>'<option value="'+i+'" '+(i===p.m?'selected':'')+'>'+m+'</option>').join('')}</select></label>
 <label>Тип<select id="reviewType"></select></label>
 <p>${finish?'Каждая деталь проверяется отдельно.':'Чертёж заменит размеры и обработку этой детали.'} Дополнения можно внести в редакторе.</p>
 <label><input type="checkbox" required>Я проверил размеры, количество и расположение элементов</label>
 <div class="error" id="reviewMsg"></div><button class="primary">Проверить на чертеже</button></form>`)
 $('original').append(picture)
 backTo(finish?'К списку деталей':uploadFile?'К загруженному файлу':'К загрузке эскиза',finish?batchList:returnUpload)
 function alignCuts(){
 const [w,h]=Array.from($('sizeScan').querySelectorAll('input'),el=>+el.value)
 for(const el of $('review').querySelectorAll('[data-cut="true"]')){
 const [width,height,x,y]=el.querySelectorAll('input'),edge=+el.querySelector('select').value-1
 x.readOnly=edge===1||edge===3
 y.readOnly=edge===0||edge===2
 if(x.readOnly)x.value=edge===1?w-width.value/2:width.value/2
 if(y.readOnly)y.value=edge===2?h-height.value/2:height.value/2
 }
 }
 $('review').addEventListener('input',alignCuts)
 alignCuts()
 $('reviewMaterial').onchange=()=>{
 const m=+$('reviewMaterial').value
 $('reviewType').replaceChildren(...catalog[m].slice(0,stockCount[m]).map(([name],i)=>new Option(name,String(i))))
 if(p.m===m)$('reviewType').value=p.v
 }
 $('reviewMaterial').onchange()
 $('outline').onchange=()=>{$('radiusScan').hidden=$('outline').value!=='round';$('radiusScan').querySelector('input').required=!$('radiusScan').hidden}
 $('outline').onchange()
 $('review').onsubmit=e=>{
 e.preventDefault()
 const values=el=>Array.from(el.querySelectorAll('input'),n=>+n.value)
 const [w,h,t,n]=values($('sizeScan'))
 if(![w,h,t,n].every(Number.isInteger)||!w||!h||!t||n<1||n>999){$('reviewMsg').textContent='Проверьте размеры и количество.';return}
 const a={...piece(),m:+$('reviewMaterial').value,v:+$('reviewType').value,w,h,n,t,shape:$('outline').value}
 if(a.shape==='round')a.radius=+$('radiusScan').querySelector('input').value
 if(requestOnly(a)){$('reviewMsg').textContent='Такой толщины нет в расчёте для выбранного материала. Воспользуйтесь быстрым запросом.';return}
 for(const el of document.querySelectorAll('.featureScan')){
 const nums=values(el),y=nums.pop(),x=nums.pop(),points=[{x,y}]
 if(nums.some(n=>!Number.isInteger(n)||n<1)){$('reviewMsg').textContent='Размеры отверстий и вырезов должны быть положительными.';return}
 if(el.dataset.cut==='false')a.holes.push({q:1,d:nums[0],points})
 else{
 const edge=+el.querySelector('select').value-1,side=edge<0?0:edge%2
 if(edge>=0&&[y,x,y,x][edge]!==[nums[1]/2,w-nums[0]/2,h-nums[1]/2,nums[0]/2][edge]){$('reviewMsg').textContent='Проверьте положение выреза.';return}
 a.cuts.push({q:1,kind:edge<0?1:0,side,far:edge>=2,size:nums[side],depth:nums[1-side],points})
 }
 }
 if(a.m===4&&(a.shape!=='rect'||a.holes.length||a.cuts.length)){$('reviewMsg').textContent='Нестандартный стеклопакет оформляется через быстрый запрос.';return}
 const reviewNodes=Array.from(modal.childNodes),previous=dialogBack
 openStudio(a,0,finish)
 backTo('К эскизу и размерам',()=>{
 modal.replaceChildren(...reviewNodes);dialogBack=previous;modal.scrollTop=0
 })
 }
}
function routePanel(){
 return `<div id="routing" hidden><label>Город или адрес в Эстонии<input id="destination" placeholder="Например, Tartu"></label><small>Поиск через Photon и OSRM. Будут отправлены адрес и координаты. Отправная точка — центр Таллинна.</small><button class="outline wide" onclick="findAddress()" id="findAddress">Найти адрес</button><div id="places"></div><small>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></small></div>`
}
async function findAddress(){
 const q=$('destination').value.trim(),out=$('places'),btn=$('findAddress')
 if(!q)return
 btn.disabled=true;out.textContent='Поиск…'
 try{
 const r=await fetch('https://photon.komoot.io/api/?limit=5&countrycode=ee&q='+encodeURIComponent(q),{signal:AbortSignal.timeout(10000),referrerPolicy:'no-referrer'})
 const data=await r.json()
 out.replaceChildren()
 for(const loc of data.features.filter(f=>f.properties.countrycode==='EE')){
 const s=loc.properties,b=document.createElement('button')
 b.textContent=[s.name,s.street,s.housenumber,s.city,s.county].filter(Boolean).join(' ')
 b.className='wide link';b.onclick=()=>routeKm(loc.geometry.coordinates,b.textContent,out)
 out.append(b)
 }
 if(!out.children.length)out.textContent='Адрес не найден. Уточните адрес или введите километры вручную.'
 }catch{out.textContent='Поиск недоступен. Введите километры вручную.'}finally{btn.disabled=false}
}
async function routeKm(pair,label,out){
 out.textContent='Проверяем маршрут…'
 try{
 const r=await fetch('https://router.project-osrm.org/route/v1/driving/24.7536,59.437;'+pair.join(',')+'?overview=false',{signal:AbortSignal.timeout(12000),referrerPolicy:'no-referrer'})
 const data=await r.json()
 if(!out.isConnected||zone!==3)return
 const km=Math.ceil(data.routes[0].distance/1000)
 if(!km||km<1)throw Error()
 $('km').value=km;$('address').querySelector('input').value=label;totals()
 out.textContent=label+' · ≈ '+km+' км по дороге. Проверьте адрес и расстояние.'
 }catch{out.textContent='Маршрут недоступен. Введите расстояние вручную.'}
}

function trialPanel(){
 if(p.m===4)return ''
 return `<button class="trialPhoto" onclick="startExample()"><img src="two-parts.jpg?v=0fd3b4949bf3" alt="Фото листа с двумя эскизами"><span>Две детали на одном фото<b>Посмотреть чертежи →</b></span></button>`
}
function sketchDraft(a){
 if(!a.width||!a.height||!['rect','oval','circle','round'].includes(a.shape))return null
 const part={...piece(),exampleOffsets:!!a.exampleOffsets,m:a.m??0,v:a.v??0,t:a.t??4,shape:a.shape,w:a.width,h:a.height,radius:a.radius||0}
 for(const g of a.holes){
 if(!g.diameter)continue
 part.holes.push({q:1,d:g.diameter,points:g.x!=null&&g.y!=null?[{x:g.x,y:g.y}]:[]})
 }
 for(const g of a.cuts){
 const edge=['top','right','bottom','left'].indexOf(g.side),side=edge>0?edge%2:0
 if(!g.width||!g.height||edge<0&&g.side!=='inside')continue
 part.cuts.push({q:1,kind:edge<0?1:0,side,far:edge>=2,size:side?g.height:g.width,depth:side?g.width:g.height,points:g.x!=null&&g.y!=null?[{x:g.x,y:g.y}]:[]})
 }
 return part
}
const sampleParts=[
 {width:200,height:450,holes:[{diameter:60,x:45,y:380}],cuts:[{side:'inside',width:70,height:50,x:115,y:170}]},
 {width:400,height:600,holes:[{diameter:60,x:150,y:260}],cuts:[{side:'right',width:50,height:110,x:375,y:300}]}
].map(a=>({...a,shape:'rect',quantity:1,exampleOffsets:true}))
function sampleFigure(part){
 const w=part.w,h=part.h
 if(part.shape!=='rect'||geometry(part).length!==2||!part.holes.length||!part.cuts.length)return plan(part,-1,false,true)
 const [hole,cut]=geometry(part)
 if(!hole.d||cut.d||![-1,1,2].includes(cut.edge))return plan(part,-1,false,true)
 const left=cut.x-cut.width/2,right=left+cut.width,top=cut.y-cut.height/2
 const notch=cut.edge===2?'H'+right+'V'+top+'H'+left+'V'+h:''
 return `<svg viewBox="-12 -12 ${w+24} ${h+24}" role="img" aria-label="Деталь ${w} на ${h} мм" fill="white" stroke="#007a79" stroke-width="4"><path fill="#c6eae9" d="M0 0H${w}${cut.edge===1?'V'+top+'H'+left+'v'+cut.height+'H'+w:''}V${h}${notch}H0Z"/><circle cx="${hole.x}" cy="${hole.y}" r="${hole.d/2}"/>${cut.edge>=0?'':'<rect x="'+left+'" y="'+top+'" width="'+cut.width+'" height="'+cut.height+'"/>'}</svg>`
}
$('smallPlan').innerHTML=sampleFigure(sketchDraft(sampleParts[1]))
function sampleRow(part,i,checked){
 const captions=geometry(part).map(o=>o.d?'Ø '+o.d:o.edge===1?'Справа '+o.group.size+' мм, глубина '+o.group.depth+' мм':(o.edge<0?'Внутри':sides[o.edge])+' '+o.width+' × '+o.height)
 return `<button class="partReview sampleRow" onclick="inspectPart(${i})"><span class="sampleFigure">${sampleFigure(part)}</span><span>${part.w} × ${part.h} мм<small>${captions.join(' · ')}</small>${calc(part).review?'<small class="reviewFlag">Риск поломки · отдельный запрос</small>':''}<b>${calc(part).review?'Изменить или запросить →':checked?'✓ Проверено':'Проверить →'}</b></span></button>`
}
function startExample(){
 const picture=document.createElement('a')
 picture.href='two-parts.jpg?v=0fd3b4949bf3';picture.target='_blank';picture.rel='noopener'
 picture.textContent='Открыть исходное фото ↗'
 scanBatch={example:true,picture,approved:[],parts:sampleParts.map(a=>({...structuredClone(a),m:p.m,v:p.v,t:p.t}))}
 batchList()
}
