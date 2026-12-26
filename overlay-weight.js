/* VHM weight guide — big picture + price + sizes on one card, sizes only, and the answer for a viewer's weight.
   Loaded by overlay.html (draws) and host.html (works out the same answer for the host). If it cannot load, both work as before.
   Every size has its own kg range (gaps and overlaps allowed), and sold-out sizes are marked.
   chart() reads only what is already saved: the code's kg in Live Log, or the shirt size guide. Nothing is guessed. */
(function(global){
'use strict';
const ORDER=['XS','S','M','L','XL','2XL','3XL','4XL','5XL'];
const key=s=>{const i=ORDER.indexOf(s),n=parseFloat(s);return i>=0?i:isNaN(n)?999:100+n};
/* Only a plain kg range counts: 60-70, 60–70 kg, 60kg-70kg. Pounds, cm or any other words are never shown as kg. */
const RANGE=/^\s*(\d+(?:\.\d+)?)\s*(?:kg|គីឡូ)?\s*[-–—~]\s*(\d+(?:\.\d+)?)\s*(?:kg|គីឡូ)?\s*$/i;
/* d = the code on stream, entry = its Live Log record, guides = the shop's size guide, kind = shirt | pants */
function chart(d,entry,guides,kind){
 if(!d||!d.code||(kind!=='shirt'&&kind!=='pants'))return null;
 if(entry===undefined)return null;   // its own kg is still loading: no answer yet, never the shop guide in its place
 const left={};
 if(d.manual&&d.manual.colors)d.manual.colors.forEach(c=>(c.sizes||[]).forEach(z=>{left[String(z).replace(/^!/,'')]=1}));
 else (d.colors||[]).forEach(c=>(c.sizes||[]).forEach(z=>{left[z.z]=(left[z.z]||0)+Math.max(0,Number(z.remain)||0)}));
 const w=(entry&&entry.weights)||{},guide=kind==='shirt'?((guides&&guides.shirt)||{}):{},rows=[],missing=[];
 Object.keys(left).filter(z=>z&&z!=='—').sort((a,b)=>key(a)-key(b)).forEach(z=>{
   const m=String(w[z]||guide[z]||'').match(RANGE);
   if(m&&+m[1]<+m[2])rows.push({name:z,lo:+m[1],hi:+m[2],label:+m[1]+'–'+ +m[2]+' kg',out:!left[z]});
   else if(left[z])missing.push(z)
 });
 return rows.length?{code:d.code,kind:kind==='pants'?'Pants':'Shirt',km:kind==='pants'?'ខោ':'អាវ',rows,missing}:null
}
/* A weight where sizes meet gives all of them. fits = every size for that weight, hits = the ones to offer (in stock, if any), sold = the sold-out ones beside them. */
function lookup(p,kg){
 const all=p.rows.filter(x=>kg!==null&&kg>=x.lo&&kg<=x.hi),stock=all.filter(x=>!x.out),hits=stock.length?stock:all;
 const none=!hits.length,dual=hits.length>1,out=!none&&!stock.length,names=l=>l.map(x=>x.name).join(' / ');
 const sold=out?'':names(all.filter(x=>x.out)),many='ចន្លោះ '+String(hits.length).replace(/\d/g,d=>'០១២៣៤៥៦៧៨៩'[d])+' ទំហំ';
 return {rows:p.rows,hits,fits:all,sold,many,dual,none,out,result:names(hits)||'—',note:none?'ពិនិត្យរង្វាស់':out?'អស់ស្តុក':sold?sold+' អស់ស្តុក':dual?many:hits[0].label}
}
const cap=x=>Math.max(0,Math.min(1,x));
const ease=x=>1-(1-cap(x))**3;
const pine='#0B3B30',berry='#782233',ink='#142f28',pale='#fffaf0',gold='#ffdc93',muted='#50685d',rule='#d7d6c7',light='#d4e7dd',gone='#9aa39b';
/* mode: big | sizes | reply | pair. Drawn with the top right corner at 0,0. */
function paint(g,mode,t,p,kg,other,more={}){
 const ans=lookup(p,kg);
 const phase=(s,d=.4)=>cap((t-s)/d),go=(s,d=.4)=>ease((t-s)/d);
 const pop=s=>{const u=phase(s,.52);return u<.52?.78+.298*ease(u/.52):1.078-.078*ease((u-.52)/.48)};
 const layer=(x,y,alpha,fn,k=1)=>{if(alpha<=0||k<=0)return;g.save();g.translate(x,y);g.scale(k,k);g.globalAlpha*=cap(alpha);fn();g.restore()};
 const shadow=fn=>{g.save();g.shadowColor='#24170740';g.shadowBlur=18;g.shadowOffsetY=8;fn();g.restore()};
 function rect(x,y,w,h,c,r=0){g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill()}
 function dot(x,y,r,c){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill()}
 function line(x1,y1,x2,y2,c,w=2,dash=[]){g.save();g.beginPath();g.strokeStyle=c;g.lineWidth=w;g.setLineDash(dash);g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.restore()}
 function label(str,x,y,sz,col,max=990,align='left',weight=700){
   str=String(str);const km=/[\u1780-\u17ff]/.test(str);
   const family=km?'VHXKhmer, "Noto Sans Khmer", "Khmer Sangam MN", sans-serif':'"Helvetica Neue",Arial,sans-serif';
   const font=px=>(km?700:weight)+' '+px+'px '+family;
   g.save();g.textAlign=align;g.textBaseline='alphabetic';g.font=font(sz);
   let box=g.measureText(str);
   if(box.width>max){g.font=font(sz*max/box.width);box=g.measureText(str)}
   g.fillStyle=col;g.fillText(str,x,y+(box.actualBoundingBoxAscent-box.actualBoundingBoxDescent)/2);g.restore()
 }
 const mid=(s,x,y,px,col,w,wt)=>label(s,x,y,px,col,w,'center',wt),right=(s,x,y,px,col,w,wt)=>label(s,x,y,px,col,w,'right',wt);
 function garment(item,x,y,size,c){
   const shape=item.kind==='Pants'?'M9 3H35L39 41H26L22 16L18 41H5ZM9 9H35M22 9V14M14 10L9 16M30 10L35 16':'M15 5C17 11 27 11 29 5L41 12L36 22L31 19V39H13V19L8 22L3 12ZM15 5L19 16L22 12L25 16L29 5M22 12V22';
   layer(x,y,1,()=>{g.strokeStyle=c;g.lineWidth=2.6;g.stroke(new Path2D(shape))},size/44)
 }
 const foot=(item,w,y)=>{if(item.kind==='Pants'){rect(0,y,w,57,pine,[0,0,19,19]);mid('ពិនិត្យចង្កេះផង',w/2,y+28,29,pale,w-38)}};
 const open=(w,fn)=>{const a=go(0,.4);layer(-w+31*(1-a),-8*(1-a),phase(0,.19),fn)};
 // All sizes of one code. With a weight, its row turns dark and the answer drops in below.
 function sizes(){
   const n=ans.rows.length,w=369,rh=n>5?61:72,h=99+rh*n+14,bottom=p.kind==='Pants'?57:0;
   open(w,()=>{
     shadow(()=>rect(0,0,w,h+bottom,pale,19));rect(0,0,w,86,pine,[19,19,0,0]);
     label(p.code,21,43,48,pale,152,'left',800);right('ទម្ងន់ណែនាំ',w-21,43,29,gold,159);
     const pickAt=.25+n*.16+.16;
     ans.rows.forEach((row,i)=>{
       const seen=go(.17+.16*i,.37),y=98+i*rh,hit=ans.fits.includes(row)?go(pickAt,.38):0,lit=hit>.48;
       layer(0,11*(1-seen),seen,()=>{
         if(i)line(26,y-1,w-26,y-1,rule,1.75);
         if(hit)layer(0,0,hit,()=>{rect(10,y+2,w-20,rh-5,row.out?muted:pine,11);rect(18,y+15,6,rh-31,gold,3)});
         mid(row.name,70,y+rh/2-1,43,lit?gold:row.out?gone:ink,94,800);
         line(122,y+15,122,y+rh-15,lit?'#48816f':rule,2);
         if(row.out)right('អស់ស្តុក',w-29,y+rh/2,32,lit?pale:gone,202);
         else right(row.label,w-29,y+rh/2,38,lit?pale:ink,202)
       })
     });
     foot(p,w,h);
     if(kg===null)return;
     const when=pickAt+.07,a=go(when);
     layer(w,h+bottom+15-10*(1-a),a,()=>{
       rect(-w,0,w,83,berry,16);label(kg+' kg',-w+20,42,40,pale,130,'left',800);
       if(ans.none||ans.out){right(ans.out?ans.result+' '+ans.note:ans.note,-18,42,31,pale,198);return}
       const arrow=go(when+.16,.28);line(-207,42,-207+38*arrow,42,gold,4);
       if(arrow>.9){line(-180,31,-169,42,gold,4);line(-180,53,-169,42,gold,4)}
       layer(-86,41,go(when+.32,.24),()=>mid(ans.result,0,0,50,pale,137,800),pop(when+.32))
     })
   })
 }
 // Big picture, price and every size on one card. An answer is added to it; the picture never leaves (more.still).
 function big(){
   const w=406,n=ans.rows.length,rh=n>6?46:54,b=more.still?9:t,at=more.still?0:.75,im=more.im,pants=p.kind==='Pants',low=pants?57:0;
   const v=(s,d=.4)=>ease((b-s)/d),list=n*rh+16,ph=im?Math.max(240,Math.min(424,more.room-84-92-list-low-98)):0,H=84+ph+92+list,a=v(0);
   layer(-w+31*(1-a),0,cap(b/.19),()=>{
     shadow(()=>rect(0,0,w,H+low,pale,22));rect(0,0,w,84,berry,[22,22,0,0]);
     label(more.label||p.km,24,42,38,pale,170);right(p.code,382,42,46,pale,220,800);
     if(im){
       const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height,q=v(.2,.45),k=Math.max(w/iw,ph/ih)*(1.06-.06*q);
       g.save();g.globalAlpha*=q;g.beginPath();g.rect(0,84,w,ph);g.clip();g.drawImage(im,(iw-w/k)/2,(ih-ph/k)/2,w/k,ph/k,0,84,w,ph);g.restore()
     }
     layer(0,84+ph,v(.45),()=>{rect(0,0,w,92,pine);mid(more.price,w/2,46,70,gold,350,800)});
     ans.rows.forEach((row,i)=>{
       const seen=v(.6+.09*i,.34),y=84+ph+92+8+i*rh,hit=ans.fits.includes(row)?go(at+.1,.35):0,lit=hit>.48;
       layer(0,9*(1-seen),seen,()=>{
         if(i)line(24,y,w-24,y,rule,1.75);
         if(hit)layer(0,0,hit,()=>{rect(10,y+2,w-20,rh-4,row.out?muted:berry,11)});
         mid(row.name,76,y+rh/2,rh-15,lit?gold:row.out?gone:ink,96,800);
         if(row.out)right('អស់ស្តុក',w-30,y+rh/2,rh-24,lit?pale:gone,220);else right(row.label,w-30,y+rh/2,rh-18,lit?pale:ink,220)
       })
     });
     foot(p,w,H);
     if(kg===null)return;
     const r=go(at);
     layer(0,H+low+15-10*(1-r),r,()=>{
       shadow(()=>rect(0,0,w,83,berry,16));label(kg+' kg',20,42,42,pale,140,'left',800);
       if(ans.none||ans.out){right(ans.out?ans.result+' '+ans.note:ans.note,w-20,42,32,pale,215);return}
       line(172,42,210,42,gold,4);line(199,31,210,42,gold,4);line(199,53,210,42,gold,4);
       layer(312,41,go(at+.2,.24),()=>mid(ans.result,0,0,54,gold,146,800),pop(at+.2))
     })
   })
 }
 // One viewer's weight, then the size.
 function reply(){
   const w=340,pants=p.kind==='Pants';
   open(w,()=>{
     shadow(()=>rect(0,0,w,84,pine,18));label(p.code,22,42,50,pale,w-100,'left',800);garment(p,w-67,20,44,gold);
     const q=go(.28,.37);
     layer(0,101+14*(1-q),q,()=>{
       shadow(()=>{rect(0,0,278,89,pale,40);g.fillStyle=pale;g.fill(new Path2D('M27 62 Q24 86 5 95 Q43 99 63 73 Z'))});
       dot(45,44,29,'#ecdace');dot(45,37,9,berry);g.fillStyle=berry;g.fill(new Path2D('M29 58 C30 43 60 43 61 58 Q45 67 29 58 Z'));
       mid(kg+' kg ?',169,45,49,berry,182,800)
     },.95+.05*q);
     const u=go(.86,.44);
     layer(0,210-22*(1-u),u,()=>{
       shadow(()=>rect(0,0,w,pants?356:299,pale,20));rect(0,0,w,206,ans.out?muted:berry,[20,20,0,0]);
       mid(ans.none?'ទម្ងន់ក្រៅតារាង':ans.dual?ans.many:'ទំហំណែនាំ',170,40,33,pale,w-32);
       layer(170,132,go(1.13,.2),()=>mid(ans.result,0,0,132,ans.out?light:gold,286,800),pop(1.13));
       line(18,206,322,206,'#dac9a9',3,[6,8]);
       layer(170,252,go(1.46),()=>mid(ans.dual&&!ans.out&&!ans.sold?'ពិនិត្យរង្វាស់':ans.note,0,0,43,ink,294));
       foot(p,w,299)
     })
   })
 }
 // One weight, two codes, each with its own chart.
 function pair(){
   const w=389;open(w,()=>{
     shadow(()=>rect(0,0,w,97,pine,18));label('ទម្ងន់',24,48,36,pale,126);right(kg+' kg',w-25,48,59,gold,197,800);
     [p,other].forEach((item,i)=>{
       const r=lookup(item,kg),q=.34+i*.88,v=go(q),c=i?berry:pine;
       layer(38*(1-v),113+179*i,v,()=>{
         shadow(()=>rect(0,0,w,164,pale,19));garment(item,22,18,37,c);label(item.km,68,36,28,c,133);
         label(item.code,21,83,46,ink,190,'left',800);label(r.note,22,132,31,muted,190);
         layer(303,82,go(q+.37,.32),()=>{rect(-73,-65,146,130,r.out?muted:c,16);mid(r.result,0,1,73,pale,124,800)},pop(q+.37))
       })
     });
     if(p.kind==='Pants'||other.kind==='Pants')layer(0,472,go(2.01),()=>{rect(0,0,w,57,pine,13);mid('ពិនិត្យចង្កេះផង',w/2,28,29,pale,w-36)})
   })
 }
 g.save();g.lineCap='round';g.lineJoin='round';({big,sizes,reply,pair})[mode]();g.restore()
}
global.VHWeight={chart,lookup,paint,modes:{big:1,sizes:1,reply:1,pair:1}};
})(typeof window!=='undefined'?window:globalThis);
