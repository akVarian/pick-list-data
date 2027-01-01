/* Buy List: finds cheap TCGplayer listings for tournament playables you are low on.
   Runs from a bookmark. On tcgtracking.com it finds the gaps; on tcgplayer.com it finds the deals.
   Nothing from your inventory is saved to GitHub or to TCGplayer storage. */
(function(){
if(window.__byl){window.__byl.show();return}
var TT='https://tcgtracking.com',TP='https://www.tcgplayer.com';
var GAMES={pokemon:['Pokémon',3,'pokemon'],onepiece:['One Piece',68,'op'],lorcana:['Lorcana',71,'lorcana'],riftbound:['Riftbound',89,'riftbound']};
var DEF={games:['pokemon','onepiece','lorcana','riftbound'],decks:25,pct:25,base:8,cap:50,scan:60,floor:.35,keep:78,tax:6,margin:30,perDay:3,rating:98,mass:40,each:.5,margin2:15,every:0};
var onTP=/(^|\.)tcgplayer\.com$/.test(location.hostname);
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return'&#'+c.charCodeAt(0)+';'})};
var money=function(n){return(n<0?'-':'')+'$'+Math.abs(Number(n)).toFixed(2)};
var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})};

/* ---------- shell ---------- */
var host=document.createElement('div');host.id='byl-host';
host.style.cssText='position:fixed;inset:0;z-index:2147483000';
var root=host.attachShadow({mode:'open'});
root.innerHTML='<style>'+
'*{box-sizing:border-box}:host{all:initial}.w{position:absolute;inset:0;background:#f4f5f7;color:#17191c;font:15px/1.4 system-ui,sans-serif;overflow:auto;overscroll-behavior:contain}'+
'.hd{position:sticky;top:0;z-index:2;background:#17191c;color:#fff;display:flex;gap:10px;align-items:center;padding:10px 14px;flex-wrap:wrap}.hd b{font-size:17px;margin-right:auto}'+
'button,a.btn{font:600 14px system-ui,sans-serif;border:0;border-radius:8px;padding:9px 13px;background:#e3e5e9;color:#17191c;cursor:pointer;text-decoration:none;display:inline-block}button:disabled{opacity:.5;cursor:default}'+
'.go,a.btn.go{background:#0b7a43;color:#fff}button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #4b8dff;outline-offset:2px}'+
'.in{max-width:900px;margin:0 auto;padding:14px}.st{margin:0 0 12px;color:#4a4f57}.err{color:#b3261e;font-weight:600}'+
'.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.chip{background:#fff;border:1px solid #c9cdd4}.chip.on{background:#17191c;color:#fff;border-color:#17191c}'+
'.card{background:#fff;border:1px solid #dcdfe4;border-radius:12px;padding:12px;margin:0 0 12px}.card h3{margin:0 0 2px;font-size:16px}.sub{color:#5a6069;font-size:13px}'+
'.pf{color:#0b7a43;font-weight:700}.row{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid #eceef1}.row img{width:44px;height:61px;object-fit:cover;border-radius:4px;background:#eceef1;flex:none}.row .t{flex:1;min-width:0}'+
'.tag{display:inline-block;background:#ffe2a8;color:#5c3b00;border-radius:5px;padding:1px 6px;font-size:12px;font-weight:700}h2{font-size:17px;margin:18px 0 8px}'+
'details{background:#fff;border:1px solid #dcdfe4;border-radius:12px;padding:10px 12px;margin:0 0 12px}summary{cursor:pointer;font-weight:600}.set{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-top:10px}.set label{font-size:13px;display:block}.set input,.set select{display:block;width:100%;font:15px system-ui;padding:7px;margin-top:3px;border:1px solid #b9bec7;border-radius:7px;background:#fff;color:#17191c}'+
'</style><div class="w"><div class="hd"><b>Buy List</b><span id="acts" style="display:flex;gap:8px;flex-wrap:wrap"></span><button id="x">Close</button></div><div class="in" id="in"></div></div>';
document.body.appendChild(host);
var $=function(s){return root.querySelector(s)};
$('#x').onclick=function(){host.style.display='none'};
window.__byl={show:function(){host.style.display=''}};
/* keep the page's own shortcuts from firing while typing here */
['keydown','keyup','keypress'].forEach(function(t){host.addEventListener(t,function(e){e.stopPropagation();if(t==='keydown'&&e.key==='Escape')$('#x').click()})});

/* ---------- step 1: gaps (tcgtracking.com) ---------- */
var L=function(t){return String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\(.*?\)|\[.*?\]/g,'').replace(/[^a-z0-9]+/g,' ').trim()};
var base=function(t){return String(t||'').replace(/\s*-\s*(OP|EB|ST|P|PRB)\d*-\d+/,'').replace(/\s*-\s*[A-Z]*\d+\/[A-Z]*\d+.*$/,'')};
var ALT=/Alternate Art|Manga|\(Gold\)|Parallel|\(SP\)|Treasure|Wanted|Textured|Full Art|Signature|Pre-Release|Jolly Roger|Double Pack|Special Set|Reprint|Serial|Enchanted|Iconic|Showcase|Staff|Championship|Prize Pack|Code Card|\(.*Jumbo|Oversized|Overnumbered/i;
var ALTR=/Special Illustration|Hyper|Ultra Rare|Illustration Rare|Enchanted|Iconic|Showcase|Promo/i;
var SKIP=/^N:(basic )?(grass|fire|water|lightning|psychic|fighting|darkness|metal) energy$|^N:(body|calm|chaos|fury|mind|order) rune$/;
var J=async function(u){var r=await fetch(u,{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);return r.json()};

async function gaps(game,o,say){
 var G=GAMES[game],d=await J('https://raw.githubusercontent.com/enzikami2/pick-list-data/main/data/'+G[2]+'.json');
 var cnt={},ag={},play={};
 (d.use||Object.keys(d.tours)).forEach(function(k){var t=d.tours[k];if(!t)return;
  for(var x in t.decks)cnt[x]=(cnt[x]||0)+t.decks[x];
  for(var y in t.agg||{}){var s=ag[y]=ag[y]||{n:0,c:{}};s.n+=t.agg[y].n;for(var c in t.agg[y].c)s.c[c]=(s.c[c]||0)+t.agg[y].c[c]}});
 var top=Object.keys(cnt).filter(function(x){return x!=='other'}).sort(function(a,b){return cnt[b]-cnt[a]}).slice(0,o.decks);
 var tot=top.reduce(function(s,x){return s+cnt[x]},0);
 var by=function(k){return(d.nm&&d.nm[k])||k.indexOf('n:')===0?'N:'+L(d.names[k]):k};
 top.forEach(function(x){var s=ag[x];if(!s||s.n<3)return;var seen={};
  for(var c in s.c){var k=by(c);seen[k]=Math.min(1,(seen[k]||0)+s.c[c]/s.n)}
  for(var q in seen){if(seen[q]*100<o.pct||SKIP.test(q))continue;var p=play[q]=play[q]||{name:'',meta:0,qty:0,s90:0,pids:{}};p.meta+=seen[q]*cnt[x]/tot*100}});
 for(var c in d.names){var k0=by(c);if(play[k0]&&!play[k0].name)play[k0].name=d.names[c]}
 var key=function(ab,no,nm){var n='N:'+L(base(nm));if(play[n])return n;var m=String(no||'').match(/\d+/),k=game==='pokemon'?String(ab).toUpperCase()+'-'+(m?+m[0]:''):String(no||'').toUpperCase();return play[k]?k:null};
 var inv=0,hot={};
 for(var p=1;p<200;p++){say(G[0]+': reading your inventory…');
  var j=await J('/dash/controllers/ajax/inventory-bulkinsight.php?action=market_research&game_ids='+G[1]+'&page='+p+'&limit=200');
  (j.items||[]).forEach(function(t){inv++;var k=key(t.set_abbr,t.ext_number,t.product_name);
   if(!k&&t.product_id&&t.ext_number&&+t.market_price){var y=hot[t.product_id]=hot[t.product_id]||{n:base(t.product_name),p:[+t.product_id],m:+t.market_price,q:0,s:0,meta:0,hot:1};y.q+=+t.quantity||0;y.s+=+t.user_sold_90d||0;y.m=Math.min(y.m,+t.market_price)}
   if(!k||ALT.test(t.product_name)||ALTR.test(t.ext_rarity||''))return;play[k].qty+=+t.quantity||0;play[k].s90+=+t.user_sold_90d||0});
  if(!j.pagination||p>=j.pagination.pages)break}
 if(!inv)throw new Error('no inventory came back. Check that you are signed in to TCGTracking');
 var api='https://openapi.tcgtracking.com/v1/'+G[1]+'/sets',now=new Date().toISOString().slice(0,10),ks={};
 Object.keys(d.names).forEach(function(c){if(c.indexOf('n:'))ks[c.split('-')[0].toUpperCase()]=1});
 var use=(await J(api)).sets.filter(function(s){return(!s.published_on||s.published_on<=now)&&(game!=='pokemon'||ks[String(s.abbreviation).toUpperCase()])});
 var i=0,bad=0;
 await Promise.all([0,1,2,3,4,5].map(async function(){while(i<use.length){var s=use[i++];say(G[0]+': matching cards… '+i+' of '+use.length+' sets');
  try{var r=await Promise.all([J(api+'/'+s.id+'/cards'),J(api+'/'+s.id+'/pricing')]);
   (r[0].products||[]).forEach(function(q){var k=key(s.abbreviation,q.number,q.name);if(!k||ALT.test(q.name)||ALTR.test(q.rarity||''))return;
    var m=Object.values((r[1].prices[q.id]||{}).tcg||{}).map(function(v){return v.market}).filter(Boolean);if(m.length)play[k].pids[q.id]=Math.min.apply(null,m)})
  }catch(e){bad++}}}));
 var all=Object.values(play),need=all.filter(function(x){return Object.keys(x.pids).length}).map(function(x){
   var m=Math.min.apply(null,Object.values(x.pids)),b=m>20?2:m>5?4:o.base;
   return{n:x.name,p:Object.entries(x.pids).sort(function(a,b){return a[1]-b[1]}).slice(0,4).map(function(e){return+e[0]}),buy:Math.min(o.cap,Math.max(b,Math.round(x.s90*1.5)))-x.qty,m:m,q:x.qty,s:x.s90,meta:x.meta}})
  .concat(Object.values(hot).filter(function(x){return x.s>=6&&x.q<x.s}).map(function(x){x.buy=Math.min(o.cap,Math.round(x.s*1.5))-x.q;return x}))
  .filter(function(x){return x.buy>=2}).sort(function(a,b){return(b.meta+Math.min(15,b.s/5))-(a.meta+Math.min(15,a.s/5))});
 return{game:game,label:G[0],asof:d.at,playables:all.length,need:need,bad:bad};
}

/* ---------- step 2: deals (tcgplayer.com) ---------- */
async function listings(pid,min,from){
 var r=await fetch('https://mp-search-api.tcgplayer.com/v1/product/'+pid+'/listings',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({filters:{term:{sellerStatus:'Live',channelId:0,language:['English'],condition:['Near Mint']},range:{quantity:{gte:min}},exclude:{channelExclusion:0}},from:from,size:50,sort:{field:'price',order:'asc'},context:{shippingCountry:'US',cart:{}},aggregations:[]})});
 if(!r.ok)throw new Error('HTTP '+r.status);await sleep(120);return(await r.json()).results[0]}

async function deals(g,o,say){
 /* the top cards by demand, plus everything worth $1 or more and every fast seller */
 var N=g.need.filter(function(x,i){return i<o.scan||x.m>=1||x.hot}).slice(0,Math.max(150,o.scan)),jobs=[],S={},photo=[],lines=[],errs=0,c=0,keep=o.keep/100,mm=o.margin/100,m2=o.margin2/100,tx=1+o.tax/100;
 N.forEach(function(x,i){x.p.forEach(function(p){jobs.push([i,p])})});
 await Promise.all([0,1,2,3].map(async function(){while(c<jobs.length&&errs<10){var job=jobs[c++],i=job[0],p=job[1],x=N[i];say(g.label+': checking listings… '+c+' of '+jobs.length);
  try{
   var h=await fetch('https://infinite-api.tcgplayer.com/price/history/'+p+'/detailed?range=month');if(!h.ok)throw new Error('HTTP '+h.status);
   var V={};((await h.json()).result||[]).forEach(function(r){if(r.condition!=='Near Mint'||r.language!=='English')return;var b=(r.buckets||[]).filter(function(k){return+k.marketPrice});if(b.length)V[r.variant]={d:+r.averageDailyQuantitySold,m:+b[0].marketPrice}});
   if(!Object.values(V).some(function(f){return f.d>=o.perDay}))continue;
   var a=await listings(p,1,0),all=a.results;
   if(a.totalResults>50&&x.m<1)for(var k=0;k<2;k++){var m=await listings(p,x.buy>=8?3:2,k*50);all=all.concat(m.results);if(m.totalResults<=(k+1)*50)break}
   if(a.totalResults>50&&x.m<1)all=all.concat((await listings(p,o.mass,0)).results);
   var seen={};all=all.filter(function(l){if(seen[l.listingId]||/^OrionTCG26$/i.test(l.sellerName))return false;return seen[l.listingId]=1});
   Object.keys(V).forEach(function(v){var f=V[v];if(f.d<o.perDay)return;
    var A=all.filter(function(l){return l.printing===v}).sort(function(a,b){return a.price-b.price});if(!A.length)return;
    var std=A.filter(function(l){return l.listingType==='standard'});if(!std.length)return;
    var comp=std[Math.min(4,std.length-1)].price,sell=Math.min(f.m,comp);if(f.m<=1)sell=Math.max(o.floor,sell);
    A.forEach(function(l){var pr=sell*keep-l.price*tx;var g1=pr/(l.price*tx);if(!(pr>=o.each&&g1>=m2)&&!(pr>=.05&&g1>=mm))return;
     var e={i:i,p:p,v:v,price:l.price,q:l.quantity,pr:pr,mg:pr/(l.price*tx),d:f.d,m:f.m,sell:sell,u:l.price<=comp*.8,k:l.sellerKey,sn:l.sellerName,sr:l.sellerRating,sh:l.shippingPrice,sku:l.productConditionId,sid:l.sellerId,over:l.sellerShippingPrice};
     if(l.listingType!=='standard'){photo.push(e);return}
     if(l.sellerRating<o.rating)return;lines.push(e);
     var s=S[e.k]=S[e.k]||{k:e.k,n:e.sn,r:e.sr,ship:0,over:l.sellerShippingPrice,l:[]};s.ship=Math.max(s.ship,e.sh);s.l.push(e)})})
  }catch(e){errs++}}}));
 var rem=N.map(function(x){return x.buy}),out=[];
 function cart(s){var u={},K=[],cost=0,gain=0,q=0;s.l.slice().sort(function(a,b){return b.mg-a.mg}).forEach(function(l){var t=Math.min(l.q,rem[l.i]-(u[l.i]||0));if(t<=0)return;u[l.i]=(u[l.i]||0)+t;cost+=t*l.price;gain+=t*l.pr;q+=t;K.push(Object.assign({},l,{take:t}))});
  var sh=cost>=5?s.over:s.ship;return{s:s,L:K,c:cost,q:q,sh:sh,pf:gain-sh,tax:cost*(tx-1),mg:q?(gain-sh)/(cost*tx+sh):0}}
 function left(){return Object.values(S).filter(function(s){return!out.some(function(b){return b.s===s})}).map(cart).filter(function(b){return b.pf>0}).sort(function(a,b){return b.mg-a.mg})}
 while(out.length<6){var b=left().find(function(b){return b.sh===0&&b.pf>=2});if(!b)break;b.L.forEach(function(l){rem[l.i]-=l.take});out.push(b)}
 /* best buys: real dollars per card, fast sellers first */
 var solo=lines.filter(function(l){return l.pr>=o.each&&l.mg>=m2}).map(function(l){var t=Math.min(l.q,N[l.i].buy),sh=l.over===0&&t*l.price>=5?0:l.sh;return Object.assign({},l,{take:t,ship:sh,net:t*l.pr-sh})}).filter(function(l){return l.net>=1&&l.net/l.take>=o.each/2}).map(function(l){l.score=l.net*Math.log2(1+l.d);return l}).sort(function(a,b){return b.score-a.score}).slice(0,12);
 /* big lots from sellers who ship free over $5, two best per card */
 var per={},mass=lines.filter(function(l){return l.q>=o.mass&&l.over===0&&l.q*l.price>=5}).sort(function(a,b){return(N[b.i].s>0)-(N[a.i].s>0)||N[b.i].meta-N[a.i].meta||b.mg-a.mg}).filter(function(l){per[l.i]=(per[l.i]||0)+1;return per[l.i]<=2}).slice(0,6)
  .map(function(l){return Object.assign({},l,{take:Math.min(l.q,Math.max(o.cap,Math.ceil(5/l.price-1e-9)))})});
 photo=photo.filter(function(l){return l.pr>=1}).sort(function(a,b){return b.pr-a.pr}).slice(0,4);
 return{g:g,N:N,tx:tx-1,baskets:out,solo:solo,mass:mass,photo:photo,errs:errs,stopped:errs>=10,near:left().filter(function(b){return b.sh>0&&b.pf>=1}).slice(0,3)};
}

/* ---------- screens ---------- */
var link=function(p,k){return TP+'/product/'+p+'/x?seller='+encodeURIComponent(k)+'&page=1&Language=English'};
function row(R,l){var x=R.N[l.i];
 return'<div class="row"><img alt="" loading="lazy" src="https://tcgplayer-cdn.tcgplayer.com/product/'+(+l.p)+'_200w.jpg"><div class="t"><b>'+esc(x.n)+'</b>'+(l.v!=='Normal'?' · '+esc(l.v):'')+(l.u?' <span class="tag">Undercut</span>':'')+
 '<div>'+(l.take?l.take+' at ':'')+money(l.price)+' · market '+money(l.m)+'</div><div class="sub">'+Math.round(l.d)+' sold/day · you have '+x.q+' · sell est. '+money(l.sell)+' · margin '+Math.round(l.mg*100)+'%</div></div>'+
 '<a class="btn go" target="_blank" rel="noopener" href="'+esc(link(l.p,l.k))+'">Open</a></div>'}
/* adds one listing to the signed-in user's own cart, the same way the site's Add to Cart button does. Never checks out. */
var cartKey='',busyCart=false,scanning=false;
async function addItem(l){
 if(!cartKey){var u=await fetch('https://mpapi.tcgplayer.com/v2/user',{credentials:'include'});if(!u.ok)throw new Error('could not read your cart');
  cartKey=(((await u.json()).results||[])[0]||{}).cartKey||'';if(!cartKey)throw new Error('no cart found. Sign in to TCGplayer, or add any one card to your cart by hand first')}
 var r=await fetch('https://mpgateway.tcgplayer.com/v1/cart/'+encodeURIComponent(cartKey)+'/item/add',{method:'POST',credentials:'include',headers:{'content-type':'application/json'},body:JSON.stringify({sku:l.sku,customListingKey:null,sellerId:l.sid,channelId:0,requestedQuantity:l.take,price:l.price,isDirect:false,countryCode:'US'})});
 var j=null;try{j=await r.json()}catch(e){}
 if(!r.ok||(j&&j.errors&&j.errors.length))throw new Error((j&&j.errors&&j.errors[0]&&j.errors[0].message)||'HTTP '+r.status)}
async function addAll(btn,list,out){
 if(busyCart)return;busyCart=true;btn.disabled=true;var name=btn.textContent,ok=0,bad=[];
 for(var i=0;i<list.length;i++){var x=list[i];if(x.l.added)continue;btn.textContent='Adding '+(i+1)+' of '+list.length+'…';
  try{await addItem(x.l);x.l.added=1;ok+=x.l.take}catch(e){bad.push(x.n+' ('+e.message+')');if(!cartKey)break}
  await sleep(300)}
 busyCart=false;btn.textContent=bad.length?name:'Added';btn.disabled=!bad.length;
 out.innerHTML=(ok?'<b>'+ok+' cards added.</b> ':'')+(bad.length?'<span class="err">Not added: '+esc(bad.join('; '))+'.</span> ':'')+'<a target="_blank" rel="noopener" href="'+TP+'/cart">View cart</a>'}
function basket(R,b,n){return'<div class="card"><h3>'+esc(b.s.n)+'</h3><div>'+b.q+' cards · '+money(b.c)+' + '+(b.sh?money(b.sh)+' shipping':'free shipping')+' + '+money(b.tax)+' tax = <b>'+money(b.c+b.sh+b.tax)+'</b></div><div class="pf">Est. profit '+money(b.pf)+' · '+Math.round(b.mg*100)+'% margin</div><div class="sub">'+esc(R.g.label)+' · rating '+Number(b.s.r).toFixed(1)+'%</div><div style="margin:8px 0"><button class="go" data-add="'+n+'"'+(scanning?' disabled':'')+'>Add all to cart</button> <span class="sub" role="status"></span></div>'+b.L.map(function(l){return row(R,l)}).join('')+'</div>'}

function massText(R,l){var x=R.N[l.i],m=x.s?(x.q+l.take)/(x.s/3):0,free=l.take*l.price>=5-1e-9;
 return l.take+' for '+money(l.take*l.price)+' + '+(free?'free shipping':money(l.sh)+' shipping')+' + '+money(l.take*l.price*R.tx)+' tax · <span class="pf">est. profit '+money(l.take*l.pr-(free?0:l.sh))+'</span><br>'+(x.s?'You sold '+x.s+' in 90 days, so this plus your '+x.q+' in stock is about '+(m<1?'1 month or less':Math.round(m)+' month'+(Math.round(m)===1?'':'s'))+' of sales':'You have no sales of this card in 90 days')}
function massRow(R,l,n){return row(R,Object.assign({},l,{take:0}))+'<div class="sub" style="padding:0 0 12px"><b>'+esc(l.sn)+'</b> has '+l.q+' · rating '+Number(l.sr).toFixed(1)+'%<div data-mt="'+n+'">'+massText(R,l)+'</div><div style="margin-top:8px"><label>Quantity <input type="number" min="1" max="'+l.q+'" value="'+l.take+'" data-mq="'+n+'" style="width:80px;font:15px system-ui;padding:7px;border:1px solid #b9bec7;border-radius:7px;background:#fff;color:#17191c"></label> <button class="go" data-mass="'+n+'"'+(scanning?' disabled':'')+'>Add to cart</button> <span role="status"></span></div></div>'}

function store(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||'null');localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}}

function gapScreen(){
 var o=Object.assign({},DEF,store('byl_set')||{}),data=[],cur='',busy=false,buyers=[];
 $('#acts').innerHTML='<button id="ref">Refresh</button><button class="go" id="find" disabled>Find deals</button>';
 var F=[['decks','Top decks to use',1,100],['pct','Card in at least (% of lists)',1,100],['base','Copies to keep of each playable',1,50],['cap','Most copies of any card',2,200],['scan','Cards to check per game',10,150],['floor','Lowest price you sell at ($)',.01,10],['keep','You keep after fees and postage (%)',30,100],['tax','Sales tax you pay (%)',0,15],['margin','Cheap cards: smallest margin after tax (%)',5,500],['perDay','Sold per day, at least',0,500],['rating','Seller rating, at least (%)',80,100],['each','Best buys: profit per card, at least ($)',.05,50],['margin2','Best buys: smallest margin after tax (%)',5,200],['mass','Mass quantity means at least this many',10,1000]];
 $('#in').innerHTML='<p class="st" id="st" role="status"></p><div class="chips" id="gm"></div><details><summary>Settings</summary><div class="set">'+F.map(function(f){return'<label>'+f[1]+'<input type="number" step="any" min="'+f[2]+'" max="'+f[3]+'" data-k="'+f[0]+'" value="'+esc(o[f[0]])+'"></label>'}).join('')+'<label>Check again while the TCGplayer tab is open<select id="ev">'+[[0,'Off'],[3,'Every 3 hours'],[6,'Every 6 hours'],[12,'Every 12 hours']].map(function(e){return'<option value="'+e[0]+'"'+(+o.every===e[0]?' selected':'')+'>'+e[1]+'</option>'}).join('')+'</select></label></div></details><div id="ls"></div>';
 var say=function(t,bad){$('#st').textContent=t;$('#st').className='st'+(bad?' err':'')};
 var chips=function(){$('#gm').innerHTML=Object.keys(GAMES).map(function(g){var on=o.games.indexOf(g)>=0;return'<button class="chip'+(on?' on':'')+'" aria-pressed="'+on+'" data-g="'+g+'">'+GAMES[g][0]+'</button>'}).join('')};
 var draw=function(){$('#ls').innerHTML=data.map(function(d){return'<h2>'+esc(d.label)+': '+d.need.length+' cards to buy'+(d.need.length>o.scan?' (top '+o.scan+' shown)':'')+'</h2><div class="card">'+d.need.slice(0,o.scan).map(function(x){return'<div class="row"><img alt="" loading="lazy" src="https://tcgplayer-cdn.tcgplayer.com/product/'+x.p[0]+'_200w.jpg"><div class="t"><b>'+esc(x.n)+'</b><div class="sub">You have '+x.q+' · sold '+x.s+' in 90 days · '+(x.hot?'one of your fast sellers':'in '+Math.round(x.meta)+'% of top decks')+'</div></div><div><b>Buy '+x.buy+'</b><div class="sub">'+money(x.m)+'</div></div></div>'}).join('')+'</div>'}).join('')};
 async function load(){if(busy)return;busy=true;$('#find').disabled=$('#ref').disabled=true;data=[];draw();var fails=[];
  for(var g of o.games.slice()){try{data.push(await gaps(g,o,say));draw()}catch(e){fails.push(GAMES[g][0]+': '+e.message)}}
  busy=false;$('#ref').disabled=false;$('#find').disabled=!data.length;
  var n=data.reduce(function(s,d){return s+d.need.length},0);
  if(!o.games.length)say('Pick at least one game.');
  else if(fails.length)say('Could not load '+fails.join('; ')+'.',1);
  else say(n+' cards are missing or low. Tap Find deals, then tap the Buy List bookmark again in the TCGplayer tab.');
  buyers.splice(0).forEach(function(w){send(w)})}
 function send(w){w.postMessage({byl:1,code:window.__bylCode||'',set:o,data:data},TP)}
 window.addEventListener('message',function(e){if(e.origin!==TP||!e.data||!e.data.bylHello)return;if(e.data.refresh){buyers.push(e.source);load()}else if(busy)buyers.push(e.source);else send(e.source)});
 $('#gm').onclick=function(e){var g=e.target.dataset.g;if(!g||busy)return;var k=o.games.indexOf(g);if(k<0)o.games.push(g);else o.games.splice(k,1);store('byl_set',o);chips();load()};
 $('.set').onchange=function(e){var k=e.target.dataset.k;if(e.target.id==='ev')o.every=+e.target.value;else{var v=parseFloat(e.target.value);if(!(v>=+e.target.min&&v<=+e.target.max)){e.target.value=o[k];return}o[k]=v}store('byl_set',o);if(['decks','pct','base','cap'].indexOf(k)>=0)load();else draw()};
 $('#ref').onclick=load;
 $('#find').onclick=function(){if(!window.open(TP+'/','bylDeals'))say('Chrome blocked the new tab. Allow pop-ups for tcgtracking.com, then try again.',1);else say('Now tap the Buy List bookmark again in the TCGplayer tab.')};
 chips();load();
}

function dealScreen(){
 var D=window.__bylData,carts=[],big=[],best=[],nfree=0,busy=false,timer=0,wait=null;window.__bylData=null;
 $('#acts').innerHTML='<button id="ref">Check again</button>';
 $('#in').innerHTML='<p class="st" id="st" role="status"></p><div id="ls"></div>';
 var say=function(t,bad){$('#st').textContent=t;$('#st').className='st'+(bad?' err':'')};
 async function run(){if(busy||busyCart)return;busy=scanning=true;$('#ref').disabled=true;clearTimeout(timer);var Rs=[],stop=false;
  for(var g of D.data){if(stop)break;var R;try{R=await deals(g,D.set,say)}catch(e){R=null}if(R){Rs.push(R);stop=R.stopped}draw(Rs)}
  busy=scanning=false;$('#ref').disabled=false;draw(Rs);
  var n=Rs.reduce(function(s,R){return s+R.baskets.length+R.solo.length+R.mass.length},0),er=Rs.reduce(function(s,R){return s+R.errs},0);
  var at=new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
  if(stop)say('TCGplayer stopped answering, so I stopped checking. Wait a while before you try again.',1);
  else{say((n?n+' deals found':'No deals pass your rules right now')+'. Checked at '+at+'.'+(er?' '+er+' cards could not be checked.':''));if(+D.set.every)timer=setTimeout(again,D.set.every*36e5)}
  document.title=(n?'('+n+') ':'')+'Buy List deals'}
 function draw(Rs){var h='',bs=[],so=[],ne=[],ph=[],ms=[];
  Rs.forEach(function(R){R.baskets.forEach(function(b){bs.push([R,b])});R.solo.forEach(function(l){so.push([R,l])});R.mass.forEach(function(l){ms.push([R,l])});R.near.forEach(function(b){ne.push([R,b])});R.photo.forEach(function(l){ph.push([R,l])})});
  var mg=function(a,b){return b[1].mg-a[1].mg};bs.sort(function(a,b){return b[1].pf-a[1].pf});so.sort(function(a,b){return b[1].score-a[1].score});ne.sort(mg);
  var sold=function(x){return x[0].N[x[1].i].s>0?1:0},deck=function(x){return x[0].N[x[1].i].meta};ms.sort(function(a,b){return sold(b)-sold(a)||deck(b)-deck(a)});big=ms;best=so;
  carts=bs.concat(ne);
  h+='<h2>Best buys</h2>'+(so.length?'<div class="card">'+so.map(function(x,i){var l=x[1];return row(x[0],l)+'<div class="sub" style="padding:0 0 12px"><b class="pf">'+money(l.pr)+' profit per card · '+money(l.net)+' for '+l.take+'</b><br>'+esc(l.sn)+' · rating '+Number(l.sr).toFixed(1)+'% · '+(l.ship?money(l.ship)+' shipping':'free shipping')+' · '+money(l.take*l.price*x[0].tx)+' tax<div style="margin-top:8px"><button class="go" data-one="'+i+'"'+(scanning?' disabled':'')+'>Add to cart</button> <span role="status"></span></div></div>'}).join('')+'</div>':'<p class="st">'+(scanning?'Still looking…':'Nothing passes your Best buys rules right now.')+'</p>');
  if(bs.length)h+='<h2>Cheap cards, free shipping</h2><p class="st">Small profit per card. Best for filling gaps.</p>'+(bs.length>1&&!busy?'<div style="margin:0 0 12px"><button class="go" data-add="all">Add all '+bs.length+' deals to cart ('+money(bs.reduce(function(s,x){return s+x[1].c},0))+' + tax)</button> <span class="sub" role="status"></span></div>':'')+bs.map(function(x,i){return basket(x[0],x[1],i)}).join('');nfree=bs.length;
  if(ms.length)h+='<h2>Mass quantity, free shipping</h2><p class="st">Cards you have sold before come first.</p><div class="card">'+ms.map(function(x,i){return massRow(x[0],x[1],i)}).join('')+'</div>';
  if(ne.length)h+='<h2>Good, but charges shipping</h2>'+ne.map(function(x,i){return basket(x[0],x[1],bs.length+i)}).join('');
  if(ph.length)h+='<h2>Photo listings: look before you buy</h2><p class="st">These can be a different version or damaged.</p><div class="card">'+ph.map(function(x){return row(x[0],x[1])}).join('')+'</div>';
  if(h)h+='<p class="st">Profit is an estimate. It assumes every card sells at the "sell est." price and you keep '+esc(D.set.keep)+'% of it. Your cost includes '+esc(D.set.tax)+'% sales tax.</p>';
  $('#ls').innerHTML=h}
 /* fresh stock comes from the TCGTracking tab; if that tab is closed, use what we have */
 function again(){if(busy||wait)return;if(!window.opener||window.opener.closed){run();return}say('Reading your latest stock from the TCGTracking tab…');
  wait=setTimeout(function(){wait=null;run()},180000);window.opener.postMessage({bylHello:1,refresh:1},TT)}
 window.addEventListener('message',function(e){if(e.origin!==TT||!e.data||!e.data.byl||!wait)return;clearTimeout(wait);wait=null;if(e.data.data.length)D=e.data;run()});
 $('#ls').oninput=function(e){var k=e.target.dataset.mq;if(k==null)return;var x=big[+k],v=Math.floor(+e.target.value);if(!(v>=1&&v<=x[1].q))return;x[1].take=v;x[1].added=0;root.querySelector('[data-mt="'+k+'"]').innerHTML=massText(x[0],x[1])};
 $('#ls').onclick=function(e){var w=e.target.closest('[data-one]');if(w&&!busy){var z=best[+w.dataset.one];addAll(w,[{l:z[1],n:z[0].N[z[1].i].n}],w.nextElementSibling);return}
  var g=e.target.closest('[data-mass]');if(g&&!busy){var y=big[+g.dataset.mass];addAll(g,[{l:y[1],n:y[0].N[y[1].i].n}],g.nextElementSibling);return}
  var b=e.target.closest('[data-add]');if(!b||busy)return;var k=b.dataset.add,pick=k==='all'?carts.slice(0,nfree):[carts[+k]],list=[];
  pick.forEach(function(x){x[1].L.forEach(function(l){list.push({l:l,n:x[0].N[l.i].n})})});addAll(b,list,b.nextElementSibling)};
 $('#ref').onclick=again;run();
}
if(onTP){if(window.__bylData)dealScreen();else $('#in').textContent='Open this tab with Find deals on tcgtracking.com first.'}else gapScreen();
})();
