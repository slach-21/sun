// Tallina klaas.xlsx, Sheet1. Amounts in EUR before VAT.
let vat = .24
const limits={kg:28,short:1000,long:2000,glazing:0.5,hardening:0.5,depth:50,divisor:3,markup:40,tax:24}
const divisionLabel=()=>limits.divisor===3?'⅓':'1/'+limits.divisor
const maxPack=()=>Math.round(limits.kg*1e6)
const addOns=[]
const pendingThickness=new Map()
const drillBands=[[1,4,null],[5,10,4],[11,20,4.5],[21,25,5],[26,26,6.5],[27,30,7],[31,40,7],[41,50,7],[51,60,7.5],[61,72,9.5],[73,9999,null]]
const polish={2:null,3:3.5,4:3.5,5:4.5,6:4.5,8:5,10:null,12:null,15:null,19:null,24:null}

const materials = ['Стекло','Зеркало','Закалённое стекло','Жаропрочное стекло','Стеклопакет']
const clear = ['Прозрачное',0,{2:19,3:19,4:20,5:26,6:34,8:51}]
const tones = {4:31.5,6:42,8:59.5}
const glass = [clear,['Осветлённое',5,{4:31.5,6:42.5}],['Серое',6,tones],['Бронза',3,tones],['Матовое',7,{4:34}],['Узорчатое',8,{4:50}],['Тёмно-серое',6,{6:70}],['Millenium',8,{4:62}],['Flutes',8,{4:62}],...['9003','9005','1013'].map(n=>['RAL '+n,7,{4:60}])]
const temper = {4:22,5:24,6:26,8:29}
const catalog = [
 [...glass,['Армированное',0,{6:60}],['Триплекс 33.1',2,{6:65}],['Триплекс 44.1',2,{8:68}]],
 [['Серебро',1,{3:34,4:34,6:45}],['Осветлённое',5,{4:57}],['Серое',6,{4:44}],['Бронза',3,{4:44}]],
 glass.slice(0,5).map(([name,img,r])=>[name,img,Object.fromEntries(Object.entries(r).filter(([t])=>temper[t]))]),
 [['Каминное и противопожарное',3,{4:300}]], [['4 / 16 / 4',4,{24:70}]]
]
// Empty rates are request-only. Replace these availability lists after stock import.
const special=[
 [['Матовое осветлённое',7,{}],['Матовое серое',6,{}],['Матовое бронза',3,{}],['Узорчатое бронза',8,{}],['Узорчатое жёлтое',8,{}],['Триплекс Opal 33.1',2,{}],['Триплекс Opal 44.1',2,{}],['Триплекс осветлённый',5,{}],['Триплекс другой толщины',2,{}]],
 [['Другой оттенок',1,{}]],
 [['Другое закалённое',2,{}]],
 [],
 [['Другая формула',4,{}]]
]
const stockCount=catalog.map(list=>list.length)
catalog.forEach((list,m)=>list.push(...special[m]))
const presetThickness=([m,v])=>m===1&&v===1&&!catalog[m][v][2][6]?[6]:[0,2].includes(m)&&v<=4?
 [...(v===1?[8]:v===4?[6,8]:[]),10,12,15,19].filter(t=>!catalog[m][v][2][t]):[]
const specialThickness=([m,v])=>[...new Set([...presetThickness([m,v]),...pendingThickness.get(m+'-'+v)||[]])].filter(t=>!catalog[m][v][2][t])
const requestOnly=p=>!catalog[p.m][p.v][2][p.t]
const tariffs={matte:null,deep:null,circle:null,oval:null,round:null,hinge:6.5,bevel:2,film:5,cut:15,grind:2.5,courier:30,tallinn:45,harju:90,km:2}
const edges=['Без обработки','Техническая','Матовая','Полировка']
const cuts=['Боковой','Центральный']
const furnitureHinge={model:'Salice Mini 600 C6C7C39',diameter:26,gap:6,min:4,max:6}
const piece=()=>({m:0,v:0,t:4,w:800,h:600,n:1,edge:0,film:false,bevel:false,holes:[],cuts:[]})
function needsCutReview(p,c){
 return (limits.divisor*c.size>(c.side?p.h:p.w)||limits.divisor*c.depth>(c.side?p.w:p.h))
}
function calc(p){
 const {m,v,t,w,h,holes}=p,edge=p.bevel?3:p.edge
 const oval=p.shape==='oval'||p.shape==='circle'
 const radius=p.shape==='round'?Math.min(p.radius||0,w/2,h/2):0
 const area=(oval?Math.PI*w*h/4:w*h-(4-Math.PI)*radius*radius)/1e6
 const perimeter=(oval?Math.PI*(3*(w+h)-Math.sqrt((3*w+h)*(w+3*h)))/2:2*(w+h)-(8-2*Math.PI)*radius)/1000
 const weight=area*(m===4?8:t)*2.5
 const rate=catalog[m][v][2][t], extra=m===2?temper[t]:0
 if(requestOnly(p))return {area,weight,lines:[],rate:null,quote:true,net:null}
 const lines=[[m===2?'Стекло':materials[m],rate*(m===4?Math.max(limits.glazing,area):area)]]
 if(oval||radius)lines.push([oval?(p.shape==='circle'?'Раскрой круга':'Овальный раскрой'):'Скругление R'+radius,tariffs[p.shape]])
 if(extra) lines.push(['Закалка',extra*Math.max(limits.hardening,area)])
 if(m===1&&p.film) lines.push(['Защитная плёнка',area*tariffs.film])
 const edgeRate=edge===1?tariffs.grind:edge===2?tariffs.matte:polish[t]
 if(edge) lines.push([(['','Тех. шлифовка','Матовая шлифовка','Полировка'][edge])+' · '+(+(perimeter*p.n).toFixed(3)).toLocaleString("ru-RU")+' м',edgeRate==null?null:edgeRate*perimeter])
 if(p.bevel) lines.push(['Фацет · '+(+(perimeter*p.n).toFixed(3)).toLocaleString("ru-RU")+' м',tariffs.bevel*perimeter])
 for(const {d,q} of holes) lines.push(['Ø '+d+' мм × '+q,drillingCost(d,q)])
 if(p.hinge) lines.push(['Под петлю · Ø'+p.hinge.diameter+' мм · '+(p.hinge.right?'справа':'слева')+' × '+p.hinge.q,tariffs.hinge*p.hinge.q])
 for(const c of p.cuts){
 const review=needsCutReview(p,c)
 const cutRate=c.depth>limits.depth?tariffs.deep:tariffs.cut
 const fee=review||c.hinge||cutRate==null?null:cutRate*(c.kind?1+limits.markup/100:1)*c.q
 lines.push([cuts[c.kind]+' вырез · '+(review?'согласовать с мастером':c.hinge?'мебельная петля':(c.depth<=limits.depth?'до ':'более ')+limits.depth+' мм')+' × '+c.q,fee])
 }
 for(const [i,service] of addOns.entries())if(p.extras?.includes(i))lines.push([service.name,service.price==null?null:service.price*(service.unit==='м²'?area:service.unit==='м'?perimeter:1)])
 return {area,weight,lines,review:p.cuts.some(c=>needsCutReview(p,c)),cutMultipliers:p.cuts.map(c=>c.kind?1+limits.markup/100:1),rate:rate+extra,quote:lines.some(l=>l[1]==null),net:Number((lines.reduce((a,l)=>a+l[1],0)*p.n).toFixed(10))}
}
function drillingCost(d,q){
 const cost=drillBands.find(([lo,hi])=>d>=lo&&d<=hi)?.[2]??null
 return cost===null?null:cost*q
}
// Round VAT-inclusive prices once per order row, then sum integer cents.
const grossCents=net=>Math.round(Number((net*(1+vat)*100).toFixed(7)))
const orderGross=items=>items.reduce((sum,a)=>sum+grossCents(calc(a).net),0)/100

// Try filling each heavy package with an exact one- or two-piece match
// before using the remaining space. Keep the better of both valid packings.
function matchedPacking(list,limit,lower,upper){
 const remaining=new Map()
 for(const {kg,n} of list)remaining.set(kg,(remaining.get(kg)||0)+n)
 const sizes=[...remaining.keys()]
 let count=0,budget=100000
 const take=(k,n=1)=>remaining.set(k,remaining.get(k)-n)
 for(const heavy of sizes){
   while(remaining.get(heavy)){
     if(++count>=upper||--budget<0)return upper
     take(heavy)
     let room=limit-heavy
     if(room!==heavy&&remaining.get(room)){take(room);continue}
     for(const k of sizes){
       if(--budget<0)return upper
       const other=room-k
       if(remaining.get(k)&&remaining.get(other)>(other===k?1:0)){
         take(k);take(other);room=0;break
       }
     }
     if(!room)continue
     for(const k of sizes){
       if(--budget<0)return upper
       const n=Math.min(remaining.get(k),Math.floor(room/k))
       take(k,n);room-=k*n
       if(!room)break
     }
   }
 }
 return Math.max(lower,count)
}

function packingCount(list){
 const limit=maxPack(),boxes=[],weights=[]
 let sum=0
 for(const {kg,n} of list){
 sum+=kg*n
 if(weights.length<65)weights.push(...Array(Math.min(n,65-weights.length)).fill(kg))
 let remaining=n
 for(let j=0;j<boxes.length&&remaining;j++){
 const used=Math.min(remaining,Math.floor((limit-boxes[j])/kg))
 boxes[j]+=used*kg;remaining-=used
 }
 while(remaining>0){
 const used=Math.min(remaining,Math.floor(limit/kg))
 if(used<1)return Infinity
 boxes.push(used*kg);remaining-=used
 }
 }
 // The greedy packing is a valid upper bound. Try smaller counts, skipping symmetric boxes.
 const min=Math.max(Math.ceil(sum/limit),weights.filter(k=>2*k>limit).length)
 if(min===boxes.length)return boxes.length
 const upper=matchedPacking(list,limit,min,boxes.length)
 if(weights.length>64||min===upper)return upper
 let budget=80000
 for(let count=min;count<upper&&budget>0;count++){
 const used=Array(count).fill(0),visited=new Set()
 function fit(i){
 if(i===weights.length)return true
 // Only the multiset of remaining capacities matters, not box order.
 const key=i+':'+used.slice().sort((a,b)=>a-b).join(',')
 if(visited.has(key)||--budget<=0)return false
 visited.add(key)
 const seen=new Set()
 for(let j=0;j<count;j++){
 if(used[j]+weights[i]>limit||seen.has(used[j]))continue
 seen.add(used[j]);used[j]+=weights[i]
 if(fit(i+1))return true
 used[j]-=weights[i]
 if(!used[j]||budget<=0)break
 }
 return false
 }
 if(fit(0))return count
 }
 return upper
}
function courierFits(p){
 return Math.round(calc(p).weight*1e6)<=maxPack()&&Math.min(p.w,p.h)<=limits.short&&Math.max(p.w,p.h)<=limits.long
}
function delivery(items,zone,km){
 if(!zone)return {name:'Самовывоз',cost:0}
 const list=items.map(p=>({...p,kg:Math.round(calc(p).weight*1e6)})).sort((a,b)=>b.kg-a.kg)
 if(!items.every(courierFits))
 return {name:'Доставка фирмы',cost:zone===1?tariffs.tallinn:zone===2?tariffs.harju:km>0?tariffs.km*km:null}
 // Heavy pieces that cannot share even with the lightest piece are fixed single packages.
 const lightest=list.at(-1)?.kg||0
 let singles=0
 const shared=list.filter(a=>{
 if(a.kg+lightest<=maxPack())return true
 singles+=a.n
 return false
 })
 const packages=singles+packingCount(shared)
 return {name:'Курьер по Эстонии',packages,cost:tariffs.courier*packages}
}
if(typeof module!=='undefined')module.exports={piece,calc,delivery,requestOnly,grossCents,orderGross,catalog,materials,furnitureHinge}
