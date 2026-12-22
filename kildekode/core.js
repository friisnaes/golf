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
if(typeof module!=='undefined')module.exports={gaSegment,gaSetStats,GA_IDX,GA_TOL_DEFAULT,GA_WEIGHTS,GA_CLUBS,GA_CLUBLEN,gaAnalyse,gaRemeasure,gaPrepare,gaSwingPhases,gaPuttPhases,gaClubClass,gaScale,gaOneEuro,gaSide,gaScore,gaAdvice};
