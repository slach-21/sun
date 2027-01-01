const shapes={rect:'Прямоугольник',round:'Скруглённые углы',circle:'Круг',oval:'Овал'}
const sides=['Сверху','Справа','Снизу','Слева']
const roundMM=x=>Math.round(x*10)/10
function geometry(a){
 const list=[],w=a.w,h=a.h
 const holes=a.holes.reduce((n,g)=>n+g.q,0)
 let serial=0
 const edgeTotals=[0,0,0,0],edgeIndex=[0,0,0,0]
 for(const c of a.cuts)if(!c.kind)edgeTotals[cutEdge(c)]+=c.q
 function place(group,type,i,count){
 const angle=2*Math.PI*(type==='hole'?serial++/holes:i/count)
 const single=(type==='hole'?holes:count)===1
 const side=type==='cut'&&!group.kind
 const edge=cutEdge(group)
 const point=group.points?.[i]
 const d=type==='hinge'?26:group.d
 const width=d||(group.side?group.depth:group.size),height=d||(group.side?group.size:group.depth)
 let x=point?.x??(single?w/2:w*(.5+.32*Math.cos(angle)))
 let y=point?.y??(single?h/2:h*(.5+.32*Math.sin(angle)))
 if(type==='hinge'){
 x=group.right?w-19:19
 y=point?.y??(count===1?h/2:h*(.12+.76*i/(count-1)))
 }
 if(side){
 const fraction=(++edgeIndex[edge])/(edgeTotals[edge]+1)
 if(group.side){x=edge===1?w-width/2:width/2;y=point?.y??h*fraction}
 else {y=edge===0?height/2:h-height/2;x=point?.x??w*fraction}
 }
 list.push({group,type,i,x:roundMM(x),y:roundMM(y),width,height,d,edge:side?edge:-1,auto:!point})
 }
 for(const [type,groups] of [['hole',a.holes],['cut',a.cuts],['hinge',a.hinge?[a.hinge]:[]]]){
 for(const group of groups)for(let i=0;i<group.q&&list.length<151;i++)place(group,type,i,group.q)
 }
 return list
}
function inside(a,x,y,margin=0){
 const u=Math.abs(x-a.w/2),v=Math.abs(y-a.h/2)
 if(a.shape==='circle'||a.shape==='oval')return (u/(a.w/2))**2+(v/(a.h/2))**2<=1+1e-10
 if(u>a.w/2+1e-8||v>a.h/2+1e-8)return false
 if(a.shape!=='round')return true
 const r=a.radius
 return Math.hypot(Math.max(0,u-a.w/2+r),Math.max(0,v-a.h/2+r))<=r+1e-8
}
function intersects(a,b){
 if(!a.d&&b.d)return intersects(b,a)
 const x=Math.abs(a.x-b.x),y=Math.abs(a.y-b.y)
 if(!a.d)return 2*x<=a.width+b.width&&2*y<=a.height+b.height
 if(b.d)return 2*Math.hypot(x,y)<=a.d+b.d
 return 2*Math.hypot(Math.max(0,x-b.width/2),Math.max(0,y-b.height/2))<=a.d
}
function geometryError(a,allowReview=false){
 if(a.shape==='circle'&&a.w!==a.h)return 'У круга ширина и длина должны совпадать.'
 if(a.shape==='round'&&(!Number.isFinite(a.radius)||a.radius<=0||2*a.radius>Math.min(a.w,a.h)))return 'Радиус должен быть положительным и не больше половины меньшей стороны.'
 const ls=geometry(a)
 if(ls.length>150)return 'Для более 150 элементов воспользуйтесь быстрым запросом.'
 for(const [i,o] of ls.entries()){
 if(o.edge>=0&&['circle','oval'].includes(a.shape))return 'Боковой вырез на криволинейном краю согласуйте через быстрый запрос.'
 const div=typeof limits==='undefined'?3:limits.divisor
 if(o.type==='cut'&&!allowReview&&(o.width>a.w/div||o.height>a.h/div))return 'Вырез №'+(i+1)+' превышает '+(div===3?'⅓':'1/'+div)+' стороны.'
 const x=o.x-o.width/2,y=o.y-o.height/2
 const within=[x,x+o.width].every(u=>[y,y+o.height].every(v=>inside(a,u,v)))
 if(!within||o.edge<0&&(x<=0||y<=0||x+o.width>=a.w||y+o.height>=a.h))return 'Элемент №'+(i+1)+' слишком близко к краю или выходит за контур.'
 for(let j=0;j<i;j++)if(intersects(o,ls[j]))return 'Элементы №'+(j+1)+' и №'+(i+1)+' пересекаются или касаются.'
 }
 return ''
}
function positionFeature(o,x,y){
 o.group.points??=[]
 o.group.points[o.i]={x:roundMM(x),y:roundMM(y)}
}
function cutEdge(g){return (g.side||0)+(g.far?2:0)}
function margins(a,o,center=false){
 const u=center?0:o.width/2,v=center?0:o.height/2
 return [o.x-u,a.w-o.x-u,o.y-v,a.h-o.y-v].map(roundMM)
}
function span(a,o){
 const vertical=o.edge%2===1
 const end=(vertical?a.h:a.w)-o.group.size
 const min=a.shape==='round'?a.radius:0
 return {vertical,min,max:end-min,end,offset:margins(a,o)[vertical?2:0]}
}
function slideCut(a,o,value){
 const {vertical}=span(a,o)
 const center=value+o.group.size/2
 positionFeature(o,vertical?o.x:center,vertical?center:o.y)
}
function setSide(g,edge){
 g.kind=edge<0?1:0;g.side=edge<0?0:edge%2;g.far=edge>=2
 delete g.points
}
// Positions use the centre of the opening. Only a cut touching the outline is a side cut.
function moveCut(a,o,x,y,snap=0){
 const halfW=o.width/2,halfH=o.height/2
 x=roundMM(Math.min(a.w-halfW,Math.max(halfW,x)))
 y=roundMM(Math.min(a.h-halfH,Math.max(halfH,y)))
 const gaps=[y-halfH,a.w-x-halfW,a.h-y-halfH,x-halfW]
 let edge=o.edge>=0&&gaps[o.edge]<=snap?o.edge:gaps.indexOf(Math.min(...gaps))
 if(gaps[edge]>snap||['circle','oval'].includes(a.shape))edge=-1
 if(edge===0)y=halfH
 if(edge===2)y=a.h-halfH
 if(edge===1)x=a.w-halfW
 if(edge===3)x=halfW
 if(edge!==o.edge&&o.group.q>1){
 // Separate the moving cut without moving the other copies in this group.
 const copies=geometry(a).filter(f=>f.group===o.group)
 const singles=copies.map(f=>({...o.group,q:1,points:[{x:f.x,y:f.y}]}))
 a.cuts.splice(a.cuts.indexOf(o.group),1,...singles)
 o={...o,group:singles[o.i],i:0}
 }
 const g=o.group
 if(edge!==o.edge){
 setSide(g,edge)
 g.size=g.side?o.height:o.width
 g.depth=g.side?o.width:o.height
 }
 positionFeature(o,x,y)
 return edge
}
function describeFeature(o){
 return (o.d?(o.type==='hinge'?'Петля':'Отверстие')+' Ø'+o.d:(o.edge<0?'Центральный':sides[o.edge])+' · '+o.width+' × '+o.height)+' · X '+o.x+' · Y '+o.y
}
if(typeof module!=='undefined')module.exports={geometry,geometryError,positionFeature,intersects,span,slideCut,margins,setSide,moveCut}
