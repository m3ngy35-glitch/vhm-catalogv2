/* VHM big cards — "Outfit total" and "One code, big picture" on the stream overlay.
   Loaded by overlay.html. If this file cannot load, the usual cards keep working as before.
   With overlay-weight.js: also the big picture with sizes and the weight answers.
   Shown only when the host screen asks (kv/live_overlay_show). Goes back to the usual cards by itself after 10 seconds.
   Pictures come from the shop's own Vrich, by the picture number sent with each code. Reads only, writes nothing. */
(function(global){
 'use strict';
 const money=n=>(n/100).toFixed(2)+'$';
 const P='#0a392f',D='#142e28',B='#71212c',W='#fffaf0',A='#ffdc92',I='#19362c',G='#d1b06d',L='#dcd8c9';
 const cap=v=>Math.min(1,Math.max(0,v)), progress=(t,start,d)=>cap((t-start)/d);
 const ease=p=>1-(1-p)**3;
 function paint(g,mode,t,data,selected){
   const v=(s,d=.38)=>ease(progress(t,s,d)), mm=money;
   const line=(a,b,x,y,c,width=3,dash=[])=>{
     g.save();g.setLineDash(dash);g.beginPath();g.moveTo(a,b);g.lineTo(x,y);g.strokeStyle=c;g.lineWidth=width;g.stroke();g.restore()
   };
   function path(d,fill,stroke,sw=2){
     const q=new Path2D(d);
     if(fill){g.fillStyle=fill;g.fill(q)}if(stroke){g.strokeStyle=stroke;g.lineWidth=sw;g.stroke(q)}
     return q
   }
   function rect(x,y,w,h,c,r=0){g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill()}
   function dot(x,y,r,c){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill()}
   function cast(f){g.save();g.shadowColor='rgba(25,17,8,.27)';g.shadowOffsetY=9;g.shadowBlur=18;f();g.restore()}
   function text(s,x,y,px,color,max=999,align='left',weight=700){
     s=String(s);const km=/[\u1780-\u17FF]/.test(s);
     g.save();g.textAlign=align;g.textBaseline='alphabetic';
     const family=km?'VHXKhmer, "Noto Sans Khmer", "Khmer Sangam MN", sans-serif':'"Helvetica Neue", Arial, sans-serif';
     g.font=weight+' '+px+'px '+family;
     let m=g.measureText(s);
     if(m.width>max){g.font=weight+' '+(px*max/m.width)+'px '+family;m=g.measureText(s)}
     g.fillStyle=color;g.fillText(s,x,y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);g.restore();
   }
   function mid(s,x,y,size,c,max,w){text(s,x,y,size,c,max,'center',w)}
   function right(s,x,y,size,c,max,w){text(s,x,y,size,c,max,'right',w)}
   function move(x,y,fn,k=1,alpha=1,rot=0){
     if(alpha<=0||k<=0)return;
     g.save();g.translate(x,y);g.scale(k,k);g.rotate(rot);g.globalAlpha*=cap(alpha);fn();g.restore()
   }
   function bump(s,x,y,font,color,max,start){
     let p=progress(t,start,.48);if(!p)return;
     let k=p<.43?.78+.31*ease(p/.43):1+.09*(1-ease((p-.43)/.57));
     move(x,y+12*(1-ease(p)),()=>mid(s,0,0,font,color,max,800),k,p*5)
   }
   // Plain grey drawings, used when Vrich has no picture. Never a coloured garment that could be the wrong one.
   function top(){
     path('M94 13 Q129 18 168 13 L217 31 Q226 35 231 46 L259 102 L222 119 L214 104 L214 239 Q133 246 48 239 L48 104 L40 119 L3 102 L31 46 Q36 34 45 31 Z','#c9cdc3','#7d877e',4);
     path('M93 14 L105 3 H157 L169 14 L131 52 Z','#7d877e','#7d877e',2);
     path('M45 32 Q60 54 48 104 L49 204 M217 32 Q202 54 214 104 L213 204',null,'#7d877e',3)
   }
   function trousers(){
     path('M28 5 Q95 13 162 5 L172 84 L185 336 L118 341 L95 116 L72 341 L5 336 L18 84 Z','#c9cdc3','#7d877e',4);
     path('M25 27 Q95 34 165 27',null,'#7d877e',3)
   }

   // Fill a rounded box with the picture. zoom and focus trim the code sticker Vrich photos carry top right.
   function photo(im,x,y,w,h,r,zoom=1,fx=.5,fy=.5){
     const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height,k=Math.max(w/iw,h/ih)*zoom,sw=w/k,sh=h/k;
     g.save();g.beginPath();g.roundRect(x,y,w,h,r);g.clip();
     g.drawImage(im,(iw-sw)*fx,(ih-sh)*fy,sw,sh,x,y,w,h);g.restore();
     g.save();g.beginPath();g.roundRect(x+1,y+1,w-2,h-2,r);g.strokeStyle='#0a392f33';g.lineWidth=2;g.stroke();g.restore()
   }
   const pics=data.pics||{};
   function garment(which,x,y,w,h,r,zoom,fx,fy){
     if(pics[which])return photo(pics[which],x,y,w,h,r,zoom,fx,fy);
     rect(x,y,w,h,'#eceade',r);
     const [dw,dh]=which==='top'?[262,246]:[190,346],k=Math.min(w*.8/dw,h*.8/dh);
     move(x+(w-dw*k)/2,y+(h-dh*k)/2,()=>which==='top'?top():trousers(),k)
   }
   function bill(){
     // Each amount enters with its own item. The result is never counted through false prices.
     const X=562,Y=286,R=204;
     function row(index,which,code,price){
        const p=v(.08+index*.72,.40);
        move(X+38*(1-p),Y+index*R,()=>{
          cast(()=>rect(0,0,406,R,W,index?0:[23,23,0,0]));
          garment(which,12,12,150,180,12,1.16,.4,.8);
          text(index?'ខោ':'អាវ',180,50,34,P,70);
          right(code,388,50,40,D,140,800);
          right(mm(price),388,132,70,B,208,800);
        },1,p)
     }
     row(0,'top',data.top,data.shirt);row(1,'bottom',data.bottom,data.pants);
     const a=v(.68,.35);
     move(X,Y+R,()=>{
       line(180,0,388,0,'#adab95',2.5,[8,8]);
       move(87,0,()=>{dot(0,0,23,W);dot(0,0,20,P);line(-10,0,10,0,W,4);line(0,-10,0,10,W,4)},.8+.2*a)
     },1,a);
     const b=v(1.49,.34);
     move(X,Y+2*R-22*(1-b),()=>{
       cast(()=>path('M0 0 H406 V158 Q406 181 383 181 H23 Q0 181 0 158 Z',P));
       line(20,0,386,0,G,3,[9,7]);
       mid('សរុប ២ មុខ',203,45,38,W,330);
       bump(mm(data.shirt+data.pants),203,118,84,A,330,1.68)
     },1,b);
   }
   function one(){
     const low=selected==='bottom',code=low?data.bottom:data.top,price=low?data.pants:data.shirt,p=v(.04);
     move(562+35*(1-p),286,()=>{
       cast(()=>rect(0,0,406,634,W,22));
       rect(0,0,406,84,B,[22,22,0,0]);
       text(data.label||(low?'ខោ':'អាវ'),24,42,38,W,170);right(code,382,42,46,W,220,800);
       const q=v(.2,.45);
       g.save();g.beginPath();g.rect(0,84,406,424);g.clip();
       move(203,296,()=>{const s=low?'bottom':'top';
         // Not a shirt, pants or set and no picture: show the code large instead of a wrong drawing.
         if(!pics[s]&&data.label&&!/^(អាវ|ខោ|ឈុត)/.test(data.label)){rect(-203,-212,406,424,'#eceade');mid(code,0,0,96,D,340,800)}
         else garment(s,-203,-212,406,424,0,1,.5,.5)},1.06-.06*q,q);g.restore();
       const w=v(.75);
       move(0,508+18*(1-w),()=>{rect(0,0,406,126,B,[0,0,21,21]);bump(mm(price),203,64,88,W,350,.95)},1,w);
     },1,p)
   }
   g.save();g.lineCap='round';g.lineJoin='round';
   (mode==='total'?bill:one)();
   g.restore()
 }
 /* ---------- when to show it ---------- */
 const SECS=10000,WAIT=1500,RIGHT=968,TOP=286,PIC='https://vhmen.vrich619.com/product/img/';
 const picId=v=>/^\d{1,12}$/.test(String(v))&&Number(v)>1?String(v):'';   // number 1 is the shop's bank card, never a product
 function create(o){
   const stage=o.stage,col=o.col,state=o.state,slow=matchMedia('(prefers-reduced-motion: reduce)').matches;
   const cv=document.createElement('canvas'),g=cv.getContext('2d');cv.width=1080;cv.height=1920;
   cv.id='vhBig';cv.style.cssText='position:absolute;left:0;top:0;width:540px;height:960px;z-index:50;pointer-events:none;display:none';
   stage.appendChild(cv);
   let next=null,on=null,poll=0,timer=0,beat=0,raf=0,t0=0;
   const slot=id=>state.slots[id];
   const entry=d=>state.entries[String(d.code).toUpperCase()];
   function cents(id){const d=slot(id);if(!d||!d.code)return 0;const e=entry(d);return Math.round((parseFloat(String((e&&e.price)||d.price||'').replace(/[^\d.]/g,''))||0)*100)}
   const ids=n=>Object.keys(n.codes||{});
   // Weight cards (overlay-weight.js). Never for another code, never without a kg chart.
   // It loads by itself and may be late, missing or broken. Then "big" is the usual picture and price, and the others are not shown.
   const MODES={big:1,sizes:1,reply:1,pair:1},weight=n=>MODES[n.mode]===1;let broken=0;
   function chart(n,id){
     const W=global.VHWeight;if(!W||typeof W.chart!=='function'||broken===n.id)return null;
     try{const c=W.chart(slot(id),entry(slot(id)),state.guides,(n.kinds||{})[id]);return c&&Array.isArray(c.rows)&&c.rows.length?c:null}catch(e){console.warn('Weight guide: no sizes for '+id,e);return null}
   }
   const validWeight=n=>ids(n).length===(n.mode==='pair'?2:1)&&(n.kg!=null||n.mode==='sizes'||n.mode==='big')&&(n.mode!=='big'||cents(ids(n)[0])>0)&&
     ids(n).every(id=>{const d=slot(id);return !!d&&String(d.code)===String(n.codes[id])&&(n.mode==='big'||!!chart(n,id))});
   // Never a big card for another code, and never one without a price.
   const valid=n=>weight(n)?validWeight(n):ids(n).length>0&&(n.mode!=='total'||!!(n.codes.shirt&&n.codes.pants))&&(n.mode!=='one'||!!n.codes[n.slot])&&ids(n).every(id=>{const d=slot(id);return !!d&&String(d.code)===String(n.codes[id])&&cents(id)>0});

   /* pictures: fetched as soon as a code is on stream, so they are ready before anybody asks */
   const pics={};
   function fetchPic(id,again){
     const p=pics[id];if(p&&!(again&&p.state==='bad'))return p;
     const im=new Image(),r=pics[id]={im,state:'wait'};im.crossOrigin='anonymous';im.referrerPolicy='no-referrer';
     im.onload=()=>{r.state='ok'};im.onerror=()=>{r.state='bad'};im.src=PIC+id;return r
   }
   const wanted=id=>{const d=slot(id);return d&&d.img?picId(d.img):''};
   function preload(){['shirt','pants','hand','hand2'].forEach(id=>{const p=wanted(id);if(p)fetchPic(p)})}

   function show(n,first){
     // Page just opened: an old request is over. Only one that was kept on comes back.
     if(first&&n&&!n.keep)return;
     if(!n||!n.mode){next=null;clearInterval(poll);end();return}
     if(on&&on.n.id===n.id){on.n=n;hold();return}
     if(next&&next.id===n.id){next=n;return}
     next=n;clearInterval(poll);const from=performance.now();
     ids(n).forEach(id=>{const p=wanted(id);if(p)fetchPic(p,true)});
     document.fonts.load('700 40px "Noto Sans Khmer"','អាវ').catch(()=>{});
     const look=()=>{
       if(!next){clearInterval(poll);return}
       const late=performance.now()-from>WAIT;
       const known=ids(next).every(id=>slot(id)&&entry(slot(id))!==undefined);
       const sized=!weight(next)||ids(next).every(id=>!!chart(next,id));   // give the kg a moment to arrive
       const loaded=ids(next).every(id=>{const p=wanted(id);return !p||slot(id).noImg||fetchPic(p).state!=='wait'});
       if(!late&&!(known&&loaded&&sized&&valid(next)))return;
       clearInterval(poll);const n2=next;next=null;
       if(valid(n2))begin(n2);else end()
     };
     poll=setInterval(look,50);look()
   }
   function begin(n){
     // The pictures that are ready now are the ones used. A slow one never swaps in later.
     const ok={};ids(n).forEach(id=>{const p=wanted(id);if(p&&fetchPic(p).state==='ok')ok[id]=p});
     // The same picture is already up: it stays, only the answer moves.
     const still=!!on&&on.n.mode==='big'&&n.mode==='big'&&on.n.slot===n.slot&&on.n.codes[n.slot]===n.codes[n.slot];
     on={n,ok,still};t0=performance.now();cv.style.display='block';hold();
     clearInterval(beat);beat=setInterval(()=>{place();draw()},400);   // follows the game card if its size changes
     place();draw()
   }
   function hold(){clearTimeout(timer);if(!on.n.keep)timer=setTimeout(end,SECS)}
   function end(){
     clearTimeout(timer);clearInterval(beat);cancelAnimationFrame(raf);on=null;
     g.clearRect(0,0,1080,1920);cv.style.display='none';place()
   }
   /* hide the usual product cards, keep the game card */
   function game(){
     const boxes=[...stage.querySelectorAll('.anchor')];
     boxes.forEach(b=>b.classList.toggle('vh-game',!!b.querySelector('.vhx-promo')));
     if(!stage.classList.contains('christmas'))return col.querySelector('.card[data-promo]');
     const b=boxes.filter(x=>x.classList.contains('vh-game')).pop();return b?b.querySelector('.vhx-card'):null
   }
   function place(){stage.classList.toggle('vh-big',!!on);return game()}
   function bigTop(){
     const e=game();if(!e)return TOP;
     const s=stage.getBoundingClientRect(),k=1080/(s.width||1080);
     return Math.max(TOP,(e.getBoundingClientRect().bottom-s.top)*k+16)
   }
   const pic=id=>{const d=slot(id),p=wanted(id);return p&&!d.noImg&&on.ok[id]===p?pics[p].im:null};
   /* A drawing error must never leave the live empty: first without the sizes, then back to the usual cards. */
   function draw(){
     try{drawNow()}catch(e){
       console.warn('Big card problem',e);cv.width=1080;if(!on)return;
       if(weight(on.n)&&on.n.mode==='big'&&broken!==on.n.id){broken=on.n.id;draw()}else end()
     }
   }
   function drawNow(){
     cancelAnimationFrame(raf);if(!on)return;
     const n=on.n,t=slow?4:Math.min(4,(performance.now()-t0)/1000),k=Math.max(.8,Math.min(1.1,(Number(state.settings.textSize)||20)/20));
     const top=bigTop();
     g.clearRect(0,0,1080,1920);g.save();g.translate(RIGHT,top);g.scale(k,k);
     const c=weight(n)?ids(n).map(id=>chart(n,id)):[];
     if(weight(n)&&n.mode!=='big'&&!c.every(Boolean)){g.restore();end();return}
     if(c.length&&c.every(Boolean)){
       global.VHWeight.paint(g,n.mode,t,c[0],n.kg==null?null:n.kg,c[1],n.mode==='big'?{im:pic(n.slot),price:money(cents(n.slot)),label:n.label,still:on.still,room:(1360-top)/k}:{});
       g.restore();if(t<4)raf=requestAnimationFrame(draw);return
     }
     g.translate(-RIGHT,-TOP);
     if(n.mode==='total')paint(g,'total',t,{top:slot('shirt').code,bottom:slot('pants').code,shirt:cents('shirt'),pants:cents('pants'),pics:{top:pic('shirt'),bottom:pic('pants')}});
     else{const s=n.slot,c=cents(s),im=pic(s),code=slot(s).code;paint(g,'one',t,{top:code,bottom:code,shirt:c,pants:c,label:n.label,pics:{top:im,bottom:im}},/^ខោ/.test(n.label||'')?'bottom':'top')}
     g.restore();if(t<4)raf=requestAnimationFrame(draw)
   }
   /* any change of code, price, picture or look */
   function changed(){
     preload();
     if(!on){place();return}
     if(!valid(on.n)){end();return}
     place();draw()
   }
   preload();
   return {show,changed}
 }
 global.VHMBigOverlay={create,paint};
})(window);
