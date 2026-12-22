/* Golf Vintertræning · Svinganalyse. Kører lokalt i browseren. */
(function(){'use strict';
/* ===== Svinganalyse: beregningsmotor (ren matematik, ingen DOM) ===== */
const GA_IDX={nose:0,eyeL:2,eyeR:5,earL:7,earR:8,shL:11,shR:12,elL:13,elR:14,wrL:15,wrR:16,pinL:17,pinR:18,idxL:19,idxR:20,hipL:23,hipR:24,knL:25,knR:26,anL:27,anR:28,heelL:29,heelR:30,toeL:31,toeR:32};
const GA_BALL_CM=4.27;
const GA_CLUBS={
  'Køller':['Driver','3-wood','5-wood'],
  'Jern og wedges':['3i','4i','5i','6i','7i','8i','9i','PW','A','52°','56°','60°'],
  'Putter':['Putter']
};
const GA_CLUBLEN={'Driver':115.6,'3-wood':109,'5-wood':107,'3i':99,'4i':97.7,'5i':96.4,'6i':95.1,'7i':93.8,'8i':92.5,'9i':91.2,'PW':91,'A':90,'52°':90,'56°':90,'60°':90,'Putter':87};
const GA_VIEWS={dtl:'Down the line – kamera bag dig på mållinjen',fo:'Face on – kamera ud for bolden, mod dig'};
function gaClubClass(c){if(c==='Putter')return 'putter';if(c==='Driver')return 'driver';if(c==='3-wood'||c==='5-wood')return 'wood';if(c==='3i'||c==='4i'||c==='5i')return 'long';if(c==='6i'||c==='7i'||c==='8i')return 'mid';return 'short'}
/* Redigerbare tolerancer: ok hvis min<=værdi<=max. Realistiske amatørmål, ikke tour-tal. */
const GA_TOL_DEFAULT={
  tempo:{min:2.4,max:3.6,label:'Tempo (baglæns : nedsving)',unit:':1'},
  headSide:{min:-4,max:4,label:'Hoved sideværts',unit:'cm'},
  headHeight:{min:-4,max:4,label:'Hoved op/ned',unit:'cm'},
  backAddr:{min:25,max:50,label:'Rygvinkel ved adresse',unit:'°'},
  backDelta:{min:-5,max:5,label:'Rygvinkel: ændring',unit:'°'},
  earlyExt:{min:-6,max:3,label:'Early extension (hofte mod bolden)',unit:'cm'},
  shoulderPlane:{min:-10,max:12,label:'Skulderplan ved top',unit:'°'},
  planeP6:{min:-30,max:6,label:'Hænder over svingplan (P6)',unit:'cm'},
  planeTop:{min:-35,max:14,label:'Hænder over svingplan (top)',unit:'cm'},
  rearElbow:{min:-60,max:3,label:'Bagerste albue over skulder ved top',unit:'cm'},
  rearKnee:{min:-5,max:10,label:'Bagerste knæ: mistet bøjning',unit:'°'},
  ballPos:{min:-3,max:3,label:'Boldposition (afvigelse fra mål)',unit:'cm'},
  stance:{min:0.9,max:1.5,label:'Stance-bredde / skulderbredde',unit:'×'},
  sway:{min:-5,max:3,label:'Sway ved top (hofte væk fra target)',unit:'cm'},
  slide:{min:5,max:15,label:'Slide ved impact (hofte mod target)',unit:'cm'},
  headBehind:{min:0,max:30,label:'Hoved bag bolden ved impact',unit:'cm'},
  shoulderTilt:{min:25,max:45,label:'Skulderhældning ved top',unit:'°'},
  leadArm:{min:150,max:180,label:'Forreste arm ved top (albuevinkel)',unit:'°'},
  shoulderRot:{min:70,max:110,label:'Skulderdrejning ved top',unit:'°'},
  hipRot:{min:30,max:60,label:'Hoftedrejning ved top',unit:'°'},
  shaftLean:{min:-5,max:15,label:'Skafthældning ved impact',unit:'°'},
  pTempo:{min:1.6,max:2.4,label:'Putt-tempo (baglæns : fremad)',unit:':1'},
  pLen:{min:1.0,max:2.2,label:'Slaglængde: gennemslag / baglæns',unit:'×'},
  pHead:{min:0,max:10,label:'Hoved stille under slaget',unit:'mm'},
  pHip:{min:0,max:10,label:'Hofter stille under slaget',unit:'mm'},
  pKnee:{min:0,max:12,label:'Knæ stille under slaget',unit:'mm'},
  pEyes:{min:-3,max:3,label:'Øjne over bolden',unit:'cm'},
  pRock:{min:0,max:6,label:'Skuldrenes vippen',unit:'°'},
  pWrist:{min:0,max:6,label:'Forreste håndled: brud',unit:'°'},
  pStart:{min:-1.5,max:1.5,label:'Startlinje i forhold til hul (− venstre, + højre)',unit:'°'}
};
const GA_WEIGHTS={
 dtl:{tempo:15,earlyExt:20,backDelta:15,headHeight:10,headSide:8,planeP6:10,shoulderPlane:8,rearElbow:7,rearKnee:7},
 fo:{tempo:15,ballPos:15,sway:12,slide:12,headBehind:10,headSide:8,shoulderTilt:8,leadArm:8,stance:5,shaftLean:7},
 pdtl:{pTempo:25,pHead:20,pHip:15,pKnee:10,pEyes:20,pRock:10,pStart:25},
 pfo:{pTempo:25,pLen:15,pHead:15,pHip:10,pKnee:5,pWrist:15,ballPos:10,shaftLean:5}
};
/* ---------- små hjælpere ---------- */
const gaMed=a=>{const b=a.filter(x=>isFinite(x)).sort((x,y)=>x-y);if(!b.length)return NaN;const m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2};
const gaMean=a=>{const b=a.filter(x=>isFinite(x));return b.length?b.reduce((x,y)=>x+y,0)/b.length:NaN};
const gaDeg=r=>r*180/Math.PI;
const gaClamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function gaOneEuro(vals,ts,minCut,beta,dcut){
  const out=new Array(vals.length);let xp=null,dxp=0,tp=null;
  const alpha=(dt,fc)=>{const tau=1/(2*Math.PI*fc);return 1/(1+tau/dt)};
  for(let i=0;i<vals.length;i++){
    const x=vals[i],t=ts[i];
    if(!isFinite(x)){out[i]=NaN;xp=null;continue}
    if(xp===null){xp=x;dxp=0;tp=t;out[i]=x;continue}
    const dt=Math.max(1e-4,t-tp);tp=t;
    const dx=(x-xp)/dt;dxp=dxp+alpha(dt,dcut)*(dx-dxp);
    const fc=minCut+beta*Math.abs(dxp);
    xp=xp+alpha(dt,fc)*(x-xp);out[i]=xp;
  }
  return out;
}
/* ---------- forbehandling: huller, udglatning ---------- */
function gaPrepare(frames,o){
  o=o||{};const N=frames.length,H=o.H||1,slow=o.slowmo>1?o.slowmo:1;
  const t=frames.map(f=>f.t/slow);
  const S={N,t,H,W:o.W||1,X:[],Y:[],V:[],U:[],flags:{gapsFilled:0,uncertain:0}};
  for(let k=0;k<33;k++){
    let x=new Array(N),y=new Array(N),v=new Array(N),miss=new Array(N);
    for(let i=0;i<N;i++){
      const l=frames[i].lm&&frames[i].lm[k];
      if(l&&l.v>=0.4&&isFinite(l.x)&&isFinite(l.y)){x[i]=l.x;y[i]=l.y;v[i]=l.v;miss[i]=false}
      else{x[i]=NaN;y[i]=NaN;v[i]=l?l.v||0:0;miss[i]=true}
    }
    // interpolér huller under 3 frames
    for(let i=0;i<N;){
      if(!miss[i]){i++;continue}
      let j=i;while(j<N&&miss[j])j++;
      const len=j-i;
      if(len<3&&i>0&&j<N){for(let q=i;q<j;q++){const a=(q-i+1)/(len+1);x[q]=x[i-1]+(x[j]-x[i-1])*a;y[q]=y[i-1]+(y[j]-y[i-1])*a;miss[q]=false;S.flags.gapsFilled++}}
      i=j;
    }
    const xs=gaOneEuro(x.map(a=>a/H),t,1.5,8,1).map(a=>a*H),ys=gaOneEuro(y.map(a=>a/H),t,1.5,8,1).map(a=>a*H);
    S.X.push(xs);S.Y.push(ys);S.V.push(v);S.U.push(miss);
    S.flags.uncertain+=miss.filter(Boolean).length;
  }
  S.fps=N>1?(N-1)/(t[N-1]-t[0]):0;
  return S;
}
/* ---------- geometri ---------- */
const gaPt=(S,k,i)=>({x:S.X[k][i],y:S.Y[k][i]});
function gaMid(S,a,b,i){const A=S.X[a][i],B=S.X[b][i],C=S.Y[a][i],D=S.Y[b][i];
  const okA=isFinite(A),okB=isFinite(B);
  if(okA&&okB)return{x:(A+B)/2,y:(C+D)/2};if(okA)return{x:A,y:C};if(okB)return{x:B,y:D};return{x:NaN,y:NaN}}
function gaSide(handed){return handed==='L'?{lead:'R',trail:'L'}:{lead:'L',trail:'R'}}
function gaIdx(name,side){return GA_IDX[name+side]}
function gaHands(S,i,sd){return gaMid(S,GA_IDX['wr'+sd.lead],GA_IDX['wr'+sd.trail],i)}
function gaHead(S,i){
  const ks=[GA_IDX.nose,GA_IDX.earL,GA_IDX.earR,GA_IDX.eyeL,GA_IDX.eyeR];let sx=0,sy=0,n=0;
  ks.forEach(k=>{if(isFinite(S.X[k][i])){sx+=S.X[k][i];sy+=S.Y[k][i];n++}});
  return n?{x:sx/n,y:sy/n}:{x:NaN,y:NaN};
}
const gaDist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function gaAngle(a,b,c){ // vinkel ved b
  const v1={x:a.x-b.x,y:a.y-b.y},v2={x:c.x-b.x,y:c.y-b.y};
  const d=Math.hypot(v1.x,v1.y)*Math.hypot(v2.x,v2.y);if(!d)return NaN;
  return gaDeg(Math.acos(gaClamp((v1.x*v2.x+v1.y*v2.y)/d,-1,1)));
}
const gaAvg=(S,fn,i,r)=>{const a=[];for(let q=Math.max(0,i-r);q<=Math.min(S.N-1,i+r);q++){const v=fn(q);if(isFinite(v))a.push(v)}return gaMean(a)};
function gaTorso(S,i){const sh=gaMid(S,GA_IDX.shL,GA_IDX.shR,i),hp=gaMid(S,GA_IDX.hipL,GA_IDX.hipR,i);return gaDist(sh,hp)}
function gaTorsoLen(S){const a=[];for(let i=0;i<S.N;i+=Math.max(1,Math.floor(S.N/40)))a.push(gaTorso(S,i));return gaMed(a)||1}
/* ---------- faser ---------- */
function gaHandSeries(S,sd){
  const hx=[],hy=[];for(let i=0;i<S.N;i++){const h=gaHands(S,i,sd);hx.push(h.x);hy.push(h.y)}
  return{hx,hy};
}
function gaSpeed(S,hx,hy,Lt){
  const v=new Array(S.N).fill(0);
  for(let i=1;i<S.N-1;i++){const dt=S.t[i+1]-S.t[i-1];if(dt>0&&isFinite(hx[i+1]+hx[i-1]+hy[i+1]+hy[i-1]))v[i]=Math.hypot(hx[i+1]-hx[i-1],hy[i+1]-hy[i-1])/dt/Lt}
  return v;
}
function gaSwingPhases(S,sd){
  const Lt=gaTorsoLen(S),{hx,hy}=gaHandSeries(S,sd),vs=gaSpeed(S,hx,hy,Lt),N=S.N;
  const sm=a=>{const o=a.slice();for(let i=2;i<N-2;i++)o[i]=(a[i-2]+a[i-1]+a[i]+a[i+1]+a[i+2])/5;return o};
  const v=sm(vs);
  let tmp=v.slice(0,Math.max(5,N>>2)),base=gaMed(tmp)||0;
  const vmax=Math.max(...v);
  // adresse: stilstand i starten; takeaway = første vedvarende bevægelse
  const thr=Math.max(0.12,0.05*vmax,base*3);
  const minHold=Math.max(3,Math.round(0.08*S.fps));
  let tk=-1;
  for(let i=0;i<N-minHold;i++){let ok=true;for(let q=0;q<minHold;q++)if(!(v[i+q]>thr)){ok=false;break}if(ok){tk=i;break}}
  if(tk<1)return{ok:false,reason:'Kunne ikke finde starten på svinget (ingen tydelig bevægelse).'};
  const hipY=gaAvg(S,q=>gaMid(S,GA_IDX.hipL,GA_IDX.hipR,q).y,Math.max(0,tk-2),2);
  const addY=gaAvg(S,q=>hy[q],Math.max(0,tk-2),2),addX=gaAvg(S,q=>hx[q],Math.max(0,tk-2),2);
  // impact-kandidat: hurtigste hånd mens hænderne er lave
  let ip=-1,best=-1;
  for(let i=tk+3;i<N-1;i++){if(hy[i]>=addY-0.35*Lt&&v[i]>best){best=v[i];ip=i}}
  if(ip<0)return{ok:false,reason:'Kunne ikke finde impact.'};
  // top = højeste hånd før impact
  let top=tk+1,ymin=Infinity;for(let i=tk+1;i<ip;i++)if(hy[i]<ymin){ymin=hy[i];top=i}
  // alternativ top: langsomste hånd i vinduet omkring højeste punkt
  let top2=top,vlow=Infinity;const lo=Math.max(tk+1,top-Math.round(0.25*S.fps)),hi=Math.min(ip-1,top+Math.round(0.25*S.fps));
  for(let i=lo;i<=hi;i++)if(v[i]<vlow){vlow=v[i];top2=i}
  // impact forfinet: hænderne tættest på adresse-positionen med høj fart
  let imp=ip,dm=Infinity;const win=Math.round(0.12*S.fps)+1;
  for(let i=Math.max(top+1,ip-win);i<=Math.min(N-2,ip+win);i++){if(v[i]<0.5*best)continue;const d=Math.hypot(hx[i]-addX,hy[i]-addY);if(d<dm){dm=d;imp=i}}
  // P2 / P6: hænder i hoftehøjde
  let p2=tk;for(let i=tk;i<=top;i++){if(hy[i]<=hipY){p2=i;break}}
  let p6=imp;for(let i=top;i<=imp;i++){if(hy[i]>=hipY){p6=i;break}}
  // finish: stilstand efter impact
  let fin=N-1;const thf=Math.max(0.15,0.03*vmax);
  for(let i=imp+Math.round(0.1*S.fps)+1;i<N-minHold;i++){let ok=true;for(let q=0;q<minHold;q++)if(!(v[i+q]<thf)){ok=false;break}if(ok){fin=i;break}}
  return{ok:true,P1:Math.max(0,tk-1),P2:p2,P4:top,P4alt:top2,P6:p6,P7:imp,P10:fin,Lt,hx,hy,v,vmax,addX,addY,hipY};
}
function gaPuttPhases(S,sd){
  const Lt=gaTorsoLen(S),{hx,hy}=gaHandSeries(S,sd),vs=gaSpeed(S,hx,hy,Lt),N=S.N;
  const v=vs.map((x,i)=>{let s=0,n=0;for(let q=i-2;q<=i+2;q++)if(q>=0&&q<N){s+=vs[q];n++}return s/n});
  const vmax=Math.max(...v),thr=Math.max(0.03,0.08*vmax),minHold=Math.max(3,Math.round(0.06*S.fps));
  let tk=-1;for(let i=0;i<N-minHold;i++){let ok=true;for(let q=0;q<minHold;q++)if(!(v[i+q]>thr)){ok=false;break}if(ok){tk=i;break}}
  if(tk<1)return{ok:false,reason:'Kunne ikke finde starten på slaget.'};
  const ax=gaAvg(S,q=>hx[q],Math.max(0,tk-2),2),ay=gaAvg(S,q=>hy[q],Math.max(0,tk-2),2);
  const d=hx.map((x,i)=>Math.hypot(x-ax,hy[i]-ay));
  // top: første tydelige lokale maksimum af afstanden efter start
  let top=tk;
  for(let i=tk+1;i<N-1;i++){if(d[i]>=d[i-1]&&d[i]>=d[i+1]&&d[i]>0.01*Lt){let ok=true;for(let q=i;q<Math.min(N,i+Math.round(0.1*S.fps)+1);q++)if(d[q]>d[i]+1e-9){ok=false;break}if(ok){top=i;break}}}
  if(top<=tk)return{ok:false,reason:'Kunne ikke finde toppen af det baglæns slag.'};
  // impact: efter top, hurtigste frame hvor hænderne er tæt på adresse
  let imp=top+1,bv=-1;
  for(let i=top+1;i<N-1;i++){if(d[i]<=0.5*d[top]+0.02*Lt&&v[i]>bv){bv=v[i];imp=i}if(d[i]>d[top]*1.05&&i>imp+2)break}
  let fin=N-1;for(let i=imp+2;i<N-minHold;i++){let ok=true;for(let q=0;q<minHold;q++)if(!(v[i+q]<thr)){ok=false;break}if(ok){fin=i;break}}
  return{ok:true,P1:Math.max(0,tk-1),P4:top,P7:imp,P10:fin,Lt,hx,hy,d,v,vmax,addX:ax,addY:ay};
}
/* ---------- kalibrering ---------- */
function gaScale(S,ph,o){
  const out={methods:{},warn:null};
  if(o.ball&&o.ball.dPx>0)out.methods.ball=GA_BALL_CM/o.ball.dPx;
  const i0=ph.P1,r=3;
  const seg=(a,b)=>gaAvg(S,q=>Math.hypot(S.X[a][q]-S.X[b][q],S.Y[a][q]-S.Y[b][q]),i0,r);
  const shin=gaMean([seg(GA_IDX.knL,GA_IDX.anL),seg(GA_IDX.knR,GA_IDX.anR)]);
  const thigh=gaMean([seg(GA_IDX.hipL,GA_IDX.knL),seg(GA_IDX.hipR,GA_IDX.knR)]);
  const torso=gaAvg(S,q=>gaTorso(S,q),i0,r);
  const sum=shin+thigh+torso;
  if(isFinite(sum)&&sum>0)out.methods.height=(0.779*(o.heightCm||178))/sum;
  if(o.clubPts&&o.clubPts.grip&&o.clubPts.head&&o.clubLenCm){const L=Math.hypot(o.clubPts.grip.x-o.clubPts.head.x,o.clubPts.grip.y-o.clubPts.head.y);if(L>20)out.methods.club=o.clubLenCm/L}
  const vals=Object.values(out.methods);
  out.primary=out.methods.ball||out.methods.height||out.methods.club||null;
  out.primaryName=out.methods.ball?'bold':out.methods.height?'højde':out.methods.club?'køllelængde':null;
  if(vals.length>1){const m=gaMed(vals);out.spread=(Math.max(...vals)-Math.min(...vals))/m;if(out.spread>0.10)out.warn='Skalaen fra de forskellige metoder afviger ca. '+Math.round(out.spread*100)+' %. Mål i cm er derfor mere usikre.'}
  return out;
}
/* ---------- målinger ---------- */
function gaStatus(id,val,tol){
  if(!isFinite(val))return'na';
  const t=tol[id];if(!t)return'info';
  return val>=t.min&&val<=t.max?'ok':'warn';
}
function gaExpBall(club){ // forventet boldposition i cm: ref 'hæl' (foran for target) eller 'midte'
  const c=gaClubClass(club);
  if(c==='driver')return{ref:'hæl',v:0,txt:'ud for indersiden af forreste hæl'};
  if(c==='wood')return{ref:'hæl',v:-2.5,txt:'ca. 2–3 cm bag forreste hæl'};
  if(c==='long')return{ref:'hæl',v:-5,txt:'ca. 5 cm bag forreste hæl'};
  if(c==='mid')return{ref:'midte',v:1.5,txt:'lige foran midten'};
  if(c==='putter')return{ref:'midte',v:2,txt:'lidt foran midten'};
  return{ref:'midte',v:0,txt:'midt i stancen'};
}
function gaStanceRange(club){const c=gaClubClass(club);if(c==='driver')return[1.2,1.6];if(c==='wood')return[1.15,1.5];if(c==='long'||c==='mid')return[1.0,1.35];if(c==='putter')return[0.8,1.3];return[0.85,1.2]}
function gaAnalyse(frames,o){
  const opt=Object.assign({handed:'R',view:'dtl',club:'7i',heightCm:178,slowmo:1,tol:{}},o);
  const tol=Object.assign({},GA_TOL_DEFAULT);for(const k in opt.tol)tol[k]=Object.assign({},GA_TOL_DEFAULT[k]||{},opt.tol[k]);
  const S=gaPrepare(frames,{H:opt.H,W:opt.W,slowmo:opt.slowmo});
  const sd=gaSide(opt.handed),putt=opt.club==='Putter';
  const ph=putt?gaPuttPhases(S,sd):gaSwingPhases(S,sd);
  const R={putt,view:opt.view,club:opt.club,handed:opt.handed,fps:S.fps,N:S.N,metrics:[],checks:[],notes:[],tol,phases:null,scale:null};
  if(!ph.ok){R.error=ph.reason;R.notes.push(ph.reason);return{R,S,ph}}
  const ov=gaMeasure(S,ph,opt,tol,R,sd);
  R.phases={P1:ph.P1,P2:ph.P2,P4:ph.P4,P6:ph.P6,P7:ph.P7,P10:ph.P10};
  return{R,S,ph,ov};
}
/* Genberegn målinger med (evt. rettede) faser, fx efter at brugeren har trukket i tidslinjen */
function gaRemeasure(S,phases,opt,tol0){
  const tol=Object.assign({},GA_TOL_DEFAULT);for(const k in (tol0||{}))tol[k]=Object.assign({},GA_TOL_DEFAULT[k]||{},tol0[k]);
  const sd=gaSide(opt.handed),putt=opt.club==='Putter';
  const base=putt?gaPuttPhases(S,sd):gaSwingPhases(S,sd);
  const ph=Object.assign({},base,phases,{ok:true});
  const R={putt,view:opt.view,club:opt.club,handed:opt.handed,fps:S.fps,N:S.N,metrics:[],checks:[],notes:[],tol,phases:Object.assign({},phases),scale:null};
  gaMeasure(S,ph,opt,tol,R,sd);return R;
}
function gaMeasure(S,ph,opt,tol,R,sd){
  const putt=R.putt,view=opt.view,club=opt.club;
  const how=[];R.how=how;
  const sc=gaScale(S,ph,opt);R.scale={primary:sc.primary,name:sc.primaryName,methods:sc.methods,spread:sc.spread||null,warn:sc.warn};
  const s=sc.primary||0.25; // cm pr. px
  if(!sc.primary)R.notes.push('Skalaen kunne ikke bestemmes. Mål i cm er ikke vist.');
  if(sc.warn)R.checks.push({level:'warn',text:sc.warn});
  how.push('Skala: '+(sc.primaryName?sc.primaryName+' ('+(s*10).toFixed(2)+' mm pr. pixel)':'ukendt')+(sc.spread!=null?' · afvigelse mellem metoder '+Math.round(sc.spread*100)+' %':''));
  const t=S.t,i1=ph.P1;
  const add=(id,val,extra)=>{
    const m=Object.assign({id,label:(tol[id]&&tol[id].label)||id,unit:(tol[id]&&tol[id].unit)||'',value:val,status:gaStatus(id,val,tol),tol:tol[id]?{min:tol[id].min,max:tol[id].max}:null,approx:false,explain:''},extra||{});
    R.metrics.push(m);return m;
  };
  const na=(id,why,label)=>add(id,NaN,{explain:why,label:label||(tol[id]&&tol[id].label)||id});
  const sh=i=>gaMid(S,GA_IDX.shL,GA_IDX.shR,i),hp=i=>gaMid(S,GA_IDX.hipL,GA_IDX.hipR,i);
  const hdA=gaAvg(S,q=>gaHead(S,q).x,i1,2),hdAy=gaAvg(S,q=>gaHead(S,q).y,i1,2);
  const hipAx=gaAvg(S,q=>hp(q).x,i1,2),hipAy=gaAvg(S,q=>hp(q).y,i1,2);
  // retning mod bold / target
  const ball=opt.ball||null;
  let dirBall=1;
  if(ball&&isFinite(hipAx))dirBall=Math.sign(ball.x-hipAx)||1;
  else{const shx=gaAvg(S,q=>sh(q).x,i1,2);dirBall=Math.sign(shx-hipAx)||1}
  const leadAn=gaPt(S,GA_IDX['an'+sd.lead],i1),trailAn=gaPt(S,GA_IDX['an'+sd.trail],i1);
  const dirTarget=Math.sign(leadAn.x-trailAn.x)||1;
  R.dirBall=dirBall;R.dirTarget=dirTarget;
  // vinkelselvkontrol
  const shW=gaAvg(S,q=>Math.abs(S.X[GA_IDX.shL][q]-S.X[GA_IDX.shR][q]),i1,3),Lt=gaTorsoLen(S),ratio=shW/Lt;
  R.viewRatio=ratio;
  if(view==='fo'&&ratio<0.45)R.checks.push({level:'warn',text:'Videoen ligner en Down the line-vinkel, men du har valgt Face on (skulderbredden er smal i billedet). Tjek vinklen.'});
  if(view==='dtl'&&ratio>0.8)R.checks.push({level:'warn',text:'Videoen ligner en Face on-vinkel, men du har valgt Down the line (skuldrene er brede i billedet). Tjek vinklen.'});
  // opsætningstjek
  const ankTilt=gaDeg(Math.atan2(leadAn.y-trailAn.y,leadAn.x-trailAn.x));
  if(view==='fo'&&isFinite(ankTilt)){const a=Math.abs(ankTilt)>90?180-Math.abs(ankTilt):Math.abs(ankTilt);if(a>6)R.checks.push({level:'warn',text:'Kameraet ser skævt ud (fødderne hælder ca. '+a.toFixed(0)+'°). Hold telefonen vandret.'})}
  if(S.fps<55)R.checks.push({level:'warn',text:'Lav billedfrekvens ('+Math.round(S.fps)+' fps). Hænder kan være udtværede, og tider er mere usikre. Brug slowmotion (120/240 fps) hvis muligt.'});
  const vis=gaMean([GA_IDX.shL,GA_IDX.shR,GA_IDX.hipL,GA_IDX.hipR,GA_IDX.wrL,GA_IDX.wrR].map(k=>gaMean(S.V[k])));
  if(vis<0.6)R.checks.push({level:'warn',text:'Leddene er dårligt synlige (gns. synlighed '+Math.round(vis*100)+' %). Bedre lys og tætsiddende tøj hjælper.'});
  if(S.flags.uncertain>S.N*0.05)R.checks.push({level:'warn',text:'Flere led mangler i en del af videoen. Tal markeret med "ca." er usikre.'});
  let oob=0;for(let i=0;i<S.N;i++){const h=gaHands(S,i,sd);if(isFinite(h.x)&&(h.x<0.02*S.W||h.x>0.98*S.W||h.y<0.02*S.H||h.y>0.98*S.H))oob++}
  if(oob>2)R.checks.push({level:'warn',text:'Hænderne forlader billedet i en del af svinget. Zoom ud eller flyt kameraet.'});
  const T=(a,b)=>t[b]-t[a];
  if(!putt){
    // ---- tempo ----
    const bs=T(ph.P1,ph.P4),dsA=T(ph.P4,ph.P7);
    let tempo=bs/dsA,topUsed=ph.P4,first=null;
    const plaus=(b,d)=>d>=0.2&&d<=0.5&&b>=0.4&&b<=1.8;
    if(!plaus(bs,dsA)&&ph.P4alt!=null&&ph.P4alt!==ph.P4){
      const b2=T(ph.P1,ph.P4alt),d2=T(ph.P4alt,ph.P7);
      first={bs,ds:dsA,tempo};
      if(plaus(b2,d2)){how.push('Tempo: første måling gav '+bs.toFixed(2)+' s / '+dsA.toFixed(2)+' s ('+tempo.toFixed(1)+':1), usandsynligt. Rettet ved at tage toppen som hændernes langsomste punkt: '+b2.toFixed(2)+' s / '+d2.toFixed(2)+' s.');tempo=b2/d2;topUsed=ph.P4alt}
      else how.push('Tempo: begge metoder for toppen giver usandsynlige tider ('+bs.toFixed(2)+' s / '+dsA.toFixed(2)+' s). Tjek fps eller om videoen er slowmotion.');
    }
    const bsU=T(ph.P1,topUsed),dsU=T(topUsed,ph.P7);
    const tm=add('tempo',tempo,{extra:{bs:bsU,ds:dsU},explain:'Baglæns '+bsU.toFixed(2)+' s, nedsving '+dsU.toFixed(2)+' s. Mål ca. 3:1.',approx:S.fps<100});
    R.times={backswing:bsU,downswing:dsU,top:topUsed};
    if(dsU>0.6)R.slowmoSuspect=true;
    const hdTop=gaAvg(S,q=>gaHead(S,q).x,topUsed,1),hdImp=gaAvg(S,q=>gaHead(S,q).x,ph.P7,1);
    const hdTopY=gaAvg(S,q=>gaHead(S,q).y,topUsed,1),hdImpY=gaAvg(S,q=>gaHead(S,q).y,ph.P7,1);
    const sideTop=(hdTop-hdA)*s,sideImp=(hdImp-hdA)*s;
    const side=Math.abs(sideTop)>=Math.abs(sideImp)?sideTop:sideImp;
    add('headSide',side,{approx:true,explain:(view==='fo'?'Hovedet sideværts ':'Hovedet mod/væk fra bolden ')+'ved top '+sideTop.toFixed(1)+' cm og impact '+sideImp.toFixed(1)+' cm (størst vist).'});
    const up=(hdAy-hdImpY)*s;
    add('headHeight',up,{approx:true,explain:'Positivt = hovedet rejser sig fra adresse til impact. Ved top: '+((hdAy-hdTopY)*s).toFixed(1)+' cm.'});
    if(view==='dtl'){
      const back=i=>{const a=sh(i),b=hp(i);return gaDeg(Math.atan2(Math.abs(a.x-b.x),Math.abs(a.y-b.y)))};
      let ba=gaAvg(S,back,i1,3),firstBa=ba;
      if(ba<25||ba>50){
        // alternativ: brug kun forreste side (skulder-hofte) i stedet for midtpunkter
        const lk=GA_IDX['sh'+sd.lead],lh=GA_IDX['hip'+sd.lead];
        const alt=gaAvg(S,i=>gaDeg(Math.atan2(Math.abs(S.X[lk][i]-S.X[lh][i]),Math.abs(S.Y[lk][i]-S.Y[lh][i]))),i1,3);
        how.push('Rygvinkel: første måling '+ba.toFixed(0)+'° lå uden for 25–50°. Målt igen med forreste skulder og hofte: '+alt.toFixed(0)+'°.');
        if(isFinite(alt)&&alt>=25&&alt<=50)ba=alt;
      }
      const bt=gaAvg(S,back,topUsed,2),bi=gaAvg(S,back,ph.P7,2);
      add('backAddr',ba,{approx:true,explain:'Overkroppens fremadbøjning fra lodret ved adresse.'});
      const dl=Math.abs(bt-ba)>=Math.abs(bi-ba)?bt-ba:bi-ba;
      add('backDelta',dl,{approx:true,explain:'Ændring ved top '+(bt-ba).toFixed(1)+'° og impact '+(bi-ba).toFixed(1)+'°. Mere end 5° regnes som loss of posture.'});
      const hipImp=gaAvg(S,q=>hp(q).x,ph.P7,1);
      add('earlyExt',(hipImp-hipAx)*dirBall*s,{approx:true,explain:'Hoftens bevægelse mod bolden fra adresse til impact. Bagdel-linjen er lodret gennem hoften ved adresse.'});
      const shTilt=q=>{const a=gaPt(S,GA_IDX['sh'+sd.lead],q),b=gaPt(S,GA_IDX['sh'+sd.trail],q);return gaDeg(Math.atan2(Math.abs(a.y-b.y),Math.abs(a.x-b.x)))};
      const tt=gaAvg(S,shTilt,topUsed,1);
      add('shoulderPlane',tt-ba,{approx:true,explain:'Skuldrenes hældning ved top ('+tt.toFixed(0)+'°) minus rygvinklen ved adresse ('+ba.toFixed(0)+'°). Falder den mere end ca. 10°, er skulderdrejningen flad.'});
      // svingplan: linje fra bold gennem hænder ved adresse
      if(ball){
        const hx0=ph.addX,hy0=ph.addY,dx=hx0-ball.x,dy=hy0-ball.y,L=Math.hypot(dx,dy)||1;
        const nx=dy/L,ny=-dx/L; // normal
        const dist=(x,y)=>{const d=((x-ball.x)*nx+(y-ball.y)*ny);return d};
        const up0=Math.abs(ny)>0?1:1;
        // "over planet" = væk fra jorden/fra golferen i billedets opad-retning
        const sign=(ny<0?1:-1);
        const dT=sign*dist(ph.hx[topUsed],ph.hy[topUsed])*s*-1,d6=sign*dist(ph.hx[ph.P6],ph.hy[ph.P6])*s*-1;
        R.plane={bx:ball.x,by:ball.y,hx:hx0,hy:hy0};
        add('planeTop',-dT,{approx:true,explain:'Positivt = hænderne er over planet linjen fra bolden gennem hænderne ved adresse.'});
        add('planeP6',-d6,{approx:true,explain:'Positivt = over planet (over the top). Negativt = under planet.'});
      }else{na('planeTop','Tryk på bolden for at få svingplan.');na('planeP6','Tryk på bolden for at få svingplan.')}
      // bagerste albue og knæ
      const elT=gaPt(S,GA_IDX['el'+sd.trail],topUsed),shT=gaPt(S,GA_IDX['sh'+sd.trail],topUsed);
      if(isFinite(elT.y)&&isFinite(shT.y))add('rearElbow',(shT.y-elT.y)*s,{approx:true,explain:'Positivt = bagerste albue højere end bagerste skulder (flying elbow).'});
      else na('rearElbow','Bagerste albue er skjult bag kroppen fra denne vinkel.');
      const kn=q=>gaAngle(gaPt(S,GA_IDX['hip'+sd.trail],q),gaPt(S,GA_IDX['kn'+sd.trail],q),gaPt(S,GA_IDX['an'+sd.trail],q));
      const k0=gaAvg(S,kn,i1,2),k1=gaAvg(S,kn,topUsed,2);
      if(isFinite(k0)&&isFinite(k1))add('rearKnee',k1-k0,{approx:true,explain:'Bagerste knæ: vinkel ved adresse '+k0.toFixed(0)+'°, ved top '+k1.toFixed(0)+'°. Positivt = knæet er rettet ud.'});
      else na('rearKnee','Bagerste knæ er skjult bag kroppen fra denne vinkel.');
      na('slide','Kan ikke måles fra denne vinkel (hoften bevæger sig på tværs af billedet).','Slide og vægtoverførsel');
    }else{
      // ---- forfra ----
      const hipT=gaAvg(S,q=>hp(q).x,topUsed,1),hipI=gaAvg(S,q=>hp(q).x,ph.P7,1);
      add('sway',-(hipT-hipAx)*dirTarget*s,{approx:true,explain:'Hoftens flytning væk fra target ved top. Tolerance ca. ±3 cm.'});
      add('slide',(hipI-hipAx)*dirTarget*s,{approx:true,explain:'Hoftens flytning mod target ved impact (ønsket 5–15 cm).'});
      if(ball){
        const hdI=gaAvg(S,q=>gaHead(S,q).x,ph.P7,1);
        add('headBehind',(ball.x-hdI)*dirTarget*s,{approx:true,explain:'Positivt = hovedet er bag bolden ved impact.'});
      }else na('headBehind','Tryk på bolden for at måle hovedets position ved impact.');
      const tilt=q=>{const a=gaPt(S,GA_IDX['sh'+sd.lead],q),b=gaPt(S,GA_IDX['sh'+sd.trail],q);return gaDeg(Math.atan2(a.y-b.y,Math.abs(a.x-b.x)))};
      add('shoulderTilt',gaAvg(S,tilt,topUsed,1),{approx:true,explain:'Positivt = forreste skulder lavere end bagerste ved top.'});
      const la=q=>gaAngle(gaPt(S,GA_IDX['sh'+sd.lead],q),gaPt(S,GA_IDX['el'+sd.lead],q),gaPt(S,GA_IDX['wr'+sd.lead],q));
      add('leadArm',gaAvg(S,la,topUsed,1),{approx:true,explain:'Albuevinkel på forreste arm ved top (180° = strakt).'});
      const sw=q=>Math.abs(S.X[GA_IDX.shL][q]-S.X[GA_IDX.shR][q]),hw=q=>Math.abs(S.X[GA_IDX.hipL][q]-S.X[GA_IDX.hipR][q]);
      const sw0=gaAvg(S,sw,i1,2),swT=gaAvg(S,sw,topUsed,1),hw0=gaAvg(S,hw,i1,2),hwT=gaAvg(S,hw,topUsed,1);
      const sr=gaDeg(Math.acos(gaClamp(swT/sw0,0,1))),hr=gaDeg(Math.acos(gaClamp(hwT/hw0,0,1)));
      add('shoulderRot',sr,{approx:true,explain:'Skønnet ud fra hvor meget skulderbredden forkortes. Usikkert (±15°).'});
      add('hipRot',hr,{approx:true,explain:'Skønnet ud fra hoftebredden. Usikkert (±15°).'});
      R.xfactor=sr-hr;
      add('xfactor',sr-hr,{approx:true,explain:'X-faktor = skulderdrejning minus hoftedrejning (ca.). Se udviklingen over tid.',label:'X-faktor (ca.)',unit:'°'});
      // boldposition
      const lh=gaPt(S,GA_IDX['heel'+sd.lead],i1),th=gaPt(S,GA_IDX['heel'+sd.trail],i1);
      const leadX=isFinite(lh.x)?lh.x:leadAn.x,trailX=isFinite(th.x)?th.x:trailAn.x;
      const exp=gaExpBall(club);
      if(ball){
        const refX=exp.ref==='hæl'?leadX:(leadX+trailX)/2;
        const posCm=(ball.x-refX)*dirTarget*s;
        R.ballPos={cm:posCm,ref:exp.ref,exp:exp.v,txt:exp.txt};
        const m=add('ballPos',posCm-exp.v,{approx:true,explain:'Bolden ligger ca. '+posCm.toFixed(1)+' cm '+(exp.ref==='hæl'?'fra forreste hæl':'fra midten af stancen')+' (positivt = mod target). Mål for '+club+': '+exp.txt+'.'});
        const lo=Math.min(leadX,trailX)-15/s,hi=Math.max(leadX,trailX)+15/s;
        if(ball.x<lo||ball.x>hi)R.checks.push({level:'warn',text:'Bolden ligger uden for stancen i billedet. Er det den rigtige bold, du har trykket på?'});
      }else na('ballPos','Tryk på bolden for at måle boldpositionen.');
      const stW=Math.abs(leadAn.x-trailAn.x),ratioSt=stW/(shW||1);
      const sr2=gaStanceRange(club);
      const t2=Object.assign({},tol.stance,{min:sr2[0],max:sr2[1]});tol.stance=t2;
      add('stance',ratioSt,{approx:true,explain:'Fodbredde ('+(stW*s).toFixed(0)+' cm) i forhold til skulderbredde ('+(shW*s).toFixed(0)+' cm).'});
      // skafthældning
      if(opt.clubLine&&ball){
        const hx=ph.hx[ph.P7],hy=ph.hy[ph.P7];
        const lean=gaDeg(Math.atan2((hx-ball.x)*dirTarget,Math.max(1,ball.y-hy)));
        const cl=gaClubClass(club);
        const t3=Object.assign({},tol.shaftLean);if(cl==='driver'){t3.min=-5;t3.max=5}else{t3.min=2;t3.max=15}tol.shaftLean=t3;
        add('shaftLean',lean,{approx:true,explain:'Linjen fra bolden til hænderne ved impact (køllehovedet antages ved bolden). Positivt = hænderne foran.'});
      }else na('shaftLean','Kræver, at køllehoved og greb er markeret ved adresse.');
    }
    R.metrics.forEach(m=>{if(!isFinite(m.value)&&!m.explain)m.explain='Kan ikke måles fra denne vinkel.'});
  }else{
    // ---- putt ----
    const bs=T(ph.P1,ph.P4),fw=T(ph.P4,ph.P7);
    add('pTempo',bs/fw,{approx:S.fps<100,explain:'Baglæns '+bs.toFixed(2)+' s, fremad '+fw.toFixed(2)+' s. Mål ca. 2:1.'});
    R.times={backswing:bs,downswing:fw,top:ph.P4};
    const back=ph.d[ph.P4];let through=0;for(let i=ph.P7;i<=ph.P10;i++)through=Math.max(through,ph.d[i]);
    if(back>0)add('pLen',through/back,{approx:true,explain:'Slaglængde baglæns '+(back*s).toFixed(1)+' cm, gennemslag '+(through*s).toFixed(1)+' cm (2D-projektion).'});
    const rng=(fn)=>{let mn=Infinity,mx=-Infinity;for(let i=ph.P1;i<=ph.P10;i++){const v=fn(i);if(isFinite(v)){mn=Math.min(mn,v);mx=Math.max(mx,v)}}return mx-mn};
    const mmMove=fn=>{const a=gaAvg(S,q=>fn(q).x,i1,2),b=gaAvg(S,q=>fn(q).y,i1,2);let m=0;for(let i=ph.P1;i<=ph.P10;i++){const p=fn(i);if(isFinite(p.x))m=Math.max(m,Math.hypot(p.x-a,p.y-b))}return m*s*10};
    add('pHead',mmMove(q=>gaHead(S,q)),{approx:true,explain:'Største bevægelse af hovedet fra adresse til slut på gennemslag. Målestøj er ca. 3–5 mm.'});
    add('pHip',mmMove(q=>hp(q)),{approx:true,explain:'Største bevægelse af hofterne.'});
    add('pKnee',mmMove(q=>gaMid(S,GA_IDX.knL,GA_IDX.knR,q)),{approx:true,explain:'Største bevægelse af knæene.'});
    if(view==='dtl'){
      const eye=q=>gaMid(S,GA_IDX.eyeL,GA_IDX.eyeR,q).x;
      if(ball){const ex=gaAvg(S,q=>{const e=eye(q);return isFinite(e)?e:gaHead(S,q).x},i1,2);add('pEyes',(ex-ball.x)*dirBall*s,{approx:true,explain:'Negativt = øjnene inden for bolden (golferens side), positivt = uden for linjen.'})}
      else na('pEyes','Tryk på bolden for at måle øjnenes position.');
      const rock=q=>{const a=gaPt(S,GA_IDX['sh'+sd.lead],q),b=gaPt(S,GA_IDX['sh'+sd.trail],q);return gaDeg(Math.atan2(a.y-b.y,Math.abs(a.x-b.x)||1))};
      const r0=gaAvg(S,rock,i1,2);let mx=0;for(let i=ph.P1;i<=ph.P10;i++){const r=rock(i);if(isFinite(r))mx=Math.max(mx,Math.abs(r-r0))}
      add('pRock',mx,{approx:true,explain:'Største ændring af skuldrenes hældning under slaget.'});
      if(opt.roll&&typeof opt.roll.dev==='number'&&isFinite(opt.roll.dev))add('pStart',opt.roll.dev,{approx:true,explain:'Boldens retning de første ca. 50 cm i forhold til linjen til hullet. Mulig fejlmargin ca. ±1–2° ved god opsætning, større hvis kameraet ikke står på linjen mellem bold og hul.'});
      else na('pStart',opt.rollNote||'Tryk på hullet før analysen for at måle boldens startlinje.');
      na('pPath','Putterbanen følges ikke i denne version. Brug en gate-øvelse til at se banen.','Putterbane');
    }else{
      const wr=q=>gaAngle(gaPt(S,GA_IDX['el'+sd.lead],q),gaPt(S,GA_IDX['wr'+sd.lead],q),gaPt(S,GA_IDX['idx'+sd.lead],q));
      const w0=gaAvg(S,wr,i1,2),w1=gaAvg(S,wr,ph.P7,1);
      if(isFinite(w0)&&isFinite(w1))add('pWrist',Math.abs(w1-w0),{approx:true,explain:'Ændring af forreste håndleds vinkel fra adresse til impact.'});
      else na('pWrist','Forreste håndled er ikke tydeligt synligt.');
      const lh=gaPt(S,GA_IDX['heel'+sd.lead],i1),th=gaPt(S,GA_IDX['heel'+sd.trail],i1);
      const exp=gaExpBall('Putter'),leadX=isFinite(lh.x)?lh.x:leadAn.x,trailX=isFinite(th.x)?th.x:trailAn.x;
      if(ball){const pc=(ball.x-(leadX+trailX)/2)*dirTarget*s;add('ballPos',pc-exp.v,{approx:true,explain:'Bolden ligger ca. '+pc.toFixed(1)+' cm fra midten af stancen (positivt = mod target). Mål: '+exp.txt+'.'})}
      else na('ballPos','Tryk på bolden for at måle boldpositionen.');
      if(opt.clubLine&&ball){const lean=gaDeg(Math.atan2((ph.hx[ph.P7]-ball.x)*dirTarget,Math.max(1,ball.y-ph.hy[ph.P7])));const t3=Object.assign({},tol.shaftLean,{min:0,max:10});tol.shaftLean=t3;add('shaftLean',lean,{approx:true,explain:'Linjen fra bolden til hænderne ved impact (putterhovedet antages ved bolden).'})}
      else na('shaftLean','Kræver, at putterhoved og greb er markeret ved adresse.');
    }
    R.notes.push('Putterbladets vinkel ved impact afgør langt det meste af startretningen, og den kan videoen ikke måle. Brug en gate- eller spejløvelse til den.');
  }
  // plausibilitet af sidste skridt: bold-skala mod højde-skala
  if(sc.methods.ball&&sc.methods.height){
    const r=sc.methods.ball/sc.methods.height;
    if(r<0.8||r>1.25)R.checks.push({level:'warn',text:'Boldens størrelse og din højde giver forskellig skala ('+(r>1?'+':'')+Math.round((r-1)*100)+' %). Tjek, at du trykkede på bolden, og at hele kroppen er i billedet.'});
  }
  R.score=gaScore(R,tol,view,putt);
  R.advice=gaAdvice(R,tol,putt,R.score);
  return R;
}
/* ---------- score og råd ---------- */
function gaFrac(m,tol){
  if(m.status==='ok')return 1;if(m.status!=='warn')return null;
  const t=tol[m.id];const rng=Math.max(1e-6,(t.max-t.min)/2||1);
  const ex=m.value<t.min?t.min-m.value:m.value-t.max;
  return Math.max(0,1-ex/(rng*1.5+Math.abs(t.max-t.min)*0.5));
}
function gaScore(R,tol,view,putt){
  const key=putt?(view==='dtl'?'pdtl':'pfo'):view,W=GA_WEIGHTS[key];
  const rub=[];let wsum=0,psum=0;
  R.metrics.forEach(m=>{
    const w=W[m.id];if(!w)return;
    const f=gaFrac(m,tol);if(f==null){rub.push({id:m.id,label:m.label,weight:w,points:null});return}
    rub.push({id:m.id,label:m.label,weight:w,points:Math.round(w*f*10)/10,frac:f});wsum+=w;psum+=w*f;
  });
  const tot=Object.keys(W).reduce((t,k)=>t+W[k],0),cov=tot?wsum/tot:0;
  /* Metode v2: score vises kun, når mindst 40 % af vægten kunne måles. Under 70 % er den foreløbig. */
  return{value:(wsum&&cov>=0.4)?Math.round(100*psum/wsum):null,rubric:rub,covered:wsum,total:tot,coverage:Math.round(cov*100)/100,limited:cov<0.4,prelim:cov>=0.4&&cov<0.7,method:2};
}
const GA_ADV={
 tempo:m=>m.value>3.6?'Nedsvinget er kort i forhold til baglæns ('+m.value.toFixed(1)+':1). Prøv at starte nedsvinget lidt roligere, og lad baglæns slaget være lidt hurtigere.':'Baglæns slaget er kort i forhold til nedsvinget ('+m.value.toFixed(1)+':1). Brug lidt længere tid på baglæns slag, og lad nedsvinget følge med.',
 earlyExt:m=>'Prøv at holde bagdelen på linjen: hoften går ca. '+Math.abs(m.value).toFixed(0)+' cm '+(m.value>0?'mod bolden':'væk fra bolden')+' i nedsvinget.',
 backDelta:m=>'Prøv at bevare rygvinklen: den ændrer sig ca. '+Math.abs(m.value).toFixed(0)+'° fra adresse til top/impact. Hold overkroppen ned over bolden længere.',
 headHeight:m=>'Hovedet '+(m.value>0?'rejser sig':'dykker')+' ca. '+Math.abs(m.value).toFixed(0)+' cm fra adresse til impact. Hold afstanden til bolden.',
 headSide:m=>'Hovedet flytter sig ca. '+Math.abs(m.value).toFixed(0)+' cm sideværts. Hold hovedet roligere gennem svinget.',
 planeP6:m=>'Hænderne er ca. '+m.value.toFixed(0)+' cm over svingplanet i P6. Du kan prøve at lade armene falde mere ned i starten af nedsvinget.',
 planeTop:m=>'Hænderne er ca. '+m.value.toFixed(0)+' cm over planet ved top.',
 shoulderPlane:m=>'Skulderdrejningen er ca. '+Math.abs(m.value).toFixed(0)+'° fladere end rygvinklen. Drej skuldrene mere i et plan vinkelret på ryggen.',
 rearElbow:m=>'Bagerste albue løfter sig ca. '+m.value.toFixed(0)+' cm over skulderen ved top. Lad den pege mere nedad.',
 rearKnee:m=>'Bagerste knæ rettes ca. '+m.value.toFixed(0)+'° ud i baglæns slaget. Bevar bøjningen.',
 ballPos:m=>'Bolden ligger ca. '+Math.abs(m.value).toFixed(0)+' cm '+(m.value>0?'for langt frem':'for langt tilbage')+' i forhold til målet for kølle.',
 stance:m=>'Stancen er '+(m.value>1?'bred':'smal')+' i forhold til skuldrene ('+m.value.toFixed(1)+'×). Justér til kølletypen.',
 sway:m=>'Hoften flytter sig ca. '+Math.abs(m.value).toFixed(0)+' cm væk fra target ved top. Drej mere end du skubber.',
 slide:m=>m.value<5?'Hoften går kun ca. '+m.value.toFixed(0)+' cm mod target ved impact. Start nedsvinget med en lille flytning mod target.':'Hoften går ca. '+m.value.toFixed(0)+' cm mod target ved impact, mere end nødvendigt.',
 headBehind:m=>'Hovedet er ikke bag bolden ved impact. Hold brystet og hovedet bag bolden gennem slaget.',
 shoulderTilt:m=>'Skulderhældningen ved top er ca. '+m.value.toFixed(0)+'°. Et typisk udgangspunkt er 30–40° med forreste skulder ned, men dit eget udslag kan afvige.',
 leadArm:m=>'Forreste arm er bøjet til ca. '+m.value.toFixed(0)+'° ved top. Hold den mere strakt.',
 shaftLean:m=>'Skafthældningen ved impact er ca. '+m.value.toFixed(0)+'°. Hænderne bør være lidt foran bolden med jern.',
 pTempo:m=>'Puttetempoet er ca. '+m.value.toFixed(1)+':1. Mål er ca. 2:1: baglæns slag dobbelt så langt tid som fremad.',
 pLen:m=>'Gennemslaget er kortere end baglæns slaget ('+m.value.toFixed(1)+'×). Lad gennemslaget være mindst lige så langt.',
 pHead:m=>'Hovedet flytter sig ca. '+m.value.toFixed(0)+' mm under slaget. Hold det stille indtil bolden er væk.',
 pHip:m=>'Hofterne flytter sig ca. '+m.value.toFixed(0)+' mm. Hold dem stille.',
 pKnee:m=>'Knæene flytter sig ca. '+m.value.toFixed(0)+' mm. Hold dem stille.',
 pEyes:m=>'Øjnene er ca. '+Math.abs(m.value).toFixed(0)+' cm '+(m.value>0?'uden for':'inden for')+' bolden. Få dem lodret over bolden.',
 pRock:m=>'Skuldrene vipper ca. '+m.value.toFixed(0)+'°. Rock skuldrene mere ens frem og tilbage.',
 pStart:m=>'Bolden startede ca. '+Math.abs(m.value).toFixed(1)+'° til '+(m.value>0?'højre':'venstre')+' for hullet. Tjek sigtet, og hvor bladet peger ved impact.',
 pWrist:m=>'Forreste håndled bryder ca. '+m.value.toFixed(0)+'°. Hold håndleddet stabilt gennem slaget.'
};
const GA_DRILL={
 tempo:'Øvelse: 10 rolige sving ved 50–60 % fart, hvor du tæller "et-to-tre" op og "et" ned.',
 earlyExt:'Øvelse: 10 sving med bagdelen let mod en væg eller stol, så du mærker, at den bliver bag linjen.',
 backDelta:'Øvelse: 10 langsomme sving, hvor du fokuserer på at hælde fra hoften og holde ryggens vinkel.',
 headHeight:'Øvelse: 10 sving med blikket på et fast punkt på bolden, og lad hovedet følge kroppen roligt.',
 headSide:'Øvelse: 10 sving ved en væg eller dørkarm i afstand, hvor hovedet kun lige undgår at røre den.',
 planeP6:'Øvelse: 10 halve sving, hvor du lader armene falde roligt ned i starten af nedsvinget.',
 planeTop:'Øvelse: 10 halve sving med fokus på en rolig top.',
 shoulderPlane:'Øvelse: 10 sving med en køllen over skuldrene, hvor du drejer brystet vinkelret på ryggen.',
 rearElbow:'Øvelse: 10 sving med en håndklæde under bagerste overarm.',
 rearKnee:'Øvelse: 10 sving med fokus på et let bøjet bagerste knæ.',
 ballPos:'Øvelse: læg en kølle ned som reference for boldposition, og slå 10 bolde.',
 stance:'Øvelse: markér bredden med to køller, og slå 10 bolde.',
 sway:'Øvelse: 10 sving med en stol eller bag mod hoften, så du drejer frem for at skubbe væk.',
 slide:'Øvelse: 10 sving, hvor du starter nedsvinget med en lille flytning mod target.',
 headBehind:'Øvelse: 10 sving, hvor brystet bliver bag bolden til træf.',
 shoulderTilt:'Øvelse: 10 sving med fokus på forreste skulder ned i baglæns.',
 leadArm:'Øvelse: 10 halve sving med let strakt forreste arm.',
 shaftLean:'Øvelse: 10 korte slag, hvor hænderne er lidt foran bolden ved træf.',
 pTempo:'Øvelse: putt med et metronomtempo (fx 2:1 baglæns mod fremad).',
 pLen:'Øvelse: 10 putts, hvor gennemslaget er mindst lige så langt som baglæns.',
 pHead:'Øvelse: 10 putts, hvor du holder blikket på boldpunktet, efter bolden er væk (Quiet Eye).',
 pHip:'Øvelse: 10 putts med en stol eller væg bag hoften.',pKnee:'Øvelse: 10 putts med et roligt underkrop.',
 pEyes:'Øvelse: 10 putts, hvor du lader en bold falde fra øjnene og tjekker, hvor den lander.',
 pRock:'Øvelse: 10 putts med fokus på et lige tempo og en jævn skulderbevægelse.',
 pStart:'Øvelse: gate-øvelse med to tees lidt bredere end bolden, og kontrollér sigtet.',
 pWrist:'Øvelse: 10 putts med et let, stabilt greb og stille håndled.'
};
function gaAdvice(R,tol,putt,sc){
  try{if(sc&&sc.coverage<0.4)return{main:'For få målinger lykkedes i denne optagelse til et pålideligt råd. Optag igen med hele kroppen i billedet, godt lys og telefonen i ro.',more:[],withheld:true,coverage:sc.coverage}}catch(e){}
  const W=GA_WEIGHTS[putt?(R.view==='dtl'?'pdtl':'pfo'):R.view];
  const bad=R.metrics.filter(m=>m.status==='warn'&&W[m.id]).map(m=>({m,sev:W[m.id]*(1-(gaFrac(m,tol)||0))})).sort((a,b)=>b.sev-a.sev);
  if(!bad.length)return{main:'Solidt sving i det, appen kan måle. Hold tempoet og fortsæt med at optage med samme vinkel, så du kan følge udviklingen.',more:[]};
  return{main:GA_ADV[bad[0].m.id](bad[0].m),mainId:bad[0].m.id,drill:GA_DRILL[bad[0].m.id]||'',why:'Det er den afvigelse fra dine egne tolerancer, der vejer tungest i scoren. Det er et forslag til ét fokus, ikke en facitliste.',more:bad.slice(1,3).map(x=>GA_ADV[x.m.id](x.m))};
}

/* ---------- opdel af et langt klip i enkeltsving ---------- */
/* frames: grov scanning af hele klippet (ca. 10 billeder/s) med t i videotid. Returnerer tidsrum for hvert sving. */
function gaSegment(frames,o){
  o=o||{};const K=Math.max(1,(o.K|0)||1),slow=o.slowmo>1?o.slowmo:1;
  const S=gaPrepare(frames,{H:o.H,W:o.W,slowmo:1}),N=S.N;
  if(N<8)return{ok:false,reason:'Klippet er for kort.'};
  const sd=gaSide(o.handed||'R'),Lt=gaTorsoLen(S),hs=gaHandSeries(S,sd),vs=gaSpeed(S,hs.hx,hs.hy,Lt);
  const v=vs.slice();for(let i=1;i<N-1;i++)v[i]=(vs[i-1]+vs[i]+vs[i+1])/3;
  const dt=(S.t[N-1]-S.t[0])/(N-1)||0.1,dur=o.dur||(S.t[N-1]+dt/2);
  const minSep=Math.max(2,Math.ceil(2.0*slow/dt));
  const cand=[];for(let i=1;i<N-1;i++)if(v[i]>0&&v[i]>=v[i-1]&&v[i]>=v[i+1])cand.push(i);
  cand.sort((a,b)=>v[b]-v[a]);
  const P=[];let vref=0;
  for(const i of cand){
    if(P.length>=K)break;
    if(v[i]<1.0)break;
    if(P.length&&v[i]<0.35*vref)break;
    if(P.some(j=>Math.abs(j-i)<minSep))continue;
    if(!P.length)vref=v[i];P.push(i);
  }
  if(!P.length)return{ok:false,reason:'Jeg kunne ikke finde nogen sving i klippet (ingen tydelig bevægelse).'};
  P.sort((a,b)=>a-b);
  const T=i=>S.t[i],tail=2.5*slow;
  // start: inde i den rolige adresse-periode lige før svinget, så grundniveauet i analysen bliver rigtigt
  const segs=P.map((p,k)=>{
    const qthr=Math.max(0.25,0.06*v[p]),floor=k?P[k-1]+Math.ceil(1.0*slow/dt):0;
    let j=p-1;while(j>floor+1&&!(v[j]<qthr&&v[j-1]<qthr))j--;
    let r=j;while(r>floor&&v[r-1]<qthr)r--;
    const si=Math.max(floor,r,j-Math.ceil(0.8*slow/dt));
    return{tp:T(p),t0:T(si),t1:Math.min(dur,T(p)+tail)};
  });
  return{ok:true,segs,found:P.length,wanted:K,peaks:P.map(p=>({t:T(p),v:v[p]}))};
}
/* ---------- samlet statistik for et sæt sving ---------- */
function gaSetStats(items){
  const nf=x=>typeof x==='number'&&isFinite(x);
  const ok=(items||[]).filter(x=>x&&x.R&&!x.R.error&&Array.isArray(x.R.metrics));
  const scores=ok.map(x=>x.R.score&&nf(x.R.score.value)?x.R.score.value:null);
  const sv=scores.filter(nf);
  const mean=a=>a.reduce((p,q)=>p+q,0)/a.length;
  const sdev=a=>a.length>1?Math.sqrt(a.reduce((p,q)=>p+(q-mean(a))*(q-mean(a)),0)/(a.length-1)):null;
  const ids=[];ok.forEach(x=>x.R.metrics.forEach(m=>{if(ids.indexOf(m.id)<0)ids.push(m.id)}));
  const rows=ids.map(id=>{
    const ms=ok.map(x=>x.R.metrics.find(q=>q.id===id)),first=ms.find(Boolean);
    const vals=ms.map(m=>m&&nf(m.value)?m.value:null),v=vals.filter(nf);
    const tol=first.tol&&nf(first.tol.min)&&nf(first.tol.max)?{min:first.tol.min,max:first.tol.max}:null;
    const mn=v.length?mean(v):null,sd=sdev(v);
    const status=mn==null?'na':(tol?(mn>=tol.min&&mn<=tol.max?'ok':'warn'):'info');
    return{id,label:first.label,unit:first.unit,vals,n:v.length,mean:mn,sd,tol,status,
      inTol:tol?v.filter(a=>a>=tol.min&&a<=tol.max).length:null,
      rel:sd!=null&&tol&&tol.max>tol.min?sd/(tol.max-tol.min):null};
  });
  const view=ok.length?ok[0].view:'dtl';
  const Ravg={view,putt:false,metrics:rows.filter(r=>r.mean!=null).map(r=>({id:r.id,label:r.label,unit:r.unit,value:r.mean,status:r.status,tol:r.tol,approx:false,explain:''}))};
  const tolm={};rows.forEach(r=>{if(r.tol)tolm[r.id]=r.tol});
  let advice=null,score=null;
  if(Ravg.metrics.length&&GA_WEIGHTS[view]){try{const sc0=gaScore(Ravg,tolm,view,false);score=sc0.value;advice=gaAdvice(Ravg,tolm,false,sc0)}catch(e){}}
  const ranked=rows.filter(r=>r.rel!=null&&r.n>=3&&GA_WEIGHTS[view]&&GA_WEIGHTS[view][r.id]).sort((a,b)=>b.rel-a.rel);
  let bi=-1,wi=-1;scores.forEach((s,i)=>{if(s==null)return;if(bi<0||s>scores[bi])bi=i;if(wi<0||s<scores[wi])wi=i});
  return{used:ok,n:ok.length,scores,avgScore:sv.length?mean(sv):null,sdScore:sdev(sv),best:bi,worst:wi,rows,advice,scoreOfAvg:score,
    unstable:ranked.slice(0,2),stable:ranked.length>2?ranked.slice(-1):[]};
}
if(typeof module!=='undefined'&&module.exports&&0)module.exports={gaSegment,gaSetStats,GA_IDX,GA_TOL_DEFAULT,GA_WEIGHTS,GA_CLUBS,GA_CLUBLEN,gaAnalyse,gaRemeasure,gaPrepare,gaSwingPhases,gaPuttPhases,gaClubClass,gaScale,gaOneEuro,gaSide,gaScore,gaAdvice};

/* ===== Svinganalyse: app-lag (video, MediaPipe, UI, lager) ===== */
const MP_VER='1.3.0';
const MP_BASE='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@'+MP_VER+'/';
const MODEL_URL=m=>'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_'+(m==='heavy'?'heavy':'full')+'/float16/1/pose_landmarker_'+(m==='heavy'?'heavy':'full')+'.task';
const GA_DEF={handed:'R',model:'full',height:178,keepVideo:false,slowmo:1,club:'7i',view:'dtl',tol:{},clubLen:{},debug:false,guideSeen:false,markClub:false,camElev:18,setN:1};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fin=v=>typeof v==='number'&&isFinite(v);
const VN=v=>v==='dtl'?'Down the line':'Face on';
const setN=()=>{const n=cfg().setN;return [1,3,5,10].includes(n)?n:1};
const setMode=()=>!!cur&&cur.club!=='Putter'&&setN()>1;
const PH_NAMES={P1:'P1 adresse',P2:'P2',P4:'P4 top',P6:'P6',P7:'P7 impact',P10:'P10 finish'};
const PUTT_PH=['P1','P4','P7','P10'],SWING_PH=['P1','P2','P4','P6','P7','P10'];
let host=null,rootEl=null,st={screen:'home'},cur=null,listCache=null,playTimer=0;
const cfg=()=>{const c=host.cfg();for(const k in GA_DEF)if(c[k]===undefined)c[k]=JSON.parse(JSON.stringify(GA_DEF[k]));return c};
/* ---------- IndexedDB ---------- */
let _db=null;
function idb(){
  if(_db)return _db;
  _db=new Promise((res,rej)=>{
    if(!window.indexedDB){rej(new Error('IndexedDB mangler'));return}
    const r=indexedDB.open('golf-analyse',1);
    r.onupgradeneeded=()=>{r.result.createObjectStore('sessions',{keyPath:'id'})};
    r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);
  });
  return _db;
}
function tx(mode,fn){return idb().then(d=>new Promise((res,rej)=>{const t=d.transaction('sessions',mode),s=t.objectStore('sessions');const rq=fn(s);t.oncomplete=()=>res(rq&&rq.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)}))}
const dbAll=()=>tx('readonly',s=>s.getAll()).then(a=>(a||[]).sort((x,y)=>x.ts-y.ts));
const dbPut=it=>tx('readwrite',s=>s.put(it));
const dbDel=id=>tx('readwrite',s=>s.delete(id));
/* ---------- hjælpere ---------- */
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const f1=(v,d)=>fin(v)?v.toFixed(d==null?1:d):'–';
const dstr=ts=>{const d=new Date(ts);return d.toLocaleDateString('da-DK',{day:'numeric',month:'short'})+' '+d.toLocaleTimeString('da-DK',{hour:'2-digit',minute:'2-digit'})};
function seek(v,t){return new Promise(res=>{let done=false;const f=()=>{if(done)return;done=true;v.removeEventListener('seeked',f);clearTimeout(to);res()};const to=setTimeout(f,2500);v.addEventListener('seeked',f);v.currentTime=Math.max(0,Math.min(t,(v.duration||t)-0.001))})}
function loadVideo(file){
  return new Promise((res,rej)=>{
    const v=document.createElement('video');v.muted=true;v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';
    const url=URL.createObjectURL(file);v.src=url;
    v.onloadedmetadata=()=>{if(!v.videoWidth||!v.duration||!isFinite(v.duration)){rej(new Error('Videoen kunne ikke læses.'));return}res({v,url})};
    v.onerror=()=>rej(new Error('Browseren kan ikke afspille den video. Prøv at optage med kameraappen.'));
  });
}
const FPS_SNAP=[24,25,30,48,50,60,90,100,120,240,480];
function detectFps(v){
  return new Promise(res=>{
    if(!v.requestVideoFrameCallback){res({fps:30,guess:true});return}
    const ts=[];let done=false;
    const finish=()=>{
      if(done)return;done=true;try{v.pause()}catch(e){}
      const d=[];for(let i=1;i<ts.length;i++){const x=ts[i]-ts[i-1];if(x>0.0008)d.push(x)}
      if(d.length<3){res({fps:30,guess:true});return}
      d.sort((a,b)=>a-b);const low=d.slice(0,Math.max(2,Math.ceil(d.length/2)));
      let fps=1/gaMed(low);
      for(const s of FPS_SNAP)if(Math.abs(fps-s)/s<0.04){fps=s;break}
      res({fps,guess:false});
    };
    const cb=(now,md)=>{ts.push(md.mediaTime);if(ts.length<14&&!done)v.requestVideoFrameCallback(cb);else finish()};
    v.currentTime=0;v.playbackRate=0.1;
    v.play().then(()=>{v.requestVideoFrameCallback(cb);setTimeout(finish,1800)}).catch(()=>{done=true;res({fps:30,guess:true})});
  });
}
function detectBall(canvas,x,y){
  try{
    const W=canvas.width,H=canvas.height,R=Math.round(Math.min(W,H)*0.07);
    const x0=Math.max(0,Math.round(x)-R),y0=Math.max(0,Math.round(y)-R),w=Math.min(W,Math.round(x)+R)-x0,h=Math.min(H,Math.round(y)+R)-y0;
    if(w<10||h<10)return 0;
    const d=canvas.getContext('2d').getImageData(x0,y0,w,h).data,L=new Float32Array(w*h);
    for(let i=0;i<w*h;i++)L[i]=0.299*d[i*4]+0.587*d[i*4+1]+0.114*d[i*4+2];
    const cx=Math.round(x)-x0,cy=Math.round(y)-y0;let c=0,n=0;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const xx=cx+i,yy=cy+j;if(xx>=0&&yy>=0&&xx<w&&yy<h){c+=L[yy*w+xx];n++}}
    c/=n;if(c<110)return 0; // bolden skal være lys
    const thr=c-40,seen=new Uint8Array(w*h),q=[cy*w+cx];seen[cy*w+cx]=1;let area=0,mnx=w,mxx=0,mny=h,mxy=0,edge=false;
    while(q.length){
      const p=q.pop(),px=p%w,py=(p/w)|0;area++;
      if(px<mnx)mnx=px;if(px>mxx)mxx=px;if(py<mny)mny=py;if(py>mxy)mxy=py;
      if(px===0||py===0||px===w-1||py===h-1)edge=true;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=px+dx,yy=py+dy;if(xx<0||yy<0||xx>=w||yy>=h)continue;const k=yy*w+xx;if(!seen[k]&&L[k]>=thr){seen[k]=1;q.push(k)}}
    }
    const bw=mxx-mnx+1,bh=mxy-mny+1,asp=bw/bh;
    if(edge||asp<0.7||asp>1.45||area<20)return 0;
    const dia=2*Math.sqrt(area/Math.PI);
    return dia>=4?dia:0;
  }catch(e){return 0}
}
/* ---------- MediaPipe ---------- */
let LM=null,LMkey='';
async function getLandmarker(model,onStatus){
  if(LM&&LMkey===model+'|'+(LM._gaDelegate||''))return LM;
  onStatus&&onStatus('Henter analysemotoren (kun første gang, ca. 20 MB)…');
  const mod=await import(MP_BASE+'vision_bundle.mjs');
  const fs=await mod.FilesetResolver.forVisionTasks(MP_BASE+'wasm');
  let lm,del='GPU';
  const mk=d=>mod.PoseLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:MODEL_URL(model),delegate:d},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:0.5,minPosePresenceConfidence:0.5,minTrackingConfidence:0.5});
  try{lm=await mk('GPU')}catch(e){del='CPU';lm=await mk('CPU')}
  lm._gaDelegate=del;lm._gaMod=mod;lm._gaFs=fs;lm._gaModel=model;LM=lm;LMkey=model+'|'+del;return lm;
}
async function poseProvider(v,model,onStatus){
  if(typeof window.__GA_POSE==='function')return{detect:(t,W,H)=>window.__GA_POSE(t,W,H),label:'test'};
  let lm=await getLandmarker(model,onStatus),ts=0,cpuTried=lm._gaDelegate==='CPU';
  const run=()=>{ts+=40;return lm.detectForVideo(v,ts)};
  return{label:lm._gaDelegate,detect:async(t,W,H)=>{
    let r;
    try{r=run()}catch(e){
      if(cpuTried)throw e;
      cpuTried=true;try{lm.close&&lm.close()}catch(_){}
      const mod=lm._gaMod,fs=lm._gaFs;
      lm=await mod.PoseLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:MODEL_URL(model),delegate:'CPU'},runningMode:'VIDEO',numPoses:1});lm._gaDelegate='CPU';lm._gaMod=mod;lm._gaFs=fs;LM=lm;ts=0;r=run();
    }
    const l=r&&r.landmarks&&r.landmarks[0];if(!l)return null;
    return l.map(p=>({x:p.x*W,y:p.y*H,v:p.visibility==null?1:p.visibility}));
  }};
}
/* ---------- selve analysen ---------- */
async function analyseVideo(c,onProg){
  const v=c.v,W=v.videoWidth,H=v.videoHeight,fps=c.fps,dur=v.duration;
  let step=fps>=200?2:1;const total=Math.floor(dur*fps);
  while(total/step>700)step++;
  const prov=await poseProvider(v,cfg().model,m=>onProg(0,m));
  const frames=[],n=Math.floor(total/step);
  const t0=Date.now();
  for(let k=0;k<n;k++){
    if(c.cancel)throw new Error('Afbrudt');
    const t=(k*step+0.5)/fps;
    await seek(v,t);
    let lm=null;
    try{lm=await prov.detect(t,W,H)}catch(e){throw new Error('Analysemotoren fejlede: '+(e.message||e))}
    frames.push({t,lm});
    if(k%4===0){const el=(Date.now()-t0)/1000;onProg((k+1)/n,'Analyserer billede '+(k+1)+' af '+n+' · '+Math.round(el)+' s');await new Promise(r=>setTimeout(r,0))}
  }
  return{frames,step,W,H,delegate:prov.label,secs:(Date.now()-t0)/1000};
}
function optsFor(c){
  const cf=cfg(),club=c.club;
  const tol={};for(const k in cf.tol){const t=cf.tol[k];if(t&&fin(t.min)&&fin(t.max))tol[k]={min:t.min,max:t.max}}
  const o={handed:cf.handed,view:c.view,club,club_:club,heightCm:cf.height,slowmo:c.slowmo||1,H:c.H,W:c.W,ball:c.ball&&{x:c.ball.x,y:c.ball.y,dPx:c.ball.dPx},tol,clubLenCm:cf.clubLen[club]||GA_CLUBLEN[club]};
  if(c.clubLine){o.clubLine=true;o.clubPts=c.clubLine}
  if(c.optRoll)o.roll=c.optRoll;if(c.rollNote)o.rollNote=c.rollNote;
  return o;
}
function runCore(c){
  const o=optsFor(c);
  if(c.clubLine){o.clubLine=true}
  const r=gaAnalyse(c.frames,o);
  return r;
}
async function keyframes(c){
  const ph=c.ana.R.phases,names=PUTT_PH,out=[];
  const cv=document.createElement('canvas'),w=270,h=Math.round(270*c.H/c.W);cv.width=w;cv.height=h;const x=cv.getContext('2d');
  for(const k of names){
    const i=ph[k];if(i==null||!c.frames[i])continue;
    await seek(c.v,c.frames[i].t);x.drawImage(c.v,0,0,w,h);
    out.push({k,t:c.frames[i].t,img:cv.toDataURL('image/jpeg',0.6)});
  }
  return out;
}
/* ---------- puttelinje: følg bolden efter impact ---------- */
function lumaAt(d,w,x,y){const i=(y*w+x)*4;return 0.299*d[i]+0.587*d[i+1]+0.114*d[i+2]}
function findBlob(img,w,h,cx,cy,rad,thr,A0,px,py){
  const x0=Math.max(0,Math.round(cx-rad)),y0=Math.max(0,Math.round(cy-rad)),x1=Math.min(w-1,Math.round(cx+rad)),y1=Math.min(h-1,Math.round(cy+rad));
  const ww=x1-x0+1,hh=y1-y0+1;if(ww<3||hh<3)return null;
  const seen=new Uint8Array(ww*hh);let best=null;
  for(let yy=0;yy<hh;yy++)for(let xx=0;xx<ww;xx++){
    const k=yy*ww+xx;if(seen[k]||lumaAt(img,w,x0+xx,y0+yy)<thr)continue;
    const q=[k];seen[k]=1;let a=0,sx=0,sy=0,mnx=ww,mxx=0,mny=hh,mxy=0;
    while(q.length){const p=q.pop(),qx=p%ww,qy=(p/ww)|0;a++;sx+=qx;sy+=qy;if(qx<mnx)mnx=qx;if(qx>mxx)mxx=qx;if(qy<mny)mny=qy;if(qy>mxy)mxy=qy;
      if(a>A0*8)break;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=qx+dx,ny=qy+dy;if(nx<0||ny<0||nx>=ww||ny>=hh)continue;const kk=ny*ww+nx;if(!seen[kk]&&lumaAt(img,w,x0+nx,y0+ny)>=thr){seen[kk]=1;q.push(kk)}}}
    if(a<A0*0.25||a>A0*6)continue;
    const bw=mxx-mnx+1,bh=mxy-mny+1;if(Math.max(bw,bh)/Math.max(1,Math.min(bw,bh))>3.2)continue;
    const mx=x0+sx/a,my=y0+sy/a,dist=Math.hypot(mx-px,my-py);
    if(!best||dist<best.dist)best={x:mx,y:my,dist};
  }
  return best;
}
async function trackRoll(c,onProg){
  const v=c.v,W=c.W,H=c.H,sc=Math.min(1,960/W),cw=Math.round(W*sc),ch=Math.round(H*sc);
  const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;const x=cv.getContext('2d',{willReadFrequently:true});
  const ph=c.ana.R.phases,tImp=c.frames[ph.P7].t,fps=c.fps,slow=c.slowmo||1;
  const d0=(c.ball.dPx||0)*sc;
  if(!(d0>=3))return{err:'Bolden var for lille i billedet til at følge. Kom tættere på, eller zoom ind.'};
  const bx=c.ball.x*sc,by=c.ball.y*sc,tx=c.target.x*sc,ty=c.target.y*sc;
  if(!(ty<by-4))return{err:'Hullet skal ligge længere væk end bolden, højere oppe i billedet. Er kameraet bag bolden?'};
  await seek(v,c.frames[ph.P1].t);x.drawImage(v,0,0,cw,ch);
  const ref=x.getImageData(0,0,cw,ch);
  let c0=0,n=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){c0+=lumaAt(ref.data,cw,Math.round(bx)+i,Math.round(by)+j);n++}c0/=n;
  const ring=[];for(let k=0;k<8;k++){const a=k*Math.PI/4,rx=Math.round(bx+Math.cos(a)*d0*2.2),ry=Math.round(by+Math.sin(a)*d0*2.2);if(rx>=0&&ry>=0&&rx<cw&&ry<ch)ring.push(lumaAt(ref.data,cw,rx,ry))}
  ring.sort((a,b)=>a-b);const b0=ring.length?ring[ring.length>>1]:0;
  if(c0-b0<25)return{err:'Bolden skiller sig ikke nok fra underlaget til at kunne følges. Brug en lys bold og bedre lys.'};
  const thr=(c0+b0)/2,A0=Math.PI*(d0/2)*(d0/2);
  const tStart=Math.max(0,tImp-0.15),tEnd=Math.min(v.duration-0.01,tImp+1.0);
  let stride=1;while((tEnd-tStart)*fps/stride>110)stride++;
  const dt=stride/fps,pts=[];let moving=false,lost=0,px=bx,py=by,vx=0,vy=0;
  for(let t=tStart;t<=tEnd;t+=dt){
    if(c.cancel)throw new Error('Afbrudt');
    await seek(v,t);x.drawImage(v,0,0,cw,ch);
    const img=x.getImageData(0,0,cw,ch).data;
    const rad=moving?Math.max(2.5*d0,Math.hypot(vx,vy)*1.6+1.5*d0):6*d0;
    const b=findBlob(img,cw,ch,px,py,rad,thr,A0,px,py);
    if(!b){if(moving&&++lost>=2)break;continue}
    lost=0;
    if(!moving){if(Math.hypot(b.x-bx,b.y-by)>0.8*d0&&b.y<by){moving=true;pts.push({t,x:bx,y:by});pts.push({t,x:b.x,y:b.y});vx=b.x-bx;vy=b.y-by;px=b.x+vx;py=b.y+vy}else{px=bx;py=by}}
    else{vx=b.x-pts[pts.length-1].x;vy=b.y-pts[pts.length-1].y;pts.push({t,x:b.x,y:b.y});px=b.x+vx;py=b.y+vy;if(Math.hypot(b.x-bx,b.y-by)>30*d0)break}
    onProg&&onProg(0.5,'Følger bolden…');
  }
  if(!moving)return{err:'Jeg kunne ikke se bolden bevæge sig efter slaget. Tjek, at hele første halve meter er i billedet.'};
  const use=pts.filter(p=>Math.hypot(p.x-bx,p.y-by)<=14*d0);
  const fitPts=use.length>=4?use:pts;
  if(fitPts.length<4)return{err:'Jeg fik kun fat i '+fitPts.length+' billeder af bolden. Brug 60 fps eller mere (helst slowmotion).'};
  const mx=fitPts.reduce((s,p)=>s+p.x,0)/fitPts.length,my=fitPts.reduce((s,p)=>s+p.y,0)/fitPts.length;
  let sxx=0,syy=0,sxy=0;fitPts.forEach(p=>{sxx+=(p.x-mx)**2;syy+=(p.y-my)**2;sxy+=(p.x-mx)*(p.y-my)});
  const ang=0.5*Math.atan2(2*sxy,sxx-syy);let dx=Math.cos(ang),dy=Math.sin(ang);if(dy>0){dx=-dx;dy=-dy}
  if(Math.abs(dy)<0.3)return{err:'Bolden bevæger sig mest sidelæns i billedet. Står kameraet bag bolden og hullet?'};
  const sp=Math.sin(Math.max(5,Math.min(60,cfg().camElev||18))*Math.PI/180);
  const corr=a=>Math.atan(Math.tan(a)*sp);
  const ab=Math.atan2(dx,-dy),ah=Math.atan2(tx-bx,-(ty-by));
  const dev=(corr(ab)-corr(ah))*180/Math.PI;
  const first=fitPts[0],last=fitPts[fitPts.length-1],s=4.27/d0;
  const dist=Math.hypot((last.x-first.x)*s,(last.y-first.y)*s/sp)/100,tm=(last.t-first.t)/slow;
  const kmh=tm>0?dist/tm*3.6:null;
  return{dev,side:dev>0?'højre':'venstre',kmh:kmh&&isFinite(kmh)?kmh:null,n:fitPts.length,pts:pts.map(p=>({x:p.x/sc,y:p.y/sc})),target:{x:c.target.x,y:c.target.y}};
}
/* ---------- tracker-data (tilvalg) ---------- */
const TR_SWING=[['carry','Carry','m'],['total','Total','m'],['ballSpeed','Boldfart','km/t'],['clubSpeed','Køllehastighed','km/t'],['attack','Attack angle','°'],['path','Club path','°'],['face','Face angle','°'],['side','Sidelæns afvigelse','m']];
const TR_PUTT=[['startDir','Startretning','°'],['ballSpeed','Boldfart','km/t']];
const TR_KEYS=['carry','total','ballSpeed','clubSpeed','attack','path','face','side','startDir'];
function trackerCard(it){
  if(!host||!host.tracker||!host.tracker())return '';
  const put=it.club==='Putter',F=put?TR_PUTT:TR_SWING,T=it.tracker||{};
  let h='<h2>Trackerdata (valgfrit)</h2><div class="card"><div class="tiny" style="margin-bottom:6px">Skriv tal fra Toptracer eller Trackman for de samme slag. Brug samme fortegn som din tracker. Felter kan stå tomme.</div>';
  F.forEach(f=>{h+='<div class="m" style="align-items:center;padding:4px 2px"><span>'+f[1]+' <span class="tiny">('+f[2]+')</span></span><input class="num" type="text" inputmode="decimal" enterkeyhint="done" data-ga-tr="'+f[0]+'" value="'+(fin(T[f[0]])?T[f[0]]:'')+'" aria-label="'+f[1]+'"></div>'});
  h+='<div class="tiny" id="ga-trd" style="margin-top:6px;min-height:34px">'+trDerived(it)+'</div></div>';
  return h;
}
function trDerived(it){
  const T=it.tracker||{};let s=[];
  if(fin(T.face)&&fin(T.path))s.push('Face-to-path: '+f1(T.face-T.path)+'°');
  if(it.club==='Putter'&&fin(T.startDir)&&it.roll&&fin(it.roll.dev))s.push('Video: '+f1(it.roll.dev)+'° · tracker: '+f1(T.startDir)+'° · forskel '+f1(it.roll.dev-T.startDir)+'°');
  return s.join(' · ');
}
function pearson(a,b){
  const n=a.length;if(n<6)return null;const ma=a.reduce((s,x)=>s+x,0)/n,mb=b.reduce((s,x)=>s+x,0)/n;let sa=0,sb=0,sab=0;
  for(let i=0;i<n;i++){sa+=(a[i]-ma)**2;sb+=(b[i]-mb)**2;sab+=(a[i]-ma)*(b[i]-mb)}
  return sa&&sb?sab/Math.sqrt(sa*sb):null;
}
function corrHTML(items){
  if(!host||!host.tracker||!host.tracker())return '';
  const cf=cfg(),ss=items.filter(x=>x.club===cf.club&&x.tracker&&Object.keys(x.tracker).length);
  if(ss.length<6)return ss.length?'<div class="tiny" style="margin:8px 2px">Trackerdata: '+ss.length+' analyser. Fra 6 kan appen vise, hvad i kroppen der hænger sammen med bolden.</div>':'';
  const Y=[['path','club path'],['attack','attack angle'],['side','sidelæns afvigelse'],['carry','carry'],['f2p','face-to-path']];
  const yv=(x,k)=>k==='f2p'?(fin(x.tracker.face)&&fin(x.tracker.path)?x.tracker.face-x.tracker.path:null):x.tracker[k];
  const ids=[...new Set(ss.flatMap(x=>x.R.metrics.map(m=>m.id)))],out=[];
  ids.forEach(id=>Y.forEach(([k,l])=>{
    const a=[],b=[];let lab='';ss.forEach(x=>{const m=x.R.metrics.find(q=>q.id===id),y=yv(x,k);if(m&&fin(m.value)&&fin(y)){a.push(m.value);b.push(y);lab=m.label}});
    const r=pearson(a,b);if(r!=null&&Math.abs(r)>=0.5)out.push({lab,l,r,n:a.length});
  }));
  out.sort((p,q)=>Math.abs(q.r)-Math.abs(p.r));
  if(!out.length)return '<div class="tiny" style="margin:8px 2px">Ingen tydelig sammenhæng mellem krop og trackertal endnu ('+ss.length+' analyser).</div>';
  return '<h2>Krop og bold hænger sammen</h2><div class="card">'+out.slice(0,3).map(o=>'<div class="m"><span>'+esc(o.lab)+' ↔ '+o.l+'<br><span class="tiny">'+o.n+' analyser</span></span><b>r = '+o.r.toFixed(2).replace('.',',')+'</b></div>').join('')+'<div class="tiny" style="margin-top:6px">Få analyser giver tilfældige udsving, og en sammenhæng er ikke det samme som en årsag.</div></div>';
}
function rollDash(items){
  const cf=cfg();if(cf.club!=='Putter'||cf.view!=='dtl')return '';
  const ss=items.filter(x=>x.club==='Putter'&&x.view==='dtl'&&x.roll&&fin(x.roll.dev)).slice(-20);
  if(!ss.length)return '';
  const d=ss.map(x=>x.roll.dev),m=d.reduce((a,b)=>a+b,0)/d.length,sd=Math.sqrt(d.reduce((a,b)=>a+(b-m)**2,0)/d.length);
  const w=300,hh=50,mx=Math.max(4,...d.map(Math.abs));
  const dots=d.map((v,i)=>'<circle cx="'+(150+v/mx*140).toFixed(1)+'" cy="'+(hh/2+((i%5)-2)*7)+'" r="4" fill="var(--acc)" opacity=".8"/>').join('');
  return '<h2>Startlinje (putts)</h2><div class="card"><div class="tiny" style="color:var(--txt)">Gennemsnit <b>'+(m>0?'+':'')+f1(m)+'°</b> '+(Math.abs(m)<0.3?'(ingen tydelig tendens)':m>0?'(mod højre)':'(mod venstre)')+' · spredning ±'+f1(sd)+'° · '+ss.length+' puts</div><svg viewBox="0 0 '+w+' '+hh+'" style="width:100%;height:50px;margin-top:6px"><line x1="150" y1="0" x2="150" y2="'+hh+'" stroke="var(--line)" stroke-width="2"/>'+dots+'</svg><div class="tiny">Venstre ← hul → højre. Mulig fejlmargin ca. ±1–2°, mere hvis kameraet ikke står på linjen mellem bold og hul.</div></div>';
}
/* ---------- overlay ---------- */
const SKEL=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,29],[29,31],[28,30],[30,32],[0,7],[0,8]];
function drawOverlay(x,sc,c,i,fl){
  const A=c.ana,S=A.S,R=A.R,ph=A.ph;if(!S||i<0||i>=S.N)return;
  const P=k=>{const a=S.X[k][i],b=S.Y[k][i];return fin(a)&&fin(b)?[a*sc,b*sc]:null};
  x.lineCap='round';x.lineJoin='round';
  if(fl.skel){
    x.strokeStyle='rgba(111,214,160,.95)';x.lineWidth=Math.max(2,3*sc/0.5);
    SKEL.forEach(([a,b])=>{const p=P(a),q=P(b);if(!p||!q)return;x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);x.stroke()});
    x.fillStyle='#fff';[0,11,12,13,14,15,16,23,24,25,26,27,28].forEach(k=>{const p=P(k);if(!p)return;x.beginPath();x.arc(p[0],p[1],3.5,0,6.3);x.fill()});
  }
  if(fl.nums){
    x.font='bold 11px system-ui';x.textAlign='left';
    [0,11,12,13,14,15,16,23,24,25,26,27,28].forEach(k=>{const p=P(k);if(!p)return;x.fillStyle='#000';x.fillText(k,p[0]+6,p[1]-5);x.fillStyle='#ffd166';x.fillText(k,p[0]+5,p[1]-6)});
  }
  if(fl.raw&&c.frames[i]&&c.frames[i].lm){x.fillStyle='#4cc9f0';c.frames[i].lm.forEach(p=>{if(p.v>=0.4){x.beginPath();x.arc(p.x*sc,p.y*sc,2.5,0,6.3);x.fill()}})}
  const hd=(k)=>{let sx=0,sy=0,n=0;[0,2,5,7,8].forEach(q=>{const a=S.X[q][k],b=S.Y[q][k];if(fin(a)&&fin(b)){sx+=a;sy+=b;n++}});return n?[sx/n*sc,sy/n*sc]:null};
  const torso=(ph&&ph.Lt||200)*sc;
  if(fl.head){
    const a=hd(R.phases.P1),b=hd(i),r=torso*0.32;
    if(a){x.strokeStyle='#ffd166';x.setLineDash([5,4]);x.lineWidth=2;x.strokeRect(a[0]-r,a[1]-r,2*r,2*r);x.setLineDash([])}
    if(b){x.strokeStyle='#ffd166';x.lineWidth=2.5;x.strokeRect(b[0]-r,b[1]-r,2*r,2*r)}
  }
  const mid=(a,b,k)=>{const p=[S.X[a][k],S.Y[a][k]],q=[S.X[b][k],S.Y[b][k]];return fin(p[0])&&fin(q[0])?[(p[0]+q[0])/2*sc,(p[1]+q[1])/2*sc]:null};
  if(fl.hip){
    const a=mid(23,24,R.phases.P1),b=mid(23,24,i);
    if(a){x.strokeStyle='#f72585';x.setLineDash([6,5]);x.lineWidth=2;x.beginPath();x.moveTo(a[0],a[1]-torso*1.1);x.lineTo(a[0],a[1]+torso*1.8);x.stroke();x.setLineDash([])}
    if(b){x.fillStyle='#f72585';x.beginPath();x.arc(b[0],b[1],5,0,6.3);x.fill()}
  }
  if(fl.back){
    const s=mid(11,12,i),h=mid(23,24,i);
    if(s&&h){x.strokeStyle='#ff9f1c';x.lineWidth=3;x.beginPath();x.moveTo(h[0]+(h[0]-s[0])*0.4,h[1]+(h[1]-s[1])*0.4);x.lineTo(s[0]+(s[0]-h[0])*0.4,s[1]+(s[1]-h[1])*0.4);x.stroke();
      const ang=Math.atan2(Math.abs(s[0]-h[0]),Math.abs(s[1]-h[1]))*180/Math.PI;x.fillStyle='#ff9f1c';x.font='bold 13px system-ui';x.fillText(ang.toFixed(0)+'°',s[0]+8,s[1]-8)}
  }
  if(fl.plane&&R.plane&&!R.putt){
    const bx=R.plane.bx*sc,by=R.plane.by*sc,dx=(R.plane.hx-R.plane.bx)*sc,dy=(R.plane.hy-R.plane.by)*sc;
    x.strokeStyle='#4cc9f0';x.lineWidth=2.5;x.beginPath();x.moveTo(bx-dx*0.3,by-dy*0.3);x.lineTo(bx+dx*3,by+dy*3);x.stroke();
  }
  if(fl.path&&ph&&ph.hx){
    const a=R.phases.P1,b=Math.min(i,R.phases.P10);
    for(let k=a+1;k<=b;k++){const x0=ph.hx[k-1],y0=ph.hy[k-1],x1=ph.hx[k],y1=ph.hy[k];if(!fin(x0+x1+y0+y1))continue;
      const u=Math.min(1,(ph.v[k]||0)/(ph.vmax||1));x.strokeStyle='hsl('+Math.round(220-220*u)+',90%,55%)';x.lineWidth=3.5;x.beginPath();x.moveTo(x0*sc,y0*sc);x.lineTo(x1*sc,y1*sc);x.stroke()}
  }
  if(fl.roll&&c.roll&&c.roll.pts){
    const t=c.roll.target;if(t&&c.ball){x.strokeStyle='#ffd166';x.setLineDash([6,5]);x.lineWidth=2;x.beginPath();x.moveTo(c.ball.x*sc,c.ball.y*sc);x.lineTo(t.x*sc,t.y*sc);x.stroke();x.setLineDash([]);x.fillStyle='#ffd166';x.beginPath();x.arc(t.x*sc,t.y*sc,6,0,6.3);x.fill()}
    x.strokeStyle='#4cc9f0';x.lineWidth=3;x.beginPath();c.roll.pts.forEach((p,k)=>{k?x.lineTo(p.x*sc,p.y*sc):x.moveTo(p.x*sc,p.y*sc)});x.stroke();
    x.fillStyle='#fff';c.roll.pts.forEach(p=>{x.beginPath();x.arc(p.x*sc,p.y*sc,2.5,0,6.3);x.fill()});
  }
  if(c.ball){x.strokeStyle='#fff';x.lineWidth=1.5;x.beginPath();x.arc(c.ball.x*sc,c.ball.y*sc,Math.max(4,(c.ball.dPx||8)*sc/1.5),0,6.3);x.stroke()}
}
/* ---------- UI: styles ---------- */
function css(){
  if(document.getElementById('ga-css'))return;
  const s=document.createElement('style');s.id='ga-css';
  s.textContent=`.ga h1{margin:4px 0 6px}.ga .chips{display:flex;flex-wrap:wrap;gap:6px}.ga .chip{background:var(--card2);border:1px solid var(--line);color:var(--txt);border-radius:99px;padding:9px 13px;font-size:14px;font-weight:600;min-height:40px}.ga .chip.on{background:var(--acc);color:var(--onacc);border-color:var(--acc)}
.ga .grp{font-size:12px;color:var(--mut);margin:10px 2px 4px}.ga .big{display:flex;align-items:center;justify-content:center;gap:8px;min-height:56px;border-radius:14px;font-weight:700;font-size:16px;background:var(--acc);color:var(--onacc);border:0;width:100%;cursor:pointer;text-align:center}.ga .big.sec{background:var(--card2);color:var(--txt);border:1px solid var(--line)}
.ga canvas{width:auto;max-width:100%;max-height:60vh;margin:0 auto;border-radius:12px;background:#000;touch-action:none;display:block}.ga .bar{height:12px;background:var(--card2);border-radius:99px;overflow:hidden}.ga .bar>i{display:block;height:100%;background:var(--acc);width:0}
.ga .tl{position:relative;height:46px;margin:10px 4px 6px;touch-action:none;user-select:none}.ga .tl .rail{position:absolute;left:0;right:0;top:20px;height:6px;background:var(--card2);border-radius:99px}.ga .tl .cur{position:absolute;top:10px;width:3px;height:26px;background:var(--txt);margin-left:-1px;border-radius:2px;pointer-events:none}
.ga .mk{position:absolute;top:0;transform:translateX(-50%);min-width:32px;height:30px;border-radius:8px;border:2px solid var(--acc);background:var(--card);color:var(--txt);font-size:11px;font-weight:700;padding:0 4px;touch-action:none}
.ga .score{font-size:44px;font-weight:800;line-height:1}.ga .m{display:flex;justify-content:space-between;gap:10px;padding:9px 2px;border-top:1px solid var(--line);font-size:14px}.ga .m:first-child{border-top:0}.ga .m b{white-space:nowrap}
.ga .ok{color:#6fd6a0}.ga .warn{color:var(--gold)}.ga .na{color:var(--mut)}.ga .tiny{font-size:12px;color:var(--mut)}.ga .row2{display:flex;gap:8px}.ga .row2>*{flex:1}
.ga .thumbs{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}.ga .thumbs img{width:100%;border-radius:8px;display:block}.ga details summary{cursor:pointer;font-weight:600;padding:8px 0}.ga .err{border-color:var(--red)}
.ga .num{width:80px;display:inline-block;padding:8px}.ga table{width:100%;border-collapse:collapse;font-size:13px}.ga td,.ga th{padding:5px 3px;text-align:left}`;
  document.head.appendChild(s);
}
/* ---------- UI: skærme ---------- */
function allClubs(){return Object.entries(GA_CLUBS)}
function camSketch(){
  return '<svg viewBox="0 0 320 190" style="width:100%;max-width:420px;display:block;margin:6px auto 10px" role="img" aria-label="Kameraopstilling: A bag dig på mållinjen (Down the line), B ud for bolden (Face on)">'+
  '<rect x="40" y="14" width="250" height="124" rx="6" fill="none" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="4 3"/>'+
  '<line x1="62" y1="92" x2="268" y2="92" stroke="var(--acc)" stroke-width="2" stroke-dasharray="5 4"/>'+
  '<polygon points="268,86 280,92 268,98" fill="var(--acc)"/>'+
  '<text x="262" y="112" font-size="11" fill="var(--txt)" text-anchor="end">Target →</text>'+
  '<circle cx="118" cy="92" r="4.5" fill="var(--txt)"/><text x="126" y="108" font-size="10" fill="var(--mut)">bold</text>'+
  '<circle cx="104" cy="52" r="6" fill="var(--acc)"/><circle cx="124" cy="52" r="6" fill="var(--acc)"/><text x="136" y="48" font-size="11" fill="var(--txt)">dig</text>'+
  '<rect x="14" y="82" width="22" height="20" rx="4" fill="var(--card2)" stroke="var(--txt)" stroke-width="1.5"/><polygon points="36,92 46,86 46,98" fill="var(--txt)"/>'+
  '<text x="24" y="120" font-size="12" font-weight="700" fill="var(--txt)" text-anchor="middle">A</text><text x="24" y="133" font-size="9" fill="var(--mut)" text-anchor="middle">Down the</text><text x="24" y="143" font-size="9" fill="var(--mut)" text-anchor="middle">line</text>'+
  '<rect x="140" y="152" width="24" height="20" rx="4" fill="var(--card2)" stroke="var(--txt)" stroke-width="1.5"/><polygon points="152,152 146,142 158,142" fill="var(--txt)"/>'+
  '<text x="176" y="166" font-size="12" font-weight="700" fill="var(--txt)">B  Face on</text>'+
  '</svg>';
}
function viewHome(){
  const cf=cfg();
  let h='<div class="ga"><h1>Svinganalyse</h1><p class="tiny" style="margin:0 2px 8px">Alt kører på din telefon. Videoen forlader den aldrig.</p>';
  h+='<div class="card"><div class="grp" style="margin-top:0">Kølle</div>';
  allClubs().forEach(([g,list])=>{h+='<div class="chips" style="margin-bottom:6px">'+list.map(c=>'<button class="chip'+(cf.club===c?' on':'')+'" data-ga="club" data-v="'+esc(c)+'">'+esc(c)+'</button>').join('')+'</div>'});
  h+='<div class="grp">Vinkel</div><div class="chips"><button class="chip'+(cf.view==='dtl'?' on':'')+'" data-ga="view" data-v="dtl">Down the line</button><button class="chip'+(cf.view==='fo'?' on':'')+'" data-ga="view" data-v="fo">Face on</button></div>';
  h+='<div class="grp">Antal sving i klippet</div><div class="chips">'+[1,3,5,10].map(n=>'<button class="chip'+(setN()===n?' on':'')+'" data-ga="setn" data-v="'+n+'">'+(n===1?'1 (ét slag)':n+' sving')+'</button>').join('')+'</div>';
  h+='<p class="tiny" style="margin:6px 2px 0">'+(cf.club==='Putter'?'Putts optages ét ad gangen, så dette valg gælder ikke for putter.':(setN()>1?'Slå '+setN()+' sving i træk i ét klip, og stå stille et øjeblik i adresse før hvert sving. Jeg deler klippet i enkeltsving, analyserer hvert for sig og samler dem bagefter.':'Ét sving pr. video. Vælg 3, 5 eller 10 for at optage flere sving i samme klip.'))+'</p>';
  h+='<div class="grp">Optagelse</div><div class="chips">'+[[1,'Normal'],[4,'Slowmotion ×4'],[8,'Slowmotion ×8']].map(a=>'<button class="chip'+(cf.slowmo===a[0]?' on':'')+'" data-ga="slowmo" data-v="'+a[0]+'">'+a[1]+'</button>').join('')+'</div>';
  h+='<p class="tiny" style="margin:6px 2px 0">Vælg Slowmotion, hvis telefonen afspiller videoen langsommere end virkeligheden (fx 240 fps-klip). Valget huskes.</p></div>';
  h+='<label class="big" style="margin-bottom:8px">Optag video<input type="file" id="ga-rec" accept="video/*" capture="environment" hidden></label>';
  h+='<label class="big sec">Vælg video fra telefonen<input type="file" id="ga-pick" accept="video/*" hidden></label>';
  h+='<details class="card" style="margin-top:10px"'+(cf.guideSeen?'':' open')+'><summary>Sådan optager du</summary>'+camSketch()+'<div class="tiny" style="line-height:1.5;color:var(--txt)">'+
   '• <b>Down the line:</b> kameraet bag dig på forlængelsen af linjen fra bolden mod target (A i tegningen). <b>Face on:</b> kameraet vinkelret på mållinjen, ud for bolden og vendt mod dig (B).<br>'+
   '• Telefon på stativ eller i en taske, i hoftehøjde, ca. 3 m væk. Hele dig og køllen skal være i billedet hele svinget. Hold telefonen helt vandret og i ro. Ingen zoom.<br>'+
   '• Brug 60 fps eller helst slowmotion (120/240 fps). Godt lys og tætsiddende tøj.<br>'+
   '• <b>Ét slag eller et sæt:</b> Vælg "1" for ét sving pr. video. Vælg 3, 5 eller 10, hvis du vil slå flere sving i træk i samme klip. Stå stille et sekund i adresse før hvert sving og hold finish, til svinget er færdigt.<br>'+
   '• Start optagelsen, før du stiller dig op, og stop efter sidste finish. Bolden skal være tydelig i billedet.</div><button class="chip" style="margin-top:8px" data-ga="guideseen">Forstået</button></details>';
  h+='<div id="ga-dash"></div>';
  h+='<div class="row2" style="margin-top:12px"><button class="big sec" data-ga="goto" data-v="goals">Mine mål</button><button class="big sec" data-ga="goto" data-v="settings">Indstillinger</button></div></div>';
  return h;
}
function dashHTML(items){
  const cf=cfg(),ss=items.filter(x=>x.club===cf.club&&x.view===cf.view);
  const all=items.slice().reverse();
  let h='<h2>Din udvikling · '+esc(cf.club)+' · '+VN(cf.view)+'</h2>';
  if(ss.length){
    const sc=ss.map(x=>x.R.score&&x.R.score.value).filter(fin),last=ss[ss.length-1];
    const best=sc.length?Math.max(...sc):null,avg=sc.length?sc.reduce((a,b)=>a+b,0)/sc.length:null;
    const tempos=ss.map(x=>{const m=x.R.metrics.find(q=>q.id==='tempo'||q.id==='pTempo');return m&&fin(m.value)?m.value:null}).filter(fin);
    h+='<div class="card"><div class="row2"><div><div class="score">'+(last.R.score&&fin(last.R.score.value)?last.R.score.value:'–')+'</div><div class="tiny">sidste score</div></div><div class="tiny" style="line-height:1.7">Bedste: <b>'+f1(best,0)+'</b><br>Gennemsnit: <b>'+f1(avg,0)+'</b><br>Analyser: <b>'+ss.length+'</b>'+(tempos.length?'<br>Tempo gns.: <b>'+f1(tempos.reduce((a,b)=>a+b,0)/tempos.length)+':1</b>':'')+'</div></div>'+spark(sc)+'</div>';
  }else h+='<div class="card tiny">Ingen analyser for denne kølle og vinkel endnu.</div>';
  h+=rollDash(items)+corrHTML(items);
  if(all.length){
    const seen={},rowsH=[];
    all.forEach(x=>{if(x.grp&&x.grp.id){if(seen[x.grp.id])return;seen[x.grp.id]=all.filter(y=>y.grp&&y.grp.id===x.grp.id);rowsH.push({set:seen[x.grp.id]})}else rowsH.push({one:x})});
    h+='<h2>Historik</h2><div class="card">'+rowsH.slice(0,30).map(r=>{
      if(r.set){const g=r.set,f=g[g.length-1],sc=g.map(y=>y.R.score&&y.R.score.value).filter(fin),av=sc.length?sc.reduce((p,q)=>p+q,0)/sc.length:null;
        return '<div class="m" style="align-items:center"><span><b>Sæt · '+esc(f.club)+'</b> · '+VN(f.view)+'<br><span class="tiny">'+dstr(f.ts)+' · '+g.length+' sving</span></span><span style="display:flex;gap:6px;align-items:center"><b>'+(av==null?'–':f1(av,0))+'</b><button class="chip" data-ga="openset" data-gid="'+f.grp.id+'">Åbn</button><button class="chip" data-ga="delset" data-gid="'+f.grp.id+'" aria-label="Slet sættet">×</button></span></div>'}
      const x=r.one;return ('<div class="m" style="align-items:center"><span><b>'+esc(x.club)+'</b> · '+VN(x.view)+'<br><span class="tiny">'+dstr(x.ts)+'</span></span><span style="display:flex;gap:6px;align-items:center"><b>'+(x.R.score&&fin(x.R.score.value)?x.R.score.value:'–')+'</b><button class="chip" data-ga="open" data-id="'+x.id+'">Åbn</button><button class="chip'+(st.cmp&&st.cmp.includes(x.id)?' on':'')+'" data-ga="cmp" data-id="'+x.id+'">Sammenlign</button><button class="chip" data-ga="del" data-id="'+x.id+'" aria-label="Slet">×</button></span></div>')}).join('')+'</div>';
    if(st.cmp&&st.cmp.length===2)h+='<button class="big" data-ga="docmp">Sammenlign de to valgte</button>';
  }
  return h;
}
function spark(v){
  if(v.length<2)return '';
  const w=300,hh=60,mx=100,mn=0,pts=v.slice(-20).map((s,i,a)=>[i/(a.length-1)*w,hh-(s-mn)/(mx-mn)*hh]);
  return '<svg viewBox="0 0 '+w+' '+hh+'" style="width:100%;height:60px;margin-top:8px"><polyline fill="none" stroke="var(--acc)" stroke-width="3" points="'+pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')+'"/></svg>';
}
function viewBall(){
  const c=cur;
  return '<div class="ga"><h1>Tryk på bolden</h1><p class="tiny" style="margin:0 2px 8px">Find et billede, hvor bolden er tydelig, og tryk på den. '+(setMode()?'Det gælder bolden i første sving. Analysen af alle '+setN()+' sving starter med det samme.':'Analysen starter med det samme.')+'</p><canvas id="ga-cv"></canvas><input type="range" id="ga-fr" min="0" max="1000" value="'+(st.frT||0)+'" style="margin-top:8px" aria-label="Find billede"><div id="ga-stat" class="tiny" style="margin-top:6px"></div><button class="big sec" style="margin-top:10px" data-ga="home">Annullér</button></div>';
}
function viewBusy(){return '<div class="ga"><h1>Analyserer</h1><div class="card"><div class="bar"><i id="ga-pb"></i></div><div id="ga-pt" class="tiny" style="margin-top:8px">Starter…</div></div><button class="big sec" data-ga="cancel">Afbryd</button></div>'}
function viewError(){return '<div class="ga"><h1>Det gik galt</h1><div class="card err"><div>'+esc(st.err||'Ukendt fejl')+'</div></div><button class="big" data-ga="home">Tilbage</button></div>'}
function metricsHTML(R){
  let h='';
  R.metrics.forEach(m=>{
    const v=m.value;
    let val,cls;
    if(!fin(v)){val='kan ikke måles fra denne vinkel';cls='na'}
    else{val=(m.approx?'ca. ':'')+f1(v,Math.abs(v)<10&&m.unit!=='mm'?1:0)+' '+m.unit;cls=m.status==='ok'?'ok':m.status==='warn'?'warn':''}
    const tol=m.tol?' <span class="tiny">(mål '+m.tol.min+' til '+m.tol.max+')</span>':'';
    h+='<div class="m"><span>'+esc(m.label)+tol+(m.explain?'<br><span class="tiny">'+esc(m.explain)+'</span>':'')+'</span><b class="'+cls+'">'+val+'</b></div>';
  });
  return h;
}
function resultHTML(it,live){
  const R=it.R;let h='';
  h+='<div class="card"><div class="row2" style="align-items:center"><div><div class="score">'+(R.score&&fin(R.score.value)?R.score.value:'–')+'</div><div class="tiny">'+(R.score&&R.score.prelim?'Foreløbig score':'Intern score')+' 0–100 · '+esc(it.club)+' · '+VN(it.view)+'</div></div><div class="tiny" style="line-height:1.6">'+(R.times?'Baglæns '+f1(R.times.backswing,2)+' s<br>Nedsving '+f1(R.times.downswing,2)+' s<br>':'')+'Billedfrekvens ca. '+Math.round(R.fps)+' fps</div></div></div>';
  (R.checks||[]).forEach(k=>{h+='<div class="card err tiny" style="color:var(--txt)">'+esc(k.text)+'</div>'});
  if(R.slowmoSuspect)h+='<div class="card err tiny" style="color:var(--txt)">Nedsvinget ser meget langsomt ud. Er videoen optaget i slowmotion? Vælg i så fald Slowmotion på startsiden og analysér igen.</div>';
  const sc0=R.score||{},cov=sc0.coverage!=null?Math.round(sc0.coverage*100):null;
  if(cov!=null)h+='<div class="card tiny" style="color:var(--txt)">Datadækning: '+cov+' % af scorens vægt kunne måles'+(sc0.limited?'. For lidt til at give en score eller et råd.':sc0.prelim?'. Scoren er foreløbig.':'.')+' Metode v'+(sc0.method||1)+'. Analysen er en 2D-vurdering ud fra video, ikke en 3D-måling.</div>';
  h+='<h2>Dagens fokus</h2><div class="card"><b>'+esc(R.advice.main)+'</b>'+(R.advice.why?'<div class="tiny" style="margin-top:6px;color:var(--txt)">'+esc(R.advice.why)+'</div>':'')+(R.advice.drill?'<div style="margin-top:8px">'+esc(R.advice.drill)+'</div>':'')+(R.advice.more&&R.advice.more.length?'<div class="tiny" style="margin-top:8px;color:var(--txt)"><b>Også værd at kigge på:</b><br>'+R.advice.more.map(a=>'• '+esc(a)).join('<br>')+'</div>':'')+'</div>';
  if(it.roll&&fin(it.roll.dev))h+='<div class="card"><b>Startlinje: ca. '+f1(Math.abs(it.roll.dev))+'° til '+it.roll.side+' for hullet</b>'+(fin(it.roll.kmh)?'<div class="tiny" style="margin-top:4px">Boldfart ca. '+f1(it.roll.kmh)+' km/t (skøn). Fulgte bolden i '+it.roll.n+' billeder.</div>':'')+'<div class="tiny" style="margin-top:4px">Mulig fejlmargin ca. ±1–2° ved god opsætning, større hvis kameraet ikke står på linjen mellem bold og hul eller kameravinklen i Indstillinger er forkert. Brug tallet til at sammenligne dig selv fra gang til gang.</div></div>';
  else if(it.rollErr)h+='<div class="card err tiny" style="color:var(--txt)">Startlinjen kunne ikke måles: '+esc(it.rollErr)+'</div>';
  h+='<h2>Målinger</h2><div class="card">'+metricsHTML(R)+'</div>'+(live===true?trackerCard(it):'');
  const rub=(R.score&&R.score.rubric)||[];
  h+='<details class="card"><summary>Sådan er scoren regnet</summary><div class="tiny" style="color:var(--txt)">Scoren er en intern vurdering i forhold til de tolerancer, du har valgt. Den er ikke en objektiv måling af dit samlede golfniveau. Hver måling har en vægt. Er målingen inden for målet, får den fulde point, ellers falder pointene med afstanden til målet. Målinger, der ikke kan måles, tæller ikke med.</div><table><tr><th>Måling</th><th>Vægt</th><th>Point</th></tr>'+rub.map(r=>'<tr><td>'+esc(r.label)+'</td><td>'+r.weight+'</td><td>'+(r.points==null?'–':f1(r.points))+'</td></tr>').join('')+'</table></details>';
  h+='<details class="card"><summary>Sådan har jeg målt</summary><div class="tiny" style="color:var(--txt);line-height:1.6">'+(R.how||[]).map(x=>'• '+esc(x)).join('<br>')+'<br>• Faser: '+Object.keys(R.phases||{}).map(k=>k+' = billede '+R.phases[k]).join(', ')+(R.notes&&R.notes.length?'<br>'+R.notes.map(n=>'• '+esc(n)).join('<br>'):'')+'<br>• Målinger markeret "ca." er skøn ud fra en 2D-video.</div></details>';
  h+='<details class="card"><summary>Mulig fejlmargin</summary><div class="tiny" style="color:var(--txt);line-height:1.6">Typiske tal, ikke målt på din telefon: vinkler ca. ±3–5°, afstande ca. ±2–4 cm, tempo ca. ±0,2 ved 120 fps eller mere (mere ved 30–60 fps). Startlinjen for putts ca. ±1–2° ved god opsætning. Fejlen bliver større ved dårligt lys, skæv telefon eller hvis dele af kroppen skjules. Brug tallene til at følge udviklingen over tid, ikke som absolut facit.</div></details>';
  return h;
}
function viewResult(){
  const c=cur,it=c.item;
  let h='<div class="ga"><h1>Resultat</h1><canvas id="ga-cv"></canvas>';
  h+='<div class="tl" id="ga-tl"><div class="rail"></div><div class="cur" id="ga-cur"></div></div>';
  h+='<div class="row2" style="margin-bottom:8px"><button class="chip" data-ga="step" data-v="-1" aria-label="Billede tilbage">◀</button><button class="chip" id="ga-play" data-ga="play">▶ Afspil</button><button class="chip" data-ga="step" data-v="1" aria-label="Billede frem">▶|</button></div>';
  h+='<div class="chips" style="margin-bottom:8px">'+[[1,'1×'],[0.25,'0,25×']].map(a=>'<button class="chip'+(st.rate===a[0]?' on':'')+'" data-ga="rate" data-v="'+a[0]+'">'+a[1]+'</button>').join('')+'</div>';
  const O=[['skel','Skelet'],['nums','Numre'],['head','Hoved'],['hip','Hofte'],['back','Ryg'],['plane','Plan'],['path','Hænder']].concat(cur.roll&&cur.roll.pts?[['roll','Bold']]:[]);
  h+='<div class="chips" style="margin-bottom:10px">'+O.map(o=>'<button class="chip'+(st.fl[o[0]]?' on':'')+'" data-ga="fl" data-v="'+o[0]+'">'+o[1]+'</button>').join('')+'</div>';
  h+='<div class="tiny" style="margin:0 2px 8px">Træk i markørerne på tidslinjen, hvis en fase er forkert. Målingerne regnes om med det samme.</div>';
  h+='<div id="ga-res">'+resultHTML(it,true)+'</div>';
  if(cfg().debug)h+='<details class="card" open><summary>Fejlsøgning</summary><input type="range" id="ga-dbgr" min="0" max="'+(cur.ana.S.N-1)+'" value="0"><div id="ga-dbg" class="tiny" style="font-family:monospace;white-space:pre"></div></details>';
  h+='<div class="row2" style="margin-top:10px">'+(st.fromSet?'<button class="big" data-ga="backset">Tilbage til sættet</button>':(cur.saved?'<button class="big sec" data-ga="home">Færdig</button>':'<button class="big" data-ga="save">Gem analyse</button><button class="big sec" data-ga="home">Kassér</button>'))+'</div>';
  h+='<button class="big sec" style="margin-top:8px" data-ga="savevid">Gem video med overlay (.webm)</button><div id="ga-vst" class="tiny" style="margin-top:6px"></div></div>';
  return h;
}
function viewGoals(){
  const cf=cfg();
  let h='<div class="ga"><h1>Mine mål</h1><p class="tiny" style="margin:0 2px 8px">Her kan du ændre intervallerne, appen sammenligner dine målinger med. Tallene er realistiske mål for amatører.</p><div class="card">';
  Object.keys(GA_TOL_DEFAULT).forEach(k=>{
    const d=GA_TOL_DEFAULT[k],t=cf.tol[k]||d;
    h+='<div class="m" style="align-items:center"><span>'+esc(d.label)+' <span class="tiny">('+esc(d.unit)+')</span></span><span style="white-space:nowrap"><input class="num" type="number" step="any" inputmode="decimal" data-ga-tol="'+k+'" data-w="min" value="'+t.min+'" aria-label="Min"> <input class="num" type="number" step="any" inputmode="decimal" data-ga-tol="'+k+'" data-w="max" value="'+t.max+'" aria-label="Max"></span></div>';
  });
  h+='</div><button class="big sec" data-ga="tolreset">Nulstil til standard</button><button class="big sec" style="margin-top:8px" data-ga="home">Tilbage</button></div>';
  return h;
}
function viewSettings(){
  const cf=cfg();
  const sw=(k,l,sub)=>'<button class="chip'+(cf[k]?' on':'')+'" data-ga="tog" data-v="'+k+'" style="margin:2px 0">'+(cf[k]?'Til · ':'Fra · ')+l+'</button><div class="tiny" style="margin:0 2px 8px">'+sub+'</div>';
  let h='<div class="ga"><h1>Indstillinger</h1><div class="card"><div class="grp" style="margin-top:0">Hånd</div><div class="chips"><button class="chip'+(cf.handed==='R'?' on':'')+'" data-ga="handed" data-v="R">Højrehåndet</button><button class="chip'+(cf.handed==='L'?' on':'')+'" data-ga="handed" data-v="L">Venstrehåndet</button></div>';
  h+='<div class="grp">Model</div><div class="chips"><button class="chip'+(cf.model==='full'?' on':'')+'" data-ga="model" data-v="full">Full (hurtig)</button><button class="chip'+(cf.model==='heavy'?' on':'')+'" data-ga="model" data-v="heavy">Heavy (mere præcis)</button></div>';
  h+='<div class="grp">Din højde (cm)</div><input type="number" inputmode="numeric" id="ga-h" value="'+cf.height+'" style="max-width:120px">';
  h+='<div class="grp">Kameraets vinkel ned mod bolden (°), bruges til puttelinjen</div><input type="number" inputmode="numeric" id="ga-cam" value="'+cf.camElev+'" style="max-width:120px"><div class="tiny" style="margin:4px 2px">Stativ i hoftehøjde ca. 3 m bag bolden giver ca. 15–20°. Tættere eller højere giver en større vinkel.</div><div class="grp">Køllelængder (cm)</div><div class="tiny" style="margin-bottom:6px">Bruges kun til skala, når køllen markeres.</div>'+Object.keys(GA_CLUBLEN).map(k=>'<div class="m" style="align-items:center;padding:4px 2px"><span>'+esc(k)+'</span><input class="num" type="number" inputmode="decimal" data-ga-cl="'+esc(k)+'" value="'+(cf.clubLen[k]||GA_CLUBLEN[k])+'" aria-label="Længde"></div>').join('')+'</div>';
  h+='<div class="card">'+sw('keepVideo','Behold videoen','Gemmer videoen på telefonen, så du kan sammenligne med afspilning. Fylder meget.')+sw('markClub','Markér køllen ved adresse','Giver skafthældning og køllelængde som ekstra skala. To ekstra tryk.')+sw('debug','Fejlsøgning','Viser rå landmarks og billednummer under resultatet.')+'</div>';
  h+='<button class="big sec" data-ga="home">Tilbage</button></div>';
  return h;
}
function viewCompare(){
  const a=st.A,b=st.B;
  const row=(k,l)=>{const ma=a.R.metrics.find(m=>m.id===k),mb=b.R.metrics.find(m=>m.id===k);return '<tr><td>'+esc(l)+'</td><td>'+(ma&&fin(ma.value)?f1(ma.value):'–')+'</td><td>'+(mb&&fin(mb.value)?f1(mb.value):'–')+'</td></tr>'};
  const ids=[...new Set(a.R.metrics.map(m=>m.id).filter(id=>b.R.metrics.some(m=>m.id===id)))];
  let h='<div class="ga"><h1>Sammenlign</h1><div class="card tiny" style="color:var(--txt)">A: '+esc(a.club)+' · '+dstr(a.ts)+' · score '+(a.R.score.value==null?'–':a.R.score.value)+'<br>B: '+esc(b.club)+' · '+dstr(b.ts)+' · score '+(b.R.score.value==null?'–':b.R.score.value)+'</div>';
  ['P1','P4','P7','P10'].forEach(k=>{
    const ia=(a.thumbs||[]).find(t=>t.k===k),ib=(b.thumbs||[]).find(t=>t.k===k);
    if(ia||ib)h+='<div class="tiny" style="margin:8px 2px 2px">'+PH_NAMES[k]+'</div><div class="row2">'+(ia?'<img src="'+ia.img+'" style="width:100%;border-radius:10px" alt="A">':'<div></div>')+(ib?'<img src="'+ib.img+'" style="width:100%;border-radius:10px" alt="B">':'<div></div>')+'</div>';
  });
  h+='<h2>Tal</h2><div class="card"><table><tr><th></th><th>A</th><th>B</th></tr>'+ids.map(k=>row(k,a.R.metrics.find(m=>m.id===k).label)).join('')+'</table></div>';
  if((a.clip||a.video)&&(b.clip||b.video))h+='<button class="big" data-ga="syncplay">Afspil begge synkroniseret på impact</button><div class="row2" style="margin-top:8px"><video id="ga-va" playsinline muted style="width:100%;border-radius:10px"></video><video id="ga-vb" playsinline muted style="width:100%;border-radius:10px"></video></div>';
  else h+='<p class="tiny">Synkron afspilning kræver, at begge analyser er gemt med video eller klip (sæt gemmes altid med klip; ellers Indstillinger → Behold videoen).</p>';
  h+='<button class="big sec" style="margin-top:10px" data-ga="'+(st.ret==='set'?'backset':'home')+'">Tilbage</button></div>';
  return h;
}
function viewItem(){
  const it=st.item;
  let h='<div class="ga"><h1>'+esc(it.club)+' · '+VN(it.view)+'</h1><div class="tiny" style="margin:0 2px 8px">'+dstr(it.ts)+'</div>';
  if(it.thumbs&&it.thumbs.length)h+='<div class="thumbs">'+it.thumbs.map(t=>'<img src="'+t.img+'" alt="'+t.k+'">').join('')+'</div><div class="tiny" style="margin:4px 2px 8px">'+it.thumbs.map(t=>t.k).join(' · ')+'</div>';
  if(it.clip)h+='<video id="ga-clip" controls playsinline loop style="width:100%;max-height:60vh;border-radius:12px;margin-bottom:8px;background:#000"></video><button class="chip" style="margin-bottom:10px" data-ga="shareone" data-id="'+it.id+'">Gem klippet i Fotos / del</button>';
  h+=resultHTML(it,false)+trackerCard(it)+'<button class="big sec" data-ga="'+(st.ret==='set'?'backset':'home')+'">Tilbage</button></div>';
  return h;
}
/* ---------- skærm-styring ---------- */
function show(screen){st.screen=screen;paint()}
async function paint(){
  if(!rootEl)return;
  const sc=st.screen;
  let h;
  if(sc==='home')h=viewHome();else if(sc==='ball')h=viewBall();else if(sc==='busy')h=viewBusy();else if(sc==='result')h=viewResult();else if(sc==='goals')h=viewGoals();else if(sc==='settings')h=viewSettings();else if(sc==='compare')h=viewCompare();else if(sc==='item')h=viewItem();else if(sc==='set')h=viewSet();else if(sc==='error')h=viewError();else h=viewHome();
  rootEl.innerHTML=h;
  if(st._last!==sc){window.scrollTo(0,0);st._last=sc}
  if(sc==='home'){
    try{listCache=await dbAll()}catch(e){listCache=[]}
    const d=rootEl.querySelector('#ga-dash');if(d&&st.screen==='home')d.innerHTML=dashHTML(listCache);
    const wire=(id,fn)=>{const e=rootEl.querySelector(id);if(e)e.onchange=ev=>{const f=ev.target.files[0];if(f)fn(f)}};wire('#ga-rec',startFile);wire('#ga-pick',startFile);
  }
  if(sc==='ball')paintBall();
  if(sc==='result')initResult();
  if(sc==='compare')initCompare();
  if(sc==='item'){const vi=rootEl.querySelector('#ga-clip');if(vi&&st.item&&st.item.clip)vi.src=URL.createObjectURL(st.item.clip)}
  if(sc==='item'&&0){}
}
async function startFile(file){
  cleanup();
  try{
    st.screen='busy';paint();setProg(0,'Åbner videoen…');
    const {v,url}=await loadVideo(file);
    cur={file,v,url,W:v.videoWidth,H:v.videoHeight,club:cfg().club,view:cfg().view,slowmo:cfg().slowmo||1,cancel:false};
    setProg(0,'Finder billedfrekvens…');
    const f=await detectFps(v);cur.fps=f.fps;cur.fpsGuess=f.guess;
    st.frT=0;st.screen='ball';paint();
  }catch(e){st.err=e.message||String(e);st.screen='error';paint()}
}
function cleanup(){
  if(playTimer){cancelAnimationFrame(playTimer);playTimer=0}
  if(cur&&cur.url){try{URL.revokeObjectURL(cur.url)}catch(e){}}
  cur=null;
}
function setProg(p,t){const b=document.getElementById('ga-pb'),x=document.getElementById('ga-pt');if(b)b.style.width=Math.round(p*100)+'%';if(x&&t)x.textContent=t}
async function paintBall(){
  const c=cur,cv=document.getElementById('ga-cv');if(!c||!cv)return;
  const sc=Math.min(1,900/c.W);cv.width=Math.round(c.W*sc);cv.height=Math.round(c.H*sc);cv.style.aspectRatio=cv.width+'/'+cv.height;
  c.cvScale=sc;
  const draw=async(t)=>{await seek(c.v,t);cv.getContext('2d').drawImage(c.v,0,0,cv.width,cv.height)};
  const slider=document.getElementById('ga-fr');
  await draw(Math.min(0.4,c.v.duration*0.05));
  slider.oninput=()=>{st.frT=+slider.value;draw(c.v.duration*0.9*(+slider.value/1000))};
  const stat=document.getElementById('ga-stat');
  stat.textContent='Billedfrekvens ca. '+Math.round(c.fps)+' fps'+(c.fpsGuess?' (gættet)':'')+(c.slowmo>1?' · slowmotion ×'+c.slowmo:'')+' · '+c.W+'×'+c.H;
  c.clicks=[];c.target=null;c.ball=null;
  const needTarget=()=>c.club==='Putter'&&c.view==='dtl'&&!c.target;
  const advance=async()=>{
    if(needTarget()){stat.textContent='Tryk nu på hullet (eller det sted, du sigter mod).';return}
    if(cfg().markClub&&c.clicks.length<2){stat.textContent=c.clicks.length?'Tryk nu på køllehovedet.':'Tryk på grebet øverst på køllen og derefter på køllehovedet.';return}
    await(setMode()?runSet():runAll());
  };
  cv.onpointerdown=async ev=>{
    const r=cv.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width*cv.width,y=(ev.clientY-r.top)/r.height*cv.height;
    const x2=cv.getContext('2d');
    if(!c.ball){
      const d=detectBall(cv,x,y);
      c.ball={x:x/sc,y:y/sc,dPx:d/sc,auto:!!d};
      x2.strokeStyle='#fff';x2.lineWidth=3;x2.beginPath();x2.arc(x,y,d?d/2:12,0,6.3);x2.stroke();
      await advance();
    }else if(needTarget()){
      c.target={x:x/sc,y:y/sc};x2.fillStyle='#ffd166';x2.beginPath();x2.arc(x,y,7,0,6.3);x2.fill();
      await advance();
    }else if(cfg().markClub&&c.clicks.length<2){
      c.clicks.push({x:x/sc,y:y/sc});x2.fillStyle='#ffd166';x2.beginPath();x2.arc(x,y,6,0,6.3);x2.fill();
      if(c.clicks.length===2)c.clubLine={grip:c.clicks[0],head:c.clicks[1]};
      await advance();
    }
  };
}
async function runAll(){
  const c=cur;
  try{
    st.screen='busy';paint();
    await new Promise(r=>setTimeout(r,30));
    c.cancel=false;
    const r=await analyseVideo(c,setProg);
    setProg(1,'Regner målinger…');
    c.frames=r.frames;c.step=r.step;c.delegate=r.delegate;c.secs=r.secs;
    c.opt=optsFor(c);
    // klublinje til core
    c.ana=gaAnalyse(c.frames,c.opt);
    if(c.ana.R.error){st.err='Jeg kunne ikke finde et svin i videoen. '+c.ana.R.error+' Tjek, at hele kroppen er i billedet, og at videoen starter før adresse.';st.screen='error';paint();return}
    c.roll=null;c.optRoll=null;c.rollNote=null;
    if(c.club==='Putter'&&c.view==='dtl'&&c.target){
      setProg(0.9,'Følger bolden…');
      try{c.roll=await trackRoll(c,setProg)}catch(e){if(e&&e.message==='Afbrudt')throw e;c.roll={err:'Bolden kunne ikke følges: '+(e.message||e)}}
      if(c.roll.err)c.rollNote=c.roll.err;else c.optRoll={dev:c.roll.dev};
      c.opt=optsFor(c);
      const R2=gaRemeasure(c.ana.S,Object.assign({},c.ana.R.phases),c.opt,c.opt.tol);R2.phases=Object.assign({},R2.phases);c.ana.R=R2;
    }
    c.thumbs=await keyframes(c);
    c.item={id:uid(),ts:Date.now(),date:host.today(),club:c.club,view:c.view,handed:cfg().handed,R:trimR(c.ana.R),thumbs:c.thumbs,impactT:c.frames[c.ana.R.phases.P7]&&c.frames[c.ana.R.phases.P7].t,ball:c.ball&&{x:c.ball.x,y:c.ball.y,dPx:c.ball.dPx||0},fps:c.fps,slowmo:c.slowmo,roll:c.roll&&!c.roll.err?{dev:c.roll.dev,side:c.roll.side,kmh:c.roll.kmh,n:c.roll.n}:null,rollErr:c.roll&&c.roll.err||null,tracker:{}};
    c.saved=false;
    st.fl=st.fl||{skel:true,nums:false,head:true,hip:true,back:true,plane:true,path:true,roll:true};
    st.rate=st.rate||1;st.idx=c.ana.R.phases.P1;
    st.screen='result';paint();
  }catch(e){
    if(e&&e.message==='Afbrudt'){st.screen='home';paint();return}
    st.err=(e&&e.message)||String(e);if(/import|fetch|network|Failed/i.test(st.err))st.err='Analysemotoren kunne ikke hentes. Første gang kræver den internet (ca. 20 MB). '+st.err;
    st.screen='error';paint();
  }
}

/* ---------- sæt: flere sving i ét klip ---------- */
async function scanRange(c,prov,t0,t1,step,cb){
  const fps=c.fps,frames=[],n=Math.max(1,Math.floor((t1-t0)*fps/step));
  for(let k=0;k<n;k++){
    if(c.cancel)throw new Error('Afbrudt');
    const t=t0+(k*step+0.5)/fps;
    await seek(c.v,t);
    let lm=null;
    try{lm=await prov.detect(t,c.W,c.H)}catch(e){throw new Error('Analysemotoren fejlede: '+(e.message||e))}
    frames.push({t,lm});
    if(k%4===0){cb&&cb(k,n);await new Promise(r=>setTimeout(r,0))}
  }
  return frames;
}
function makeItem(c,grp){
  const R=c.ana.R;
  return{id:uid(),ts:Date.now(),date:host.today(),club:c.club,view:c.view,handed:cfg().handed,R:trimR(R),thumbs:c.thumbs,impactT:c.frames[R.phases.P7]&&c.frames[R.phases.P7].t,ball:c.ball&&{x:c.ball.x,y:c.ball.y,dPx:c.ball.dPx||0},fps:c.fps,slowmo:c.slowmo,roll:null,rollErr:null,tracker:{},grp:grp||null};
}
async function runSet(){
  const c=cur,K=setN();
  try{
    st.screen='busy';paint();await new Promise(r=>setTimeout(r,30));
    c.cancel=false;
    const W=c.W,H=c.H,fps=c.fps,dur=c.v.duration;
    const prov=await poseProvider(c.v,cfg().model,m=>setProg(0,m));
    let cs=Math.max(1,Math.round(fps/10));while(Math.floor(dur*fps/cs)>1200)cs++;
    const nC=Math.max(8,Math.floor(dur*fps/cs)),coarse=[];
    for(let k=0;k<nC;k++){
      if(c.cancel)throw new Error('Afbrudt');
      const t=(k*cs+0.5)/fps;await seek(c.v,t);
      let lm=null;try{lm=await prov.detect(t,W,H)}catch(e){throw new Error('Analysemotoren fejlede: '+(e.message||e))}
      coarse.push({t,lm});
      if(k%4===0){setProg(0.2*(k+1)/nC,'Finder sving i klippet · billede '+(k+1)+' af '+nC);await new Promise(r=>setTimeout(r,0))}
    }
    const sg=gaSegment(coarse,{K,slowmo:c.slowmo,H,W,handed:cfg().handed,dur});
    if(!sg.ok){st.err=(sg.reason||'Ukendt fejl')+' Tjek, at hele kroppen er i billedet, og at du står stille i adresse før hvert sving.';st.screen='error';paint();return}
    const gid=uid(),subs=[],failed=[],m=sg.segs.length;
    for(let i=0;i<m;i++){
      const sgm=sg.segs[i];
      const total=Math.floor((sgm.t1-sgm.t0)*fps);let step=fps>=200?2:1;while(total/step>700)step++;
      const frames=await scanRange(c,prov,sgm.t0,sgm.t1,step,(k,n)=>setProg(0.2+0.8*(i+k/n)/m,'Sving '+(i+1)+' af '+m+' · billede '+(k+1)+' af '+n));
      const sub=Object.assign({},c,{frames,step,gi:i,seg:sgm,saved:false,roll:null,optRoll:null,rollNote:null});
      sub.opt=optsFor(sub);
      sub.ana=gaAnalyse(frames,sub.opt);
      if(sub.ana.R.error){failed.push({i:i+1,reason:sub.ana.R.error,t0:sgm.t0});continue}
      sub.thumbs=await keyframes(sub);
      sub.item=makeItem(sub,{id:gid,i:i+1,n:K});
      subs.push(sub);
    }
    if(!subs.length){st.err='Ingen af de '+m+' sving kunne analyseres. '+(failed[0]?failed[0].reason:'')+' Tjek, at hele kroppen er i billedet, og at du står stille et øjeblik før hvert sving.';st.screen='error';paint();return}
    st.setSubs=subs;st.setItems=subs.map(x=>x.item);st.setFailed=failed;st.setInfo={wanted:K,found:sg.found};st.setLive=true;st.setSaved=false;st.fromSet=false;st.ret=null;
    st.fl=st.fl||{skel:true,nums:false,head:true,hip:true,back:true,plane:true,path:true,roll:true};st.rate=st.rate||1;
    st.screen='set';paint();
  }catch(e){
    if(e&&e.message==='Afbrudt'){st.screen='home';paint();return}
    st.err=(e&&e.message)||String(e);if(/import|fetch|network|Failed/i.test(st.err))st.err='Analysemotoren kunne ikke hentes. Første gang kræver den internet (ca. 20 MB). '+st.err;
    st.screen='error';paint();
  }
}
/* beskæring: kasse omkring kroppen gennem hele svinget, i videoens billedformat, så svinget fylder billedet */
function cropBox(c){
  const S=c.ana.S,ph=c.ana.R.phases,W=c.W,H=c.H;
  const lo=Math.max(0,ph.P1-2),hi=Math.min(S.N-1,ph.P10+4);
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  for(let i=lo;i<=hi;i++)for(let k=0;k<33;k++){const x=S.X[k][i],y=S.Y[k][i];if(!fin(x)||!fin(y))continue;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  if(!isFinite(x0))return{x:0,y:0,w:W,h:H};
  const w0=x1-x0,h0=y1-y0;
  x0-=0.30*w0;x1+=0.30*w0;y0-=0.25*h0;y1+=0.08*h0;
  let w=x1-x0,h=y1-y0;const ar=W/H;
  if(w/h>ar)h=w/ar;else w=h*ar;
  w=Math.max(w,0.3*W);h=w/ar;
  if(w>=W||h>=H)return{x:0,y:0,w:W,h:H};
  let x=(x0+x1)/2-w/2,y=(y0+y1)/2-h/2;
  x=Math.max(0,Math.min(W-w,x));y=Math.max(0,Math.min(H-h,y));
  return{x,y,w,h};
}
function clipMime(){
  if(!window.MediaRecorder)return null;
  for(const m of ['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'])if(MediaRecorder.isTypeSupported(m))return m;
  return null;
}
/* gengiv ét sving som egen video: beskåret, kun fra adresse til finish, evt. med analysen tegnet på */
async function renderClip(c,withOverlay,onP){
  const mime=clipMime();if(!mime)throw new Error('Browseren kan ikke optage video.');
  const box=cropBox(c),ph=c.ana.R.phases,slow=c.slowmo>1?c.slowmo:1;
  const outW=Math.min(720,Math.round(box.w)),sc=outW/box.w,outH=Math.round(box.h*sc);
  const cv=document.createElement('canvas');cv.width=outW;cv.height=outH;const x=cv.getContext('2d');
  const t0=Math.max(c.seg.t0,c.frames[ph.P1].t-0.4*slow),t1=Math.min(c.seg.t1,c.frames[Math.min(c.frames.length-1,ph.P10)].t+0.6*slow);
  const stream=cv.captureStream(30),rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:3e6}),parts=[];
  rec.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data)};
  const done=new Promise(r=>{rec.onstop=r});
  const v=c.v,fl={skel:true,nums:false,head:true,hip:true,back:true,plane:true,path:true,roll:false};
  const draw=()=>{
    x.drawImage(v,box.x,box.y,box.w,box.h,0,0,outW,outH);
    if(withOverlay){x.save();x.translate(-box.x*sc,-box.y*sc);try{drawOverlay(x,sc,c,frameAt(c,v.currentTime),fl)}catch(e){}x.restore()}
  };
  await seek(v,t0);draw();
  rec.start();v.playbackRate=1;await v.play();
  await new Promise(res=>{const lp=()=>{if(c.cancel){res();return}draw();onP&&onP((v.currentTime-t0)/(t1-t0));if(v.ended||v.currentTime>=t1)res();else requestAnimationFrame(lp)};lp()});
  v.pause();rec.stop();await done;
  const type=mime.indexOf('mp4')>=0?'video/mp4':'video/webm';
  return{blob:new Blob(parts,{type}),type,impact:Math.max(0,c.frames[ph.P7].t-t0),dur:t1-t0};
}
async function saveSet(withOverlay){
  const subs=st.setSubs||[];if(!subs.length)return;
  st.setBusy='Gemmer sættet…';paint();
  let clipErr=null;
  try{
    for(let i=0;i<subs.length;i++){
      const sub=subs[i],it=sub.item;
      try{
        st.setBusy='Laver klip '+(i+1)+' af '+subs.length+'…';paint();
        const r=await renderClip(sub,withOverlay,null);
        it.clip=r.blob;it.clipType=r.type;it.clipImpact=r.impact;
      }catch(e){clipErr=(e&&e.message)||String(e)}
      await dbPut(it);sub.saved=true;
    }
    st.setSaved=true;st.setClipErr=clipErr;
  }catch(e){console.error('GA saveSet',e);alert('Kunne ikke gemme sættet: '+((e&&e.message)||e))}
  st.setBusy=null;paint();
}
function clipName(it){return 'golf-'+(it.date||'')+'-'+String(it.club).replace(/[^A-Za-z0-9]+/g,'')+'-sving'+(it.grp?it.grp.i:1)+(it.clipType==='video/mp4'?'.mp4':'.webm')}
async function shareClips(items){
  const withClip=items.filter(x=>x.clip);if(!withClip.length)return;
  const files=withClip.map(x=>new File([x.clip],clipName(x),{type:x.clipType||x.clip.type||'video/webm'}));
  try{
    if(navigator.canShare&&navigator.canShare({files})){await navigator.share({files,title:'Golfsving'});return}
  }catch(e){if(e&&e.name==='AbortError')return}
  for(const f of files){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;document.body.appendChild(a);a.click();a.remove();await new Promise(r=>setTimeout(r,600))}
  st.shareNote='Klippene er hentet som filer i Overførsler på telefonen.';paint();
}
/* ---------- sæt: samlet visning ---------- */
function viewSet(){
  const items=st.setItems||[];if(!items.length)return viewHome();
  const first=items[0],SS=gaSetStats(items),live=!!st.setLive,n=items.length;
  const wanted=(first.grp&&first.grp.n)||n;
  let h='<div class="ga"><h1>Sæt · '+esc(first.club)+'</h1><div class="tiny" style="margin:0 2px 8px">'+VN(first.view)+' · '+dstr(first.ts)+' · '+n+' sving analyseret'+(wanted>n?' (af '+wanted+' valgt)':'')+'</div>';
  if(live&&st.setInfo&&st.setInfo.found<st.setInfo.wanted)h+='<div class="card err tiny" style="color:var(--txt)">Jeg fandt kun '+st.setInfo.found+' af de '+st.setInfo.wanted+' sving, du valgte. Hvis du slog flere, så sørg for at stå helt stille et øjeblik før hvert sving.</div>';
  (live&&st.setFailed||[]).forEach(f=>{h+='<div class="card err tiny" style="color:var(--txt)">Sving '+f.i+' kunne ikke analyseres: '+esc(f.reason)+'</div>'});
  const sdTxt=fin(SS.sdScore)?' · spredning ±'+f1(SS.sdScore,0):'';
  h+='<div class="card"><div class="row2" style="align-items:center"><div><div class="score">'+(fin(SS.avgScore)?f1(SS.avgScore,0):'–')+'</div><div class="tiny">Gns. score'+sdTxt+'</div></div><div class="tiny" style="line-height:1.7">'+(SS.best>=0?'Bedste: <b>sving '+SS.used[SS.best].grp.i+'</b> ('+SS.scores[SS.best]+')<br>':'')+(SS.worst>=0&&SS.worst!==SS.best?'Svageste: <b>sving '+SS.used[SS.worst].grp.i+'</b> ('+SS.scores[SS.worst]+')':'')+'</div></div>'+spark(SS.scores.filter(fin))+'</div>';
  if(SS.advice)h+='<h2>Råd ud fra gennemsnittet</h2><div class="card"><b>'+esc(SS.advice.main)+'</b>'+(SS.advice.more&&SS.advice.more.length?'<div class="tiny" style="margin-top:8px;color:var(--txt)">'+SS.advice.more.map(a=>'• '+esc(a)).join('<br>')+'</div>':'')+'</div>';
  if(SS.unstable.length){
    h+='<h2>Konsistens</h2><div class="card tiny" style="color:var(--txt);line-height:1.7">';
    SS.unstable.forEach(r=>{h+='• <b>Varierer mest:</b> '+esc(r.label)+' (±'+f1(r.sd,Math.abs(r.sd)<10?1:0)+' '+esc(r.unit)+(r.inTol!=null?', inden for målet i '+r.inTol+' af '+r.n+' sving':'')+')<br>'});
    SS.stable.forEach(r=>{h+='• <b>Mest stabil:</b> '+esc(r.label)+' (±'+f1(r.sd,Math.abs(r.sd)<10?1:0)+' '+esc(r.unit)+')<br>'});
    h+='</div>';
  }
  h+='<h2>Sving for sving</h2><div class="card">';
  items.forEach((it,i)=>{
    const t7=(it.thumbs||[]).find(t=>t.k==='P7'),tm=(it.R.metrics||[]).find(m=>m.id==='tempo'),sc=it.R.score&&fin(it.R.score.value)?it.R.score.value:'–';
    h+='<div class="m" style="align-items:center"><span style="display:flex;gap:10px;align-items:center">'+(t7?'<img src="'+t7.img+'" alt="" style="width:56px;border-radius:8px">':'')+'<span><b>Sving '+(it.grp?it.grp.i:i+1)+'</b><br><span class="tiny">'+(tm&&fin(tm.value)?'tempo '+f1(tm.value)+':1':'')+(it.clip?' · klip gemt':'')+'</span></span></span><span style="display:flex;gap:8px;align-items:center"><b>'+sc+'</b><button class="chip" data-ga="'+(live?'setopen':'open')+'" data-i="'+i+'" data-id="'+it.id+'">Åbn</button></span></div>';
  });
  h+='</div>';
  h+='<details class="card" open><summary>Tal pr. sving</summary><div style="overflow-x:auto"><table><tr><th>Måling</th>'+SS.used.map(x=>'<th>'+(x.grp?x.grp.i:'')+'</th>').join('')+'<th>Gns.</th><th>±</th></tr>';
  SS.rows.forEach(r=>{
    const d=v=>v==null?'–':f1(v,Math.abs(v)<10?1:0);
    h+='<tr><td>'+esc(r.label)+'</td>'+r.vals.map(v=>'<td>'+d(v)+'</td>').join('')+'<td class="'+r.status+'"><b>'+d(r.mean)+'</b></td><td>'+(r.sd==null?'–':d(r.sd))+'</td></tr>';
  });
  h+='</table></div><div class="tiny" style="margin-top:6px">Gns. er grøn, når gennemsnittet er inden for dit mål. ± er spredningen mellem svingene. Tal markeret med ca. i enkeltanalyserne er skøn ud fra 2D-video.</div></details>';
  if(SS.best>=0&&SS.worst>=0&&SS.best!==SS.worst)h+='<button class="big sec" style="margin-bottom:8px" data-ga="cmpbw">Sammenlign bedste og svageste sving</button>';
  if(st.setBusy)h+='<div class="card"><div class="tiny">'+esc(st.setBusy)+'</div></div>';
  else if(live&&!st.setSaved){
    h+='<div class="chips" style="margin-bottom:8px"><button class="chip'+(st.clipOv!==false?' on':'')+'" data-ga="clipov">Tegn analysen i klippene</button></div><div class="tiny" style="margin:0 2px 8px">Hvert sving gemmes som eget klip, beskåret så du fylder billedet, sammen med analysen.</div>';
    h+='<div class="row2"><button class="big" data-ga="saveset">Gem sættet</button><button class="big sec" data-ga="discardset">Kassér</button></div>';
  }else{
    if(items.some(x=>x.clip))h+='<button class="big" style="margin-bottom:8px" data-ga="shareclips">Gem klippene i Fotos / del</button><div class="tiny" style="margin:0 2px 8px">'+(st.shareNote?esc(st.shareNote)+' ':'')+'Vælg Fotos, Galleri eller Google Fotos i delingsmenuen. Kan telefonen ikke dele, hentes klippene i stedet som filer i Overførsler.</div>';
    if(st.setClipErr)h+='<div class="card err tiny" style="color:var(--txt)">Analysen er gemt, men klippene kunne ikke laves: '+esc(st.setClipErr)+'</div>';
    h+='<button class="big sec" data-ga="home">Færdig</button>';
  }
  h+='</div>';
  return h;
}
function trimR(R){
  const o=JSON.parse(JSON.stringify(R,(k,v)=>typeof v==='number'&&!isFinite(v)?null:v));
  delete o.tol;return o;
}
/* ---------- resultat: tegning, tidslinje, afspilning ---------- */
function frameAt(c,t){
  const f=c.frames;let lo=0,hi=f.length-1;
  while(lo<hi){const m=(lo+hi)>>1;if(f[m].t<t)lo=m+1;else hi=m}
  if(lo>0&&Math.abs(f[lo-1].t-t)<Math.abs(f[lo].t-t))lo--;return lo;
}
function drawFrame(){
  const c=cur,cv=document.getElementById('ga-cv');if(!c||!cv||!c.ana)return;
  const x=cv.getContext('2d');x.drawImage(c.v,0,0,cv.width,cv.height);
  const i=st.playing?frameAt(c,c.v.currentTime):st.idx;
  drawOverlay(x,cv.width/c.W,c,i,Object.assign({},st.fl,{raw:cfg().debug}));
  const cu=document.getElementById('ga-cur');if(cu)cu.style.left=(i/(c.frames.length-1)*100)+'%';
  const d=document.getElementById('ga-dbg');if(d&&cfg().debug)dbgInfo(i);
}
function dbgInfo(i){
  const c=cur,S=c.ana.S,raw=c.frames[i]&&c.frames[i].lm;
  let t='Billede '+i+' / '+(c.frames.length-1)+'   t='+f1(c.frames[i].t,3)+' s\nled     rå x    rå y   syn   glat x  glat y\n';
  for(let k=0;k<33;k++){const r=raw&&raw[k];t+=String(k).padEnd(6)+(r?String(Math.round(r.x)).padStart(7)+String(Math.round(r.y)).padStart(7)+f1(r.v,2).padStart(6):'      –      –     –')+String(Math.round(S.X[k][i]||0)).padStart(8)+String(Math.round(S.Y[k][i]||0)).padStart(8)+'\n'}
  document.getElementById('ga-dbg').textContent=t;
}
async function gotoFrame(i){
  const c=cur;i=Math.max(0,Math.min(c.frames.length-1,i));st.idx=i;
  await seek(c.v,c.frames[i].t);drawFrame();
}
function buildTl(){
  const c=cur,tl=document.getElementById('ga-tl');if(!tl)return;
  tl.querySelectorAll('.mk').forEach(e=>e.remove());
  const names=c.ana.R.putt?PUTT_PH:SWING_PH,ph=c.ana.R.phases,N=c.frames.length;
  names.forEach(k=>{
    if(ph[k]==null)return;
    const b=document.createElement('button');b.className='mk';b.textContent=k;b.dataset.k=k;b.style.left=(ph[k]/(N-1)*100)+'%';b.setAttribute('aria-label',PH_NAMES[k]);
    b.onpointerdown=ev=>{
      ev.preventDefault();b.setPointerCapture(ev.pointerId);let moved=false;
      const mv=e2=>{moved=true;const r=tl.getBoundingClientRect(),f=Math.round(Math.max(0,Math.min(1,(e2.clientX-r.left)/r.width))*(N-1));b.style.left=(f/(N-1)*100)+'%';b.dataset.f=f;st.idx=f;gotoFrameLite(f)};
      const up=async e2=>{
        b.releasePointerCapture(ev.pointerId);b.removeEventListener('pointermove',mv);b.removeEventListener('pointerup',up);
        if(!moved){gotoFrame(ph[k]);return}
        const f=+b.dataset.f,order=names.filter(n=>ph[n]!=null),ix=order.indexOf(k),lo=ix>0?ph[order[ix-1]]+1:0,hi=ix<order.length-1?ph[order[ix+1]]-1:N-1;
        ph[k]=Math.max(lo,Math.min(hi,f));
        applyPhases();
      };
      b.addEventListener('pointermove',mv);b.addEventListener('pointerup',up);
    };
    tl.appendChild(b);
  });
  tl.onclick=ev=>{if(ev.target.classList.contains('mk'))return;const r=tl.getBoundingClientRect();gotoFrame(Math.round((ev.clientX-r.left)/r.width*(N-1)))};
}
let _gl=0;
function gotoFrameLite(f){if(_gl)return;_gl=1;gotoFrame(f).then(()=>{_gl=0})}
function applyPhases(){
  const c=cur;
  const R=gaRemeasure(c.ana.S,Object.assign({},c.ana.R.phases),c.opt,c.opt.tol);
  R.phases=Object.assign({},R.phases);
  c.ana.R=R;c.item.R=trimR(R);c.item.impactT=c.frames[R.phases.P7].t;
  keyframes(c).then(k=>{c.thumbs=k;c.item.thumbs=k});
  const el=document.getElementById('ga-res');if(el)el.innerHTML=resultHTML(c.item,true);
  buildTl();drawFrame();
}
function initResult(){
  const c=cur;if(!c||!c.ana){show('home');return}
  const cv=document.getElementById('ga-cv'),sc=Math.min(1,720/c.W);cv.width=Math.round(c.W*sc);cv.height=Math.round(c.H*sc);cv.style.aspectRatio=cv.width+'/'+cv.height;
  buildTl();gotoFrame(st.idx);
  const dr=document.getElementById('ga-dbgr');if(dr)dr.oninput=()=>gotoFrame(+dr.value);
}
function play(on){
  const c=cur;
  st.playing=on;const b=document.getElementById('ga-play');if(b)b.textContent=on?'❚❚ Pause':'▶ Afspil';
  if(!on){c.v.pause();if(playTimer){cancelAnimationFrame(playTimer);playTimer=0}st.idx=frameAt(c,c.v.currentTime);drawFrame();return}
  const ph=c.ana.R.phases;
  const start=c.frames[Math.max(0,ph.P1-Math.round(0.3*c.fps/c.step))].t;
  if(c.v.currentTime>=c.frames[Math.min(c.frames.length-1,ph.P10+4)].t||st.idx>=ph.P10)c.v.currentTime=start;
  c.v.playbackRate=st.rate||1;c.v.play().catch(()=>play(false));
  const loop=()=>{
    if(!st.playing)return;
    drawFrame();
    const endT=c.frames[Math.min(c.frames.length-1,ph.P10+Math.round(0.4*c.fps/c.step))].t;
    if(c.v.ended||c.v.currentTime>=endT){play(false);return}
    playTimer=requestAnimationFrame(loop);
  };
  playTimer=requestAnimationFrame(loop);
}
async function saveVideo(){
  const c=cur,cv=document.getElementById('ga-cv'),out=document.getElementById('ga-vst');
  if(!window.MediaRecorder||!cv.captureStream){out.textContent='Denne browser kan ikke optage videoen.';return}
  play(false);out.textContent='Optager… vent til afspilningen er færdig.';
  const stream=cv.captureStream(30);let mime='video/webm;codecs=vp9';if(!MediaRecorder.isTypeSupported(mime))mime='video/webm';
  const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4e6}),parts=[];
  rec.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data)};
  const done=new Promise(r=>{rec.onstop=r});
  const ph=c.ana.R.phases;
  await seek(c.v,c.frames[Math.max(0,ph.P1-Math.round(0.3*c.fps/c.step))].t);
  rec.start();c.v.playbackRate=0.5;st.playing=true;await c.v.play();
  const endT=c.frames[Math.min(c.frames.length-1,ph.P10+Math.round(0.4*c.fps/c.step))].t;
  await new Promise(res=>{const lp=()=>{drawFrame();if(c.v.ended||c.v.currentTime>=endT)res();else requestAnimationFrame(lp)};lp()});
  c.v.pause();st.playing=false;rec.stop();await done;
  const blob=new Blob(parts,{type:'video/webm'}),a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download='svinganalyse-'+host.today()+'.webm';document.body.appendChild(a);a.click();a.remove();
  out.textContent='Videoen er gemt i Overførsler på telefonen (.webm).';
  st.idx=ph.P1;gotoFrame(st.idx);
}
async function saveItem(){
  const c=cur;
  try{
    const it=Object.assign({},c.item);
    if(cfg().keepVideo){it.video=c.file;c.item.video=c.file}
    await dbPut(it);c.saved=true;paint();
  }catch(e){console.error('GA save',e&&e.name,e&&e.message);alert('Kunne ikke gemme analysen: '+((e&&e.message)||e))}
}
async function initCompare(){
  const a=st.A,b=st.B;if(!(a.clip||a.video)||!(b.clip||b.video))return;
  const va=document.getElementById('ga-va'),vb=document.getElementById('ga-vb');
  va.src=URL.createObjectURL(a.clip||a.video);vb.src=URL.createObjectURL(b.clip||b.video);
}
async function syncPlay(){
  const va=document.getElementById('ga-va'),vb=document.getElementById('ga-vb'),a=st.A,b=st.B;
  const pre=1.0;
  const ia=a.clip?(a.clipImpact||1):(a.impactT||1),ib=b.clip?(b.clipImpact||1):(b.impactT||1);
  va.currentTime=Math.max(0,ia-pre);vb.currentTime=Math.max(0,ib-pre);
  await new Promise(r=>setTimeout(r,300));
  va.playbackRate=vb.playbackRate=0.5;va.play();vb.play();
}
/* ---------- events ---------- */
const ACT={
  club(el){cfg().club=el.dataset.v;host.save();paint()},
  view(el){cfg().view=el.dataset.v;host.save();paint()},
  slowmo(el){cfg().slowmo=+el.dataset.v;host.save();paint()},
  guideseen(){cfg().guideSeen=true;host.save();paint()},
  goto(el){show(el.dataset.v)},
  home(){if(st.playing)play(false);cleanup();st.screen='home';st.cmp=null;st.setItems=null;st.setSubs=null;st.setFailed=null;st.setLive=false;st.ret=null;st.fromSet=false;st.shareNote=null;st.setClipErr=null;paint()},
  setn(el){cfg().setN=+el.dataset.v;host.save();paint()},
  setopen(el){const sub=(st.setSubs||[])[+el.dataset.i];if(!sub)return;cur=sub;st.fromSet=true;st.idx=sub.ana.R.phases.P1;st.playing=false;show('result')},
  backset(){if(st.playing)play(false);st.fromSet=false;st.ret=null;show('set')},
  clipov(){st.clipOv=st.clipOv===false;paint()},
  saveset(){saveSet(st.clipOv!==false)},
  discardset(){if(confirm('Kassér hele sættet uden at gemme?'))ACT.home()},
  shareclips(){shareClips(st.setItems||[])},
  shareone(el){const it=st.item&&st.item.id===el.dataset.id?st.item:(listCache||[]).find(x=>x.id===el.dataset.id);if(it)shareClips([it])},
  openset(el){const g=(listCache||[]).filter(x=>x.grp&&x.grp.id===el.dataset.gid).sort((a,b)=>a.grp.i-b.grp.i);if(!g.length)return;st.setItems=g;st.setSubs=null;st.setLive=false;st.setSaved=true;st.setInfo=null;st.setFailed=null;st.ret=null;show('set')},
  async delset(el){if(!confirm('Slet hele sættet?'))return;const g=(listCache||[]).filter(x=>x.grp&&x.grp.id===el.dataset.gid);for(const x of g)await dbDel(x.id);paint()},
  cmpbw(){const SS=gaSetStats(st.setItems||[]);if(SS.best<0||SS.worst<0)return;st.A=SS.used[SS.best];st.B=SS.used[SS.worst];st.ret='set';show('compare')},
  cancel(){if(cur)cur.cancel=true},
  handed(el){cfg().handed=el.dataset.v;host.save();paint()},
  model(el){cfg().model=el.dataset.v;host.save();paint()},
  tog(el){const k=el.dataset.v;cfg()[k]=!cfg()[k];host.save();paint()},
  tolreset(){cfg().tol={};host.save();paint()},
  step(el){play(false);gotoFrame(st.idx+(+el.dataset.v))},
  play(){play(!st.playing)},
  rate(el){st.rate=+el.dataset.v;if(cur&&cur.v)cur.v.playbackRate=st.rate;paint()},
  fl(el){st.fl[el.dataset.v]=!st.fl[el.dataset.v];const k=el.dataset.v;el.classList.toggle('on',st.fl[k]);drawFrame()},
  save(){saveItem()},
  savevid(){saveVideo()},
  async open(el){const it=(listCache||[]).find(x=>x.id===el.dataset.id)||(st.setItems||[]).find(x=>x.id===el.dataset.id);if(it){st.ret=st.screen==='set'?'set':null;st.item=it;show('item')}},
  async del(el){if(confirm('Slet denne analyse?')){await dbDel(el.dataset.id);paint()}},
  cmp(el){st.cmp=st.cmp||[];const id=el.dataset.id,i=st.cmp.indexOf(id);if(i>=0)st.cmp.splice(i,1);else{st.cmp.push(id);if(st.cmp.length>2)st.cmp.shift()}const d=rootEl.querySelector('#ga-dash');if(d)d.innerHTML=dashHTML(listCache)},
  docmp(){st.ret=null;st.A=listCache.find(x=>x.id===st.cmp[0]);st.B=listCache.find(x=>x.id===st.cmp[1]);if(st.A&&st.B)show('compare')},
  syncplay(){syncPlay()}
};
function onClick(e){const el=e.target.closest('[data-ga]');if(el&&rootEl&&rootEl.contains(el)&&ACT[el.dataset.ga])ACT[el.dataset.ga](el)}
function onKey(e){if(e.key==='Enter'&&e.target&&e.target.dataset&&e.target.dataset.gaTr){e.preventDefault();e.target.blur()}}
function onChange(e){
  const t=e.target;if(!rootEl||!rootEl.contains(t))return;
  const cf=cfg();
  if(t.dataset.gaTol){const k=t.dataset.gaTol,d=GA_TOL_DEFAULT[k],v=parseFloat(t.value);if(!d||!isFinite(v))return;const cur2=Object.assign({min:d.min,max:d.max},cf.tol[k]);cur2[t.dataset.w]=v;if(cur2.min>cur2.max){const x=cur2.min;cur2.min=cur2.max;cur2.max=x}cf.tol[k]=cur2;host.save()}
  if(t.dataset.gaCl){const v=parseFloat(t.value);if(isFinite(v)&&v>30&&v<200){cf.clubLen[t.dataset.gaCl]=v;host.save()}}
  if(t.id==='ga-cam'){const v=parseFloat(t.value);if(isFinite(v)&&v>=5&&v<=60){cf.camElev=v;host.save()}}
  if(t.dataset.gaTr){
    const it=st.screen==='item'?st.item:(cur&&cur.item);if(it){
      const v=parseFloat(String(t.value).replace(',','.'));it.tracker=it.tracker||{};
      if(isFinite(v)&&TR_KEYS.includes(t.dataset.gaTr))it.tracker[t.dataset.gaTr]=v;else delete it.tracker[t.dataset.gaTr];
      const d=document.getElementById('ga-trd');if(d)d.textContent=trDerived(it);
      if(st.screen==='item'||(cur&&cur.saved))dbPut(it).catch(()=>{});
    }
  }
  if(t.id==='ga-h'){const v=parseFloat(t.value);if(isFinite(v)&&v>120&&v<230){cf.height=v;host.save()}}
}
let wired=false;
function mount(el,h){
  host=h;rootEl=el;css();
  if(!wired){document.addEventListener('click',onClick);document.addEventListener('change',onChange);document.addEventListener('keydown',onKey);wired=true}
  if(['result','ball'].includes(st.screen)&&!cur)st.screen='home';
  if(st.screen==='set'&&!(st.setItems&&st.setItems.length))st.screen='home';
  paint();
}
/* ---------- backup ---------- */
function stripForExport(it){return{id:it.id,ts:it.ts,date:it.date,club:it.club,view:it.view,handed:it.handed,R:it.R,thumbs:it.thumbs||[],impactT:it.impactT,fps:it.fps,slowmo:it.slowmo,roll:it.roll||null,rollErr:it.rollErr||null,tracker:it.tracker||{},grp:it.grp||null,clipType:it.clip?(it.clipType||null):null,clipImpact:it.clip&&fin(it.clipImpact)?it.clipImpact:null}}
async function exportAll(){try{return (await dbAll()).map(stripForExport)}catch(e){return[]}}
function cleanItem(x){
  const okS=(s,n)=>typeof s==='string'&&s.length<=n;
  if(!x||typeof x!=='object'||!okS(x.id,40)||!fin(x.ts)||!okS(x.club,20)||!['dtl','fo'].includes(x.view))return null;
  if(!Object.values(GA_CLUBS).some(l=>l.includes(x.club)))return null;
  const R=x.R;if(!R||typeof R!=='object'||!Array.isArray(R.metrics)||R.metrics.length>60||!R.score||typeof R.score!=='object'||!R.advice||!okS(R.advice.main,600))return null;
  const th=Array.isArray(x.thumbs)?x.thumbs.filter(t=>t&&okS(t.k,4)&&typeof t.img==='string'&&t.img.indexOf('data:image/jpeg;base64,')===0&&t.img.length<200000).slice(0,4):[];
  const ms=R.metrics.filter(m=>m&&okS(m.id,30)&&okS(m.label,120)&&okS(m.unit,10)&&['ok','warn','na','info'].includes(m.status)&&(m.value===null||fin(m.value))).map(m=>({id:m.id,label:m.label,unit:m.unit,value:m.value,status:m.status,tol:m.tol&&fin(m.tol.min)&&fin(m.tol.max)?{min:m.tol.min,max:m.tol.max}:null,approx:!!m.approx,explain:okS(m.explain,400)?m.explain:''}));
  const out=JSON.parse(JSON.stringify(R));out.metrics=ms;
  return{id:x.id,ts:x.ts,date:okS(x.date,12)?x.date:'',club:x.club,view:x.view,handed:x.handed==='L'?'L':'R',R:out,thumbs:th,impactT:fin(x.impactT)?x.impactT:null,fps:fin(x.fps)?x.fps:null,slowmo:fin(x.slowmo)?x.slowmo:1,roll:x.roll&&fin(x.roll.dev)?{dev:x.roll.dev,side:x.roll.dev>0?'højre':'venstre',kmh:fin(x.roll.kmh)?x.roll.kmh:null,n:fin(x.roll.n)?x.roll.n:0}:null,rollErr:okS(x.rollErr,300)?x.rollErr:null,tracker:cleanTr(x.tracker),clipType:okS(x.clipType,40)?x.clipType:null,clipImpact:fin(x.clipImpact)?x.clipImpact:null,grp:x.grp&&okS(x.grp.id,40)&&fin(x.grp.i)&&fin(x.grp.n)&&x.grp.i>=1&&x.grp.i<=20&&x.grp.n>=1&&x.grp.n<=20?{id:x.grp.id,i:x.grp.i|0,n:x.grp.n|0}:null};
}
function cleanTr(t){const o={};if(t&&typeof t==='object')TR_KEYS.forEach(k=>{if(fin(t[k])&&Math.abs(t[k])<5000)o[k]=t[k]});return o}
const IMP={n:0,invalid:0,dup:0,total:0,added:[]};
async function importAll(arr){
  if(!Array.isArray(arr))return 0;let n=0;IMP.n=0;IMP.invalid=0;IMP.dup=0;IMP.total=arr.length;IMP.added=[];
  const have=new Set((await dbAll()).map(x=>x.id));
  for(const x of arr){const c=cleanItem(x);if(!c){IMP.invalid++;continue}if(have.has(c.id)){IMP.dup++;continue}await dbPut(c);have.add(c.id);IMP.added.push(c.id);n++}
  IMP.n=n;return n;
}
/* ---------- medier (video og klip) til komplet backup ---------- */
async function mediaList(){
  const out=[];(await dbAll()).forEach(x=>{
    if(x.video&&typeof x.video==='object'&&x.video.size)out.push({id:x.id,kind:'video',blob:x.video,type:x.video.type||''});
    if(x.clip&&typeof x.clip==='object'&&x.clip.size)out.push({id:x.id,kind:'clip',blob:x.clip,type:x.clipType||x.clip.type||''});
  });return out;
}
async function putMedia(id,kind,blob,type){
  const all=await dbAll(),it=all.find(x=>x.id===id);if(!it)return false;
  if(kind==='video'){it.video=blob}else if(kind==='clip'){it.clip=blob;if(type)it.clipType=type}else return false;
  await dbPut(it);return true;
}
async function stats(){const a=await dbAll();return{n:a.length,video:a.filter(x=>x.video&&x.video.size).length,clip:a.filter(x=>x.clip&&x.clip.size).length,bytes:a.reduce((t,x)=>t+((x.video&&x.video.size)||0)+((x.clip&&x.clip.size)||0),0)}}
window.GolfAnalyse={mount,exportAll,importAll,importInfo:()=>Object.assign({},IMP),mediaList,putMedia,stats,cleanItem,version:1,_state:()=>({st,cur})};

})();
