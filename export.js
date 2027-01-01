// A browser-only PDF writer. Canvas keeps Cyrillic labels independent of PDF viewer fonts.
function composePDF(images){
 const bytes=[],offsets=[0],encoder=new TextEncoder()
 let size=0
 function put(v){const b=typeof v==='string'?encoder.encode(v):v;bytes.push(b);size+=b.length}
 function obj(i,data){offsets[i]=size;put(i+' 0 obj\n'+data+'\nendobj\n')}
 put('%PDF-1.4\n')
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>')
 obj(2,'<< /Type /Pages /Count '+images.length+' /Kids ['+images.map((_,i)=>(i*3+3)+' 0 R').join(' ')+'] >>')
 images.forEach((img,i)=>{
 const n=3+i*3,stream='q 595 0 0 842 0 0 cm /A Do Q'
 obj(n,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /A ${n+1} 0 R >> >> /Contents ${n+2} 0 R >>`)
 offsets[n+1]=size
 put(`${n+1} 0 obj\n<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`)
 put(img);put('\nendstream\nendobj\n')
 obj(n+2,'<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream')
 })
 const start=size
 put('xref\n0 '+offsets.length+'\n0000000000 65535 f \n')
 for(const n of offsets.slice(1))put(String(n).padStart(10,'0')+' 00000 n \n')
 put('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF')
 return new Blob(bytes,{type:'application/pdf'})
}
async function pdfFile(items,production=false,deliveryInfo=null,id='',contact=''){
 const pages=[],date=new Date().toLocaleDateString('ru-RU')
 const c=document.createElement('canvas');c.width=1240;c.height=1754
 const ctx=c.getContext('2d')
 const logo=new Image()
 const svg=$('offingLogo').cloneNode(true)
 svg.setAttribute('width',904);svg.setAttribute('height',240)
 logo.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.outerHTML)
 await logo.decode().catch(()=>{})
 function textAt(t,x,y,size=26,bold=false,max=1080,color='#00405a'){
 ctx.font=(bold?'bold ':'')+size+'px Arial';ctx.fillStyle=color;ctx.fillText(String(t),x,y,max)
 }
 let y
 function start(title){
 ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height)
 if(logo.naturalWidth)ctx.drawImage(logo,69,14,350,93)
 else textAt('Offing Glass OÜ',72,91,40,true)
 textAt(date+'   /   '+(production?'МАСТЕРСКАЯ':'РАСЧЁТ'),720,89,23,true,430,'#007a79')
 ctx.fillStyle='#007a79';ctx.fillRect(72,117,1096,4)
 textAt(title,72,178,34,true)
 y=239
 }
 function finish(){
 textAt('Эскиз для согласования  ·  Размеры в мм  ·  Проверить перед изготовлением',72,1692,22,false,985)
 textAt(pages.length+1,1120,1692)
 pages.push(Uint8Array.from(atob(c.toDataURL('image/jpeg',.92).split(',')[1]),x=>x.charCodeAt(0)))
 }
 function row(left,right=''){
 if(y>1590){finish();start('Продолжение · '+id)}
 textAt(left,72,y,26,false,right?790:1096)
 if(right){ctx.textAlign='right';textAt(right,1168,y,26,true,290);ctx.textAlign='left'}
 y+=42
 }
 for(const [i,a] of items.entries()){
 const r=calc(a),ls=geometry(a)
 start('Деталь '+(i+1)+' из '+items.length+(id?'   /   '+id:''))
 row(materials[a.m]+' · '+catalog[a.m][a.v][0]+' · '+a.t+' мм',a.n+' шт.')
 row((shapes[a.shape]||shapes.rect)+' · '+a.w+' × '+a.h+(a.shape==='round'?' · R'+a.radius:''),num(r.area,3)+' м² · ≈ '+num(r.weight,2)+' кг / шт.')
 if(production&&ls.length){
 for(let first=0;first<ls.length;first+=2){
 if(first){
 finish()
 start('Деталь '+(i+1)+' из '+items.length+' · продолжение'+(id?'   /   '+id:''))
 row(materials[a.m]+' · '+catalog[a.m][a.v][0]+' · '+a.t+' мм',a.n+' шт.')
 row('Размеры · '+a.w+' × '+a.h+' мм')
 }
 workshopPlan(ctx,a,ls,first,y);y+=690
 row('Вид спереди · X от левого края, Y от верхнего, до центра элемента.')
 for(const [j,o] of ls.slice(first,first+2).entries()){
 y+=12
 textAt('№'+(first+j+1)+'   '+describeFeature(o),72,y,26,true,1060,j?'#ad4900':'#006c70')
 y+=42
 const [l,r,t,b]=margins(a,o)
 row('До края '+(o.d?'отверстия':'выреза')+' · слева '+l+', справа '+r+', сверху '+t+', снизу '+b)
 }
 if(a.exampleOffsets||ls.slice(first,first+2).some(o=>o.auto))row('Положение элементов примерное. Сверить с эскизом до изготовления.')
 }
 }else{
 const img=new Image()
 img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(plan(a).replace('width="100%"','width="1200" height="720"'))
 await img.decode();ctx.drawImage(img,90,y,1060,636);y+=665
 }
 row('Край · '+edges[a.bevel?3:a.edge]+(a.bevel?' · фацет':'')+(a.film?' · защитная плёнка':''))
 if(production)for(const i of a.extras||[])if(addOns[i])row(addOns[i].name)
 if(a.hinge)row(a.hinge.model+' · '+(a.hinge.right?'справа':'слева'))
 if(!production&&ls.length)row('Вид спереди. X от левого края, Y от верхнего, до центра.')
 if(!production)ls.forEach((o,j)=>{
 row('№'+(j+1)+'   '+describeFeature(o),o.auto?'Уточнить позицию':'')
 const [l,r,t,b]=margins(a,o)
 row('     До края '+(o.d?'отверстия':'выреза')+' · слева '+l+', справа '+r+', сверху '+t+', снизу '+b)
 })
 if(!production){
 const prices=document.createElement('div')
 prices.innerHTML=priceLines(r,a)
 for(const line of prices.children)row(line.firstElementChild.textContent,line.lastElementChild.textContent)
 row('За деталь с НДС × '+a.n+(r.quote?' · без услуг по запросу':''),money(gross(r.net)))
 }
 if(i===items.length-1){
 if(contact&&!production)row(contact)
 if(deliveryInfo)row(deliveryInfo.region+' · '+deliveryInfo.ship.name,production?'':money(gross(deliveryInfo.ship.cost)))
 if(!production)row('Итого с НДС '+limits.tax+'%'+(!deliveryInfo?' · без доставки':'')+(items.some(a=>calc(a).quote)?' · без услуг по запросу':''),money(deliveryInfo?.total??orderGross(items)))
 }
 finish()
 }
 return composePDF(pages)
}
async function downloadPDF(production=false,all=false,receipt=null){
 try{
 const items=receipt?.items??(all?cart:[p])
 const deliveryInfo=receipt?.delivery??(all&&$('totals')?totals():null)
 if(deliveryInfo?.ship.cost===null){alert('Сначала укажите расстояние.');return}
 const file=await pdfFile(structuredClone(items),production,deliveryInfo,receipt?.id,receipt?.contact)
 const a=document.createElement('a');a.href=URL.createObjectURL(file)
 a.download='Offing-Glass-'+(production?'workshop':'quote')+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }catch(e){console.error(e);alert('Не удалось создать PDF. Проверьте размеры и попробуйте ещё раз.')}
}
let lastReceipt
function receiptButtons(){
 return '<div class="toolRow"><button class="outline" onclick="downloadPDF(false,true,lastReceipt)">Расчёт заказа (PDF)</button><button class="outline" onclick="downloadPDF(true,true,lastReceipt)">Чертёж для мастерской (PDF)</button></div>'
}
function safePart(a){
 const check=(v,max=9999,min=1)=>{if(!Number.isInteger(v)||v<min||v>max)throw Error();return v}
 const points=g=>(g.points||[]).slice(0,150).map(pt=>{
 if(pt==null)return null
 if(![pt.x,pt.y].every(n=>Number.isFinite(n)&&n>=0&&n<=9999))throw Error()
 return {x:pt.x,y:pt.y}
 })
 const m=check(a.m,4,0),v=check(a.v,stockCount[m]-1,0)
 const b={...piece(),m,v,t:check(a.t),w:check(a.w),h:check(a.h),n:check(a.n,999),edge:check(a.edge,3,0),shape:Object.hasOwn(shapes,a.shape)?a.shape:'rect',film:m===1&&!!a.film,bevel:!!a.bevel}
 if(b.shape==='round')b.radius=check(a.radius)
 if(requestOnly(b))throw Error()
 b.holes=a.holes.map(g=>({q:check(g.q,150),d:check(g.d),points:points(g)}))
 b.cuts=a.cuts.map(g=>({q:check(g.q,150),size:check(g.size),depth:check(g.depth),side:check(g.side,1,0),kind:check(g.kind,1,0),far:!!g.far,points:points(g)}))
 if(a.hinge&&[0,2].includes(m)&&b.t>=4&&b.t<=6)b.hinge={...furnitureHinge,q:check(a.hinge.q,150),right:!!a.hinge.right,points:points(a.hinge)}
 if(b.bevel){b.edge=3;if(a.beforeBevel!=null)b.beforeBevel=check(a.beforeBevel,3,0)}
 if(geometryError(b,true)||m===4&&(b.holes.length||b.cuts.length||b.edge||b.bevel||b.shape!=='rect'))throw Error()
 return b
}
async function sharePart(){if(testMode)return show('Тестовый расчёт','Изменённые цены и материалы доступны только в этом браузере.')
 if(error())return
 const clean=safePart(p)
 const code=btoa(unescape(encodeURIComponent(JSON.stringify(clean))))
 const url='https://sun.vova-j.website/#part='+code
 show('Ссылка на деталь','<p>По ссылке откроется эта деталь с размерами, материалом и обработкой. Контакты и файлы останутся у вас. Цена будет рассчитана по текущим тарифам.</p><input id="shareURL" readonly aria-label="Ссылка на расчёт"><button id="copyPart" class="primary">Копировать ссылку</button>')
 $('shareURL').value=url
 $('copyPart').onclick=async()=>{try{await navigator.clipboard.writeText(url);$('copyPart').textContent='Скопировано'}catch{$('shareURL').select()}}
}
if(location.hash.startsWith('#part=')){
 try{
 if(location.hash.length>64000)throw Error()
 p=safePart(JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(6))))))
 viewMode='flat'
 }catch{show('Ссылка недействительна','Проверьте, что ссылка скопирована полностью.')}
}


// Dimension pairs on separate sheets keep extension lines off other labels.
function workshopPlan(ctx,a,features,first,top){
 const k=Math.min(826/a.w,442/a.h),w=a.w*k,h=a.h*k
 const x=620-w/2,y=top+362-h/2
 const ink='#00405a',tones=['#006c70','#ad4900']
 ctx.save()
 ctx.translate(x,y)
 function line(x1,y1,x2,y2,color,width=2,dashed=false){
 ctx.beginPath();ctx.setLineDash(dashed?[8,6]:[])
 ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
 ctx.setLineDash([])
 }
 function label(value,px,py,color,angle=0,size=25){
 ctx.save();ctx.translate(px,py);ctx.rotate(angle)
 ctx.font='bold '+size+'px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.strokeStyle='white';ctx.lineWidth=8;ctx.lineJoin='round';ctx.strokeText(value,0,0)
 ctx.fillStyle=color;ctx.fillText(value,0,0);ctx.restore()
 }
 // Dimensions are measured from the left and top of the bounding rectangle.
 function measure(vertical,end,offset,value,color){
 ctx.save()
 if(vertical)ctx.transform(0,1,1,0,0,0)
 line(0,offset,end,offset,color)
 for(const u of [0,end])line(u-5,offset+8,u+5,offset-8,color,2.4)
 ctx.restore()
 const mid=Math.max(43,end/2),at=offset+(offset<0?-22:22)
 label(value,vertical?at:mid,vertical?mid:at,color,vertical?-Math.PI/2:0)
 }
 ctx.beginPath()
 if(['circle','oval'].includes(a.shape))ctx.ellipse(w/2,h/2,w/2,h/2,0,0,Math.PI*2)
 else ctx.roundRect(0,0,w,h,a.shape==='round'?a.radius*k:0)
 ctx.fillStyle='#e2f4f3';ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=2.8;ctx.stroke()
 for(const px of [0,w])line(px,-104,px,-6,ink,1.3)
 for(const py of [0,h])line(-104,py,-6,py,ink,1.3)
 measure(false,w,-96,a.w+' мм',ink)
 measure(true,h,-96,a.h+' мм',ink)
 const active=features.slice(first,first+2)
 const bottom=active.length===2&&active[0].y>active[1].y?0:1
 const right=active.length===2&&active[0].x>active[1].x?0:1
 active.forEach((o,j)=>{
 const X=o.x*k,Y=o.y*k,c=tones[j],dx=j===right?w+42:-42,dy=j===bottom?h+42:-42
 line(X,Y,X,dy,c,1.7,true);line(X,Y,dx,Y,c,1.7,true)
 if(dx>0)line(w+5,0,dx+8,0,c,1.3)
 if(dy>0)line(0,h+5,0,dy+8,c,1.3)
 measure(false,X,dy,'X '+num(o.x,Number.isInteger(o.x)?0:1),c)
 measure(true,Y,dx,'Y '+num(o.y,Number.isInteger(o.y)?0:1),c)
 })
 features.forEach((o,i)=>{
 const X=o.x*k,Y=o.y*k,W=o.width*k,H=o.height*k
 const focus=i>=first&&i<first+2,c=focus?tones[i-first]:'#87a2aa'
 ctx.beginPath()
 if(o.d)ctx.arc(X,Y,W/2,0,Math.PI*2)
 else ctx.rect(X-W/2,Y-H/2,W,H)
 ctx.fillStyle='white';ctx.fill();ctx.strokeStyle=c;ctx.lineWidth=focus?3:1.6;ctx.stroke()
 if(o.edge>=0){
 const l=X-W/2,r=X+W/2,t=Y-H/2,b=Y+H/2
 const ends=[[l,t,r,t],[r,t,r,b],[l,b,r,b],[l,t,l,b]]
 line(...ends[o.edge],'white',4)
 }
 if(!focus)return
 line(X-8,Y,X+8,Y,c);line(X,Y-8,X,Y+8,c)
 const sign=X>w/2?-1:1
 const dx=W/2+19,dy=H/2+18
 const px=X+sign*dx,py=Y+(Y<h/2?dy:-dy)
 label(String(i+1),px>=10&&px<=w-10?px:X+sign*18,py>=10&&py<=h-10?py:Y+20,c,0,22)
 })
 ctx.restore()
}
