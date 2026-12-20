'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let lang = localStorage.getItem('tps_lang') || 'ar';
let DATA = { settings:{}, categories:[], products:[], delivery_zones:[] };
let cart = JSON.parse(localStorage.getItem('tps_cart') || '[]');
let coupon = JSON.parse(localStorage.getItem('tps_coupon') || 'null');
let searchQ = '', sortBy = 'featured', catFilter = '';

const T = {
 ar:{home:'الرئيسية',shop:'المتجر',contact:'اتصل بنا',cart:'السلة',search:'ابحث عن منتج…',hero:'كل ما تحتاجه في عالم السباكة والتجهيزات الصحية والتدفئة',wholesale:'البيع بالجملة والتجزئة',discover:'اكتشف منتجاتنا',call:'اتصل بنا',cats:'فئات المنتجات',featured:'منتجات مميزة',all:'كل المنتجات',demo:'بيانات تجريبية',retail:'سعر التجزئة',wholesaleP:'سعر الجملة',fromQty:'ابتداءً من',piece:'قطعة',inStock:'متوفر',outStock:'غير متوفر',details:'التفاصيل',add:'أضف إلى السلة',added:'أُضيف إلى السلة ✓',buyNow:'اشترِ الآن',waAsk:'استفسر عبر واتساب',related:'منتجات ذات صلة',specs:'المواصفات',dims:'الأبعاد',brand:'العلامة',qty:'الكمية',subtotal:'المجموع الفرعي',discount:'الخصم',delivery:'التوصيل',total:'المجموع',checkout:'إتمام الطلب',emptyCart:'سلتك فارغة',coupon:'كود الخصم',apply:'تطبيق',name:'الاسم الكامل',phone:'رقم الهاتف',wilaya:'الولاية',commune:'البلدية',address:'عنوان التوصيل الكامل',notes:'ملاحظات إضافية',zone:'منطقة التوصيل',pickup:'الاستلام من المحل',cod:'الدفع عند الاستلام',inStore:'الدفع في المحل',placeOrder:'تأكيد الطلب',orderWa:'إرسال الطلب عبر واتساب',orderOk:'تم استلام طلبك بنجاح!',orderNum:'رقم الطلب',why:'لماذا TPS؟',whyText:'تشكيلة متنوعة من مواد السباكة والتجهيزات الصحية والتدفئة، بيع بالجملة والتجزئة للسباكين والمقاولين والتجار والزبائن، مع أسعار ظاهرة وخدمة في تيارت.',sortFeat:'المميزة أولاً',sortLow:'السعر: من الأقل',sortHigh:'السعر: من الأعلى',sortNew:'الأحدث',allCats:'كل الفئات',admin:'لوحة التحكم',remove:'حذف',free:'مجاني',priceNote:'الأسعار بالدينار الجزائري'},
 fr:{home:'Accueil',shop:'Boutique',contact:'Contact',cart:'Panier',search:'Rechercher un produit…',hero:'Tout ce qu’il vous faut en plomberie, sanitaire et chauffage',wholesale:'Vente en gros et au détail',discover:'Découvrir nos produits',call:'Nous appeler',cats:'Catégories',featured:'Produits en vedette',all:'Tous les produits',demo:'Données démo',retail:'Prix de détail',wholesaleP:'Prix de gros',fromQty:'à partir de',piece:'pièces',inStock:'En stock',outStock:'Rupture de stock',details:'Détails',add:'Ajouter au panier',added:'Ajouté au panier ✓',buyNow:'Acheter',waAsk:'Demander sur WhatsApp',related:'Produits similaires',specs:'Spécifications',dims:'Dimensions',brand:'Marque',qty:'Quantité',subtotal:'Sous-total',discount:'Remise',delivery:'Livraison',total:'Total',checkout:'Commander',emptyCart:'Votre panier est vide',coupon:'Code promo',apply:'Appliquer',name:'Nom complet',phone:'Téléphone',wilaya:'Wilaya',commune:'Commune',address:'Adresse de livraison',notes:'Notes',zone:'Zone de livraison',pickup:'Retrait au magasin',cod:'Paiement à la livraison',inStore:'Paiement au magasin',placeOrder:'Confirmer la commande',orderWa:'Envoyer via WhatsApp',orderOk:'Commande reçue avec succès !',orderNum:'N° de commande',why:'Pourquoi TPS ?',whyText:'Large choix de matériel de plomberie, sanitaire et chauffage, en gros et au détail pour plombiers, entrepreneurs, commerçants et particuliers, prix affichés, service à Tiaret.',sortFeat:'En vedette',sortLow:'Prix croissant',sortHigh:'Prix décroissant',sortNew:'Nouveautés',allCats:'Toutes catégories',admin:'Admin',remove:'Supprimer',free:'Gratuit',priceNote:'Prix en dinars algériens'}
};
const t = k => (T[lang] && T[lang][k]) || k;
const nm = o => lang === 'fr' ? (o.name_fr || o.name_ar) : o.name_ar;
const money = n => Number(n || 0).toLocaleString('en-US') + ' ' + (DATA.settings.currency || 'دج');
const prod = id => DATA.products.find(p => p.id === +id);
function toast(msg){ const el=$('#toast'); el.textContent=msg; el.classList.add('show'); setTimeout(()=>el.classList.remove('show'),2200); }
async function api(path, opts={}){ const r=await fetch(path,{headers:{'Content-Type':'application/json'},...opts}); const d=await r.json().catch(()=>({})); if(!r.ok) throw new Error(d.error||r.status); return d; }
function saveCart(){ localStorage.setItem('tps_cart',JSON.stringify(cart)); renderBar(); }
function cartCount(){ return cart.reduce((a,i)=>a+i.qty,0); }
function linePrice(p,qty){ return (p.wholesale_price>0 && qty>=p.min_wholesale_qty)?{unit:p.wholesale_price,type:'wholesale'}:{unit:p.retail_price,type:'retail'}; }
function cartTotals(){ let sub=0; const lines=cart.map(i=>{const p=prod(i.id); if(!p) return null; const pr=linePrice(p,i.qty); sub+=pr.unit*i.qty; return {...i,p,...pr};}).filter(Boolean);
 const disc=coupon?Math.round(sub*coupon.percent/100):0; return {lines,sub,disc}; }

function renderBar(){
 const s=DATA.settings;
 $('#topbar').innerHTML=`<div class="bar">
  <a class="logo" href="#/"><img src="/logo.jpg" alt="TPS"><span>TPS<small>PLOMBERIE SANITAIRE</small></span></a>
  <div class="search"><input id="q" placeholder="${t('search')}" value="${esc(searchQ)}"></div>
  <button class="navbtn" onclick="location.hash='#/'">${t('home')}</button>
  <button class="navbtn" onclick="location.hash='#shop'">${t('shop')}</button>
  <button class="navbtn" onclick="location.hash='#contact'">${t('contact')}</button>
  <button class="navbtn" onclick="setLang('${lang==='ar'?'fr':'ar'}')">${lang==='ar'?'Français':'العربية'}</button>
  <button class="cartbtn" onclick="location.hash='#cart'">🛒 ${t('cart')} (${cartCount()})</button>
 </div>`;
 $('#q').addEventListener('input',e=>{searchQ=e.target.value; if(location.hash!=='#shop') location.hash='#shop'; else render(); const q=$('#q'); q.focus(); q.setSelectionRange(q.value.length,q.value.length);});
 $('#footer').innerHTML=`<div class="wrap">
  <div><b>TPS PLOMBERIE SANITAIRE</b><p>${esc(lang==='fr'?s.banner_fr:s.banner_ar)}</p><p>📍 ${esc(lang==='fr'?s.city_fr:s.city_ar)}</p></div>
  <div><b>${t('contact')}</b><p>📞 <a href="tel:+213${esc(String(s.phone||'').replace(/^0/,''))}">${esc(s.phone)}</a></p>
  <p>💬 <a target="_blank" rel="noopener" href="https://wa.me/${esc(s.whatsapp)}">WhatsApp</a></p>
  <p>📍 <a target="_blank" rel="noopener" href="${esc(s.maps_url)}">Google Maps</a></p></div>
  <div><b>Social</b><p><a target="_blank" rel="noopener" href="${esc(s.facebook_url)}">Facebook</a></p>
  <p><a target="_blank" rel="noopener" href="${esc(s.tiktok_url)}">TikTok</a></p>
  <p><a href="#admin">${t('admin')}</a></p></div></div>
  <a class="wa-float" target="_blank" rel="noopener" href="https://wa.me/${esc(s.whatsapp)}">💬 WhatsApp</a>`;
}
window.setLang=l=>{lang=l;localStorage.setItem('tps_lang',l);document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr';renderBar();render();};

function card(p){
 return `<article class="card"><a href="#product/${p.id}"><div class="thumb">${p.image?`<img src="${esc(p.image)}" alt="${esc(nm(p))}" loading="lazy">`:esc(p.cat_icon||'🔧')}${p.is_demo?`<span class="demo">${t('demo')}</span>`:''}</div></a>
 <div class="body"><h3>${esc(nm(p))}</h3>
 <div class="price">${money(p.retail_price)}</div>
 ${p.wholesale_price?`<div class="wprice">${t('wholesaleP')}: ${money(p.wholesale_price)} (${t('fromQty')} ${p.min_wholesale_qty} ${t('piece')})</div>`:''}
 <div class="stock ${p.stock>0?'':'out'}">${p.stock>0?t('inStock')+' ('+p.stock+')':t('outStock')}</div>
 <div class="actions"><a class="btn ghost small" href="#product/${p.id}">${t('details')}</a>
 <button class="btn red small" ${p.stock<=0?'disabled':''} onclick="addCart(${p.id},1)">${t('add')}</button></div></div></article>`;
}
window.addCart=(id,qty)=>{ const it=cart.find(i=>i.id===id); if(it) it.qty+=qty; else cart.push({id,qty}); saveCart(); toast(t('added')); };

function home(){
 const s=DATA.settings, feat=DATA.products.filter(p=>p.featured);
 return `<div class="wrap">
 <section class="hero"><img src="/logo.jpg" alt="TPS PLOMBERIE SANITAIRE">
 <h1>TPS PLOMBERIE SANITAIRE</h1><p>${t('hero')}</p><span class="badge">${t('wholesale')}</span>
 <p>${esc(lang==='fr'?s.banner_fr:s.banner_ar)}</p>
 <div class="cta"><a class="btn red" href="#shop">${t('discover')}</a>
 <a class="btn ghost" href="tel:+213${esc(String(s.phone||'').replace(/^0/,''))}">📞 ${esc(s.phone)}</a></div></section>
 <h2 class="sec">${t('cats')}</h2><div class="cats">
 ${DATA.categories.map(c=>`<a class="cat" href="#shop" onclick="catFilter=${c.id}"><span class="ic">${esc(c.icon)}</span>${esc(nm(c))}</a>`).join('')}</div>
 <h2 class="sec">${t('featured')}</h2><div class="grid">${feat.map(card).join('')}</div>
 <h2 class="sec">${t('why')}</h2><div class="panel"><p>${t('whyText')}</p><p>${t('priceNote')}.</p></div>
 <h2 class="sec" id="contact">${t('contact')}</h2><div class="panel">
 <p><b>TPS PLOMBERIE SANITAIRE</b> — ${esc(lang==='fr'?s.city_fr:s.city_ar)}</p>
 <p>📞 <a href="tel:+213${esc(String(s.phone||'').replace(/^0/,''))}">${esc(s.phone)}</a> ·
 💬 <a target="_blank" rel="noopener" href="https://wa.me/${esc(s.whatsapp)}">WhatsApp</a> ·
 📍 <a target="_blank" rel="noopener" href="${esc(s.maps_url)}">Google Maps</a> ·
 <a target="_blank" rel="noopener" href="${esc(s.facebook_url)}">Facebook</a> ·
 <a target="_blank" rel="noopener" href="${esc(s.tiktok_url)}">TikTok</a></p></div></div>`;
}
function shop(){
 let list=DATA.products.filter(p=>(!catFilter||p.category_id===+catFilter)&&(!searchQ||(p.name_ar+' '+p.name_fr+' '+p.brand+' '+p.sku).toLowerCase().includes(searchQ.toLowerCase())));
 if(sortBy==='low')list.sort((a,b)=>a.retail_price-b.retail_price); else if(sortBy==='high')list.sort((a,b)=>b.retail_price-a.retail_price);
 else if(sortBy==='new')list.sort((a,b)=>b.id-a.id); else list.sort((a,b)=>b.featured-a.featured||b.id-a.id);
 return `<div class="wrap"><h2 class="sec">${t('all')}</h2>
 <div class="filters"><select onchange="catFilter=this.value;render()">
 <option value="">${t('allCats')}</option>
 ${DATA.categories.map(c=>`<option value="${c.id}" ${+catFilter===c.id?'selected':''}>${esc(nm(c))}</option>`).join('')}</select>
 <select onchange="sortBy=this.value;render()">
 <option value="featured" ${sortBy==='featured'?'selected':''}>${t('sortFeat')}</option>
 <option value="low" ${sortBy==='low'?'selected':''}>${t('sortLow')}</option>
 <option value="high" ${sortBy==='high'?'selected':''}>${t('sortHigh')}</option>
 <option value="new" ${sortBy==='new'?'selected':''}>${t('sortNew')}</option></select></div>
 <div class="grid">${list.map(card).join('')||'<p>—</p>'}</div></div>`;
}
function productPage(id){
 const p=prod(id); if(!p) return `<div class="wrap"><p>404</p></div>`;
 const rel=DATA.products.filter(x=>x.category_id===p.category_id&&x.id!==p.id).slice(0,4);
 const wa=`https://wa.me/${DATA.settings.whatsapp}?text=${encodeURIComponent((lang==='fr'?'Bonjour, je demande: ':'السلام، أستفسر عن: ')+nm(p)+' ('+p.sku+') — '+money(p.retail_price))}`;
 return `<div class="wrap"><div class="panel"><div class="row">
 <div class="thumb" style="height:340px;border-radius:16px">${p.image?`<img src="${esc(p.image)}" alt="${esc(nm(p))}" style="cursor:zoom-in" onclick="this.style.transform=this.style.transform?'':'scale(1.8)'">`:esc(p.cat_icon||'🔧')}${p.is_demo?`<span class="demo">${t('demo')}</span>`:''}</div>
 <div><h1 style="color:var(--navy)">${esc(nm(p))}</h1>
 <p>${esc(lang==='fr'?p.description_fr:p.description_ar)}</p>
 <p><b>${t('brand')}:</b> ${esc(p.brand)} · <b>SKU:</b> ${esc(p.sku)}</p>
 <p><b>${t('specs')}:</b> ${esc(p.specs)}</p><p><b>${t('dims')}:</b> ${esc(p.dimensions)}</p>
 <div class="price">${money(p.retail_price)}</div>
 ${p.wholesale_price?`<div class="wprice">${t('wholesaleP')}: ${money(p.wholesale_price)} (${t('fromQty')} ${p.min_wholesale_qty} ${t('piece')})</div>`:''}
 <p class="stock ${p.stock>0?'':'out'}">${p.stock>0?t('inStock')+' ('+p.stock+')':t('outStock')}</p>
 <div class="qty"><button onclick="chgQty(-1)">−</button><input id="pq" type="number" value="1" min="1"><button onclick="chgQty(1)">+</button></div>
 <div class="cta" style="justify-content:flex-start">
 <button class="btn red" ${p.stock<=0?'disabled':''} onclick="addCart(${p.id},+document.getElementById('pq').value||1)">${t('add')}</button>
 <button class="btn" ${p.stock<=0?'disabled':''} onclick="addCart(${p.id},+document.getElementById('pq').value||1);location.hash='#checkout'">${t('buyNow')}</button>
 <a class="btn green" target="_blank" rel="noopener" href="${wa}">💬 ${t('waAsk')}</a></div>
 </div></div></div>
 ${rel.length?`<h2 class="sec">${t('related')}</h2><div class="grid">${rel.map(card).join('')}</div>`:''}</div>`;
}
window.chgQty=d=>{const el=$('#pq');el.value=Math.max(1,(+el.value||1)+d);};

function cartPage(){
 const {lines,sub,disc}=cartTotals();
 if(!lines.length) return `<div class="wrap"><div class="panel"><p>${t('emptyCart')}</p><a class="btn red" href="#shop">${t('discover')}</a></div></div>`;
 return `<div class="wrap"><h2 class="sec">🛒 ${t('cart')}</h2><div class="panel"><table>
 ${lines.map(l=>`<tr><td><b>${esc(nm(l.p))}</b><br><small>${l.type==='wholesale'?t('wholesaleP'):t('retail')}: ${money(l.unit)}</small></td>
 <td><span class="qty"><button onclick="setQty(${l.id},${l.qty-1})">−</button><input value="${l.qty}" onchange="setQty(${l.id},+this.value)"><button onclick="setQty(${l.id},${l.qty+1})">+</button></span></td>
 <td><b>${money(l.unit*l.qty)}</b></td><td><button class="btn ghost small" onclick="setQty(${l.id},0)">${t('remove')}</button></td></tr>`).join('')}
 </table>
 <div class="filters"><input id="couponCode" placeholder="${t('coupon')}" value="${coupon?esc(coupon.code):''}">
 <button class="btn cyan" onclick="applyCoupon()">${t('apply')}</button></div>
 <p>${t('subtotal')}: <b>${money(sub)}</b>${disc?`<br>${t('discount')}: <b>−${money(disc)}</b>`:''}</p>
 <p class="total">${t('total')}: ${money(sub-disc)}</p>
 <a class="btn red" href="#checkout">${t('checkout')}</a></div></div>`;
}
window.setQty=(id,q)=>{ if(q<=0) cart=cart.filter(i=>i.id!==id); else {const it=cart.find(i=>i.id===id); if(it)it.qty=q;} saveCart(); render(); };
window.applyCoupon=async()=>{ try{ coupon=await api('/api/coupons/validate',{method:'POST',body:JSON.stringify({code:$('#couponCode').value})});
 localStorage.setItem('tps_coupon',JSON.stringify(coupon)); toast('✓ '+coupon.code+' −'+coupon.percent+'%'); render(); }catch(e){ toast('✗ '+e.message); } };

function checkoutPage(){
 const {lines,sub,disc}=cartTotals(); const s=DATA.settings;
 if(!lines.length) return cartPage();
 return `<div class="wrap"><h2 class="sec">${t('checkout')}</h2><form class="panel" id="coForm">
 <div class="row"><div class="field"><label>${t('name')} *</label><input name="customer_name" required></div>
 <div class="field"><label>${t('phone')} *</label><input name="phone" required inputmode="tel" placeholder="05xxxxxxxx"></div></div>
 <div class="row"><div class="field"><label>${t('wilaya')}</label><input name="wilaya" value="تيارت"></div>
 <div class="field"><label>${t('commune')}</label><input name="commune"></div></div>
 <div class="field"><label>${t('address')}</label><input name="address"></div>
 <div class="field"><label>${t('notes')}</label><textarea name="notes" rows="2"></textarea></div>
 <div class="row"><div class="field"><label>${t('zone')}</label><select name="delivery_zone_id" id="zoneSel" onchange="updTotal()">
 ${DATA.delivery_zones.map(z=>`<option value="${z.id}" data-fee="${z.fee}">${esc(nm(z))} — ${z.fee?money(z.fee):t('free')}</option>`).join('')}</select></div>
 <div class="field"><label>${t('delivery')} / ${t('pickup')}</label><select name="fulfillment" id="fulSel" onchange="updTotal()">
 <option value="delivery">${t('delivery')}</option>${s.pickup_enabled==='1'?`<option value="pickup">${t('pickup')}</option>`:''}</select></div></div>
 <div class="field"><label>💳</label><select name="payment"><option value="cod">${t('cod')}</option><option value="in_store">${t('inStore')}</option></select></div>
 <p>${t('subtotal')}: <b>${money(sub)}</b>${disc?`<br>${t('discount')}: <b>−${money(disc)}</b>`:''}<br>${t('delivery')}: <b id="feeTxt"></b></p>
 <p class="total">${t('total')}: <span id="grandTxt"></span></p>
 <div class="cta" style="justify-content:flex-start"><button class="btn red" type="submit">${t('placeOrder')}</button>
 <button class="btn green" type="button" onclick="orderWhatsApp()">💬 ${t('orderWa')}</button></div>
 <p id="coErr" style="color:var(--red);font-weight:800"></p></form></div>
 <script>updTotal()<\/script>`;
}
window.updTotal=()=>{ const {sub,disc}=cartTotals(); const s=DATA.settings;
 let fee=0; const ful=$('#fulSel'), zone=$('#zoneSel');
 if(ful&&ful.value==='delivery'&&zone) fee=+zone.selectedOptions[0].dataset.fee||0;
 const th=+s.free_delivery_threshold||0; if(th>0&&sub-disc>=th) fee=0;
 if($('#feeTxt'))$('#feeTxt').textContent=fee?money(fee):t('free');
 if($('#grandTxt'))$('#grandTxt').textContent=money(sub-disc+fee); };
function coData(){ const f=new FormData($('#coForm')); const o=Object.fromEntries(f.entries());
 o.items=cart; o.coupon_code=coupon?coupon.code:''; return o; }
window.orderWhatsApp=()=>{ const o=coData(); const {lines,sub,disc}=cartTotals();
 const msg=[`طلب جديد — TPS PLOMBERIE SANITAIRE`,...lines.map(l=>`• ${nm(l.p)} × ${l.qty} = ${money(l.unit*l.qty)}`),
 `${t('total')}: ${money(sub-disc)}`,`${t('name')}: ${o.customer_name||''}`,`${t('phone')}: ${o.phone||''}`,
 `${o.wilaya||''} / ${o.commune||''} — ${o.address||''}`].join('\n');
 window.open(`https://wa.me/${DATA.settings.whatsapp}?text=${encodeURIComponent(msg)}`,'_blank'); };

/* ---------------- admin ---------------- */
let adminTab='stats', adminData={};
async function adminPage(){
 try{ await api('/api/admin/me'); }catch(e){
  return `<div class="wrap"><form class="panel" id="loginForm" style="max-width:420px;margin:40px auto">
  <h2 class="sec" style="margin-top:0">🔐 ${t('admin')}</h2>
  <div class="field"><label>Password / كلمة المرور</label><input type="password" name="password" required></div>
  <button class="btn red" style="width:100%">دخول / Entrer</button><p id="loginErr" style="color:var(--red)"></p></form></div>`;
 }
 const tabs=[['stats','📊 إحصائيات'],['products','📦 المنتجات'],['categories','🗂️ الفئات'],['orders','🧾 الطلبات'],['customers','👥 الزبائن'],['coupons','🎟️ الكوبونات'],['zones','🚚 التوصيل'],['settings','⚙️ الإعدادات']];
 let content='<p class="loading">…</p>';
 try{ content=await adminTabHtml(); }catch(e){ content='<div class="panel">'+esc(e.message)+'</div>'; }
 return `<div class="wrap"><h2 class="sec">🔐 ${t('admin')}</h2>
 <div class="tabs">${tabs.map(([k,l])=>`<button class="tab ${adminTab===k?'on':''}" onclick="adminTab='${k}';render()">${l}</button>`).join('')}
 <button class="tab" onclick="logout()">خروج</button></div>${content}</div>`;
}
window.logout=async()=>{await api('/api/admin/logout',{method:'POST',body:'{}'});render();};
const fld=(label,name,val='',type='text')=>`<div class="field"><label>${label}</label><input name="${name}" type="${type}" value="${esc(val)}"></div>`;
async function adminTabHtml(){
 if(adminTab==='stats'){ const s=await api('/api/admin/stats');
  return `<div class="stats">
  ${[['مبيعات اليوم',money(s.today_sales)],['مبيعات الشهر',money(s.month_sales)],['إجمالي المبيعات',money(s.total_sales)],['الطلبات',s.orders_count],['قيد الانتظار',s.pending],['المنتجات',s.products_count],['الزبائن',s.customers_count]].map(([l,v])=>`<div class="stat"><span>${l}</span><b>${v}</b></div>`).join('')}</div>
  <div class="panel"><h3>الأكثر مبيعاً</h3>${s.best_sellers.map(b=>`<p>${esc(b.name)} — ${b.qty} × = ${money(b.revenue)}</p>`).join('')||'<p>—</p>'}
  <h3>⚠️ مخزون منخفض</h3>${s.low_stock.map(b=>`<p>${esc(b.name_ar)}: ${b.stock}</p>`).join('')||'<p>—</p>'}</div>`; }
 if(adminTab==='products'){ adminData.products=await api('/api/admin/products'); const cats=DATA.categories;
  return `<form class="panel" id="prodForm"><h3>➕ منتج جديد / تعديل</h3><input type="hidden" name="id">
  <div class="row">${fld('الاسم بالعربية *','name_ar')}${fld('Nom en français','name_fr')}</div>
  <div class="row">${fld('العلامة','brand')}${fld('SKU','sku')}</div>
  <div class="field"><label>الفئة</label><select name="category_id">${cats.map(c=>`<option value="${c.id}">${esc(c.name_ar)}</option>`).join('')}</select></div>
  <div class="row">${fld('سعر التجزئة (دج)','retail_price',0,'number')}${fld('سعر الجملة (دج)','wholesale_price',0,'number')}</div>
  <div class="row">${fld('أدنى كمية للجملة','min_wholesale_qty',10,'number')}${fld('المخزون','stock',0,'number')}</div>
  ${fld('الوصف بالعربية','description_ar')}${fld('Description FR','description_fr')}
  <div class="row">${fld('المواصفات','specs')}${fld('الأبعاد','dimensions')}</div>
  ${fld('رابط الصورة (أو ارفع صورة بالأسفل)','image')}
  <div class="field"><label>رفع صورة (PNG/JPG/WebP ≤ 2MB)</label><input type="file" id="imgFile" accept="image/png,image/jpeg,image/webp"></div>
  <label><input type="checkbox" name="featured"> مميز</label> <label><input type="checkbox" name="is_demo"> بيانات تجريبية</label>
  <label><input type="checkbox" name="active" checked> ظاهر في المتجر</label>
  <p><button class="btn red">حفظ المنتج</button></p></form>
  <div class="panel"><table><tr><th>المنتج</th><th>التجزئة</th><th>الجملة</th><th>المخزون</th><th></th></tr>
  ${adminData.products.map(p=>`<tr><td><b>${esc(p.name_ar)}</b>${p.is_demo?' <span class="demo" style="position:static">تجريبي</span>':''}<br><small>${esc(p.sku)}</small></td>
  <td>${money(p.retail_price)}</td><td>${money(p.wholesale_price)} (≥${p.min_wholesale_qty})</td><td>${p.stock}</td>
  <td><button class="btn ghost small" onclick="editProduct(${p.id})">تعديل</button>
  <button class="btn ghost small" onclick="delRow('products',${p.id})">حذف</button></td></tr>`).join('')}</table></div>`; }
 if(adminTab==='categories'){ const rows=await api('/api/admin/categories'); adminData.categories=rows;
  return `<form class="panel" id="catForm"><h3>➕ فئة</h3><input type="hidden" name="id">
  <div class="row">${fld('الاسم بالعربية','name_ar')}${fld('Nom FR','name_fr')}</div>
  <div class="row">${fld('أيقونة (إيموجي)','icon','🔧')}${fld('الترتيب','sort',0,'number')}</div>
  <button class="btn red">حفظ</button></form><div class="panel"><table>
  ${rows.sort((a,b)=>a.sort-b.sort).map(c=>`<tr><td>${esc(c.icon)} <b>${esc(c.name_ar)}</b> / ${esc(c.name_fr)}</td><td>${c.sort}</td>
  <td><button class="btn ghost small" onclick="editCat(${c.id})">تعديل</button><button class="btn ghost small" onclick="delRow('categories',${c.id})">حذف</button></td></tr>`).join('')}</table></div>`; }
 if(adminTab==='orders'){ const rows=await api('/api/admin/orders');
  const st={pending:'قيد الانتظار',confirmed:'مؤكد',preparing:'قيد التحضير',shipped:'تم الشحن',delivered:'تم التوصيل',cancelled:'ملغي'};
  return `<div class="panel"><table><tr><th>الطلب</th><th>الزبون</th><th>المجموع</th><th>الحالة</th><th></th></tr>
  ${rows.map(o=>`<tr><td><b>${esc(o.order_number)}</b><br><small>${esc(o.created_at)}</small></td>
  <td>${esc(o.customer_name)}<br><small>${esc(o.phone)} — ${esc(o.wilaya)}/${esc(o.commune)}</small></td><td>${money(o.total)}</td>
  <td><select onchange="setStatus(${o.id},this.value)">${Object.entries(st).map(([k,v])=>`<option value="${k}" ${o.status===k?'selected':''}>${v}</option>`).join('')}</select></td>
  <td><button class="btn ghost small" onclick="invoice(${o.id})">🧾 فاتورة</button></td></tr>`).join('')||'<tr><td>—</td></tr>'}</table></div><div id="invoiceBox"></div>`; }
 if(adminTab==='customers'){ const rows=await api('/api/admin/customers');
  return `<div class="panel"><p>خصم الزبون المهني يُمنح بكوبون تصدره من تبويب الكوبونات، ولا يُفعَّل تلقائياً من رقم الهاتف.</p><table>
  <tr><th>الزبون</th><th>الهاتف</th><th>مهني/جملة</th><th>خصم %</th><th></th></tr>
  ${rows.map(c=>`<tr><td><b>${esc(c.name)}</b><br><small>${esc(c.wilaya)}/${esc(c.commune)}</small></td><td>${esc(c.phone)}</td>
  <td><input type="checkbox" id="pro${c.id}" ${c.is_professional?'checked':''}></td>
  <td><input type="number" id="disc${c.id}" value="${c.discount_percent}" style="width:70px"></td>
  <td><button class="btn ghost small" onclick="saveCustomer(${c.id})">حفظ</button></td></tr>`).join('')||'<tr><td>—</td></tr>'}</table></div>`; }
 if(adminTab==='coupons'){ const rows=await api('/api/admin/coupons');
  return `<form class="panel" id="couponForm"><h3>➕ كوبون</h3><div class="row">${fld('الكود','code')}${fld('النسبة %','percent',10,'number')}</div>
  ${fld('ملاحظة','note')}<label><input type="checkbox" name="active" checked> مفعّل</label><p><button class="btn red">حفظ</button></p></form>
  <div class="panel"><table>${rows.map(c=>`<tr><td><b>${esc(c.code)}</b> −${c.percent}% ${c.active?'✅':'⛔'}<br><small>${esc(c.note)}</small></td>
  <td><button class="btn ghost small" onclick="toggleCoupon(${c.id},${c.active?0:1})">${c.active?'تعطيل':'تفعيل'}</button>
  <button class="btn ghost small" onclick="delRow('coupons',${c.id})">حذف</button></td></tr>`).join('')}</table></div>`; }
 if(adminTab==='zones'){ const rows=await api('/api/admin/delivery-zones');
  return `<form class="panel" id="zoneForm"><h3>➕ منطقة توصيل</h3><div class="row">${fld('الاسم بالعربية','name_ar')}${fld('Nom FR','name_fr')}</div>
  ${fld('رسم التوصيل (دج)','fee',0,'number')}<label><input type="checkbox" name="active" checked> مفعّلة</label>
  <p><button class="btn red">حفظ</button></p></form><div class="panel"><table>
  ${rows.map(z=>`<tr><td><b>${esc(z.name_ar)}</b></td><td>${money(z.fee)}</td><td>${z.active?'✅':'⛔'}</td>
  <td><button class="btn ghost small" onclick="delRow('delivery-zones',${z.id})">حذف</button></td></tr>`).join('')}</table></div>`; }
 if(adminTab==='settings'){ const s=await api('/api/admin/settings');
  return `<form class="panel" id="settingsForm"><h3>⚙️ إعدادات المتجر</h3>
  ${fld('الهاتف','phone',s.phone)}${fld('واتساب (بصيغة دولية بدون +)','whatsapp',s.whatsapp)}
  ${fld('رابط خرائط Google','maps_url',s.maps_url)}${fld('رابط فيسبوك','facebook_url',s.facebook_url)}${fld('رابط تيك توك','tiktok_url',s.tiktok_url)}
  ${fld('نص الشريط بالعربية','banner_ar',s.banner_ar)}${fld('Texte bannière FR','banner_fr',s.banner_fr)}
  <div class="row">${fld('المدينة بالعربية','city_ar',s.city_ar)}${fld('Ville FR','city_fr',s.city_fr)}</div>
  <div class="row">${fld('رمز العملة','currency',s.currency)}${fld('توصيل مجاني ابتداءً من (دج، 0 = معطّل)','free_delivery_threshold',s.free_delivery_threshold,'number')}</div>
  <div class="row">${fld('تنبيه المخزون المنخفض عند','low_stock_threshold',s.low_stock_threshold,'number')}
  <div class="field"><label>الاستلام من المحل</label><select name="pickup_enabled"><option value="1" ${s.pickup_enabled==='1'?'selected':''}>مفعّل</option><option value="0" ${s.pickup_enabled!=='1'?'selected':''}>معطّل</option></select></div></div>
  <button class="btn red">حفظ الإعدادات</button></form>`; }
 return '';
}
window.delRow=async(table,id)=>{ if(!confirm('حذف نهائي؟'))return; await api(`/api/admin/${table}/${id}`,{method:'DELETE'}); await load(); render(); };
window.editProduct=id=>{ const p=adminData.products.find(x=>x.id===id); const f=$('#prodForm');
 for(const k of ['id','name_ar','name_fr','brand','sku','category_id','retail_price','wholesale_price','min_wholesale_qty','stock','description_ar','description_fr','specs','dimensions','image']) if(f.elements[k]) f.elements[k].value=p[k]??'';
 f.elements.featured.checked=!!p.featured; f.elements.is_demo.checked=!!p.is_demo; f.elements.active.checked=!!p.active; f.scrollIntoView({behavior:'smooth'}); };
window.editCat=id=>{ const c=adminData.categories.find(x=>x.id===id); const f=$('#catForm');
 for(const k of ['id','name_ar','name_fr','icon','sort']) f.elements[k].value=c[k]??''; };
window.setStatus=async(id,status)=>{ await api('/api/admin/orders/'+id,{method:'PATCH',body:JSON.stringify({status})}); toast('✓'); };
window.saveCustomer=async(id)=>{ await api('/api/admin/customers/'+id,{method:'PATCH',body:JSON.stringify({is_professional:$('#pro'+id).checked,discount_percent:+$('#disc'+id).value})}); toast('✓'); };
window.toggleCoupon=async(id,active)=>{ await api('/api/admin/coupons/'+id,{method:'PATCH',body:JSON.stringify({active})}); render(); };
window.invoice=async(id)=>{ const o=await api('/api/admin/orders/'+id);
 $('#invoiceBox').innerHTML=`<div class="panel"><h3>🧾 فاتورة ${esc(o.order_number)}</h3>
 <p><b>TPS PLOMBERIE SANITAIRE</b> — ${esc(DATA.settings.city_ar)} — 📞 ${esc(DATA.settings.phone)}</p>
 <p>${esc(o.customer_name)} · ${esc(o.phone)} · ${esc(o.wilaya)}/${esc(o.commune)} — ${esc(o.address)}</p>
 <table><tr><th>المنتج</th><th>الكمية</th><th>سعر الوحدة</th><th>المجموع</th></tr>
 ${o.items.map(i=>`<tr><td>${esc(i.name)}</td><td>${i.qty}</td><td>${money(i.unit_price)}</td><td>${money(i.qty*i.unit_price)}</td></tr>`).join('')}</table>
 <p>${t('subtotal')}: ${money(o.subtotal)} · ${t('discount')}: −${money(o.discount)} · ${t('delivery')}: ${money(o.delivery_fee)}</p>
 <p class="total">${t('total')}: ${money(o.total)}</p>
 <button class="btn no-print" onclick="window.print()">🖨️ طباعة</button></div>`;
 $('#invoiceBox').scrollIntoView({behavior:'smooth'}); };

function bindForms(){
 const lf=$('#loginForm'); if(lf) lf.onsubmit=async e=>{e.preventDefault();
  try{ await api('/api/admin/login',{method:'POST',body:JSON.stringify({password:new FormData(lf).get('password')})}); render(); }
  catch(err){ $('#loginErr').textContent='✗ '+err.message; } };
 const co=$('#coForm'); if(co){ updTotal(); co.onsubmit=async e=>{e.preventDefault();
  try{ const r=await api('/api/orders',{method:'POST',body:JSON.stringify(coData())});
   cart=[]; coupon=null; localStorage.removeItem('tps_coupon'); saveCart();
   $('#app').innerHTML=`<div class="wrap"><div class="panel" style="text-align:center"><h2>✅ ${t('orderOk')}</h2>
   <p>${t('orderNum')}: <b>${esc(r.order_number)}</b></p><p class="total">${t('total')}: ${money(r.total)}</p>
   <a class="btn red" href="#shop">${t('discover')}</a></div></div>`;
  }catch(err){ $('#coErr').textContent='✗ '+err.message; } }; }
 const pf=$('#prodForm'); if(pf) pf.onsubmit=async e=>{e.preventDefault(); const o=Object.fromEntries(new FormData(pf).entries());
  for(const k of ['category_id','retail_price','wholesale_price','min_wholesale_qty','stock']) o[k]=+o[k]||0;
  o.featured=pf.elements.featured.checked?1:0; o.is_demo=pf.elements.is_demo.checked?1:0; o.active=pf.elements.active.checked?1:0;
  const file=$('#imgFile').files[0];
  if(file){ const data=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(file);});
   o.image=(await api('/api/admin/upload',{method:'POST',body:JSON.stringify({data})})).url; }
  if(o.id) await api('/api/admin/products/'+o.id,{method:'PATCH',body:JSON.stringify(o)});
  else { delete o.id; await api('/api/admin/products',{method:'POST',body:JSON.stringify(o)}); }
  toast('✓'); await load(); render(); };
 const cf=$('#catForm'); if(cf) cf.onsubmit=async e=>{e.preventDefault(); const o=Object.fromEntries(new FormData(cf).entries()); o.sort=+o.sort||0;
  if(o.id) await api('/api/admin/categories/'+o.id,{method:'PATCH',body:JSON.stringify(o)});
  else { delete o.id; await api('/api/admin/categories',{method:'POST',body:JSON.stringify(o)}); }
  toast('✓'); await load(); render(); };
 const cp=$('#couponForm'); if(cp) cp.onsubmit=async e=>{e.preventDefault(); const o=Object.fromEntries(new FormData(cp).entries());
  o.code=String(o.code).toUpperCase(); o.percent=+o.percent||0; o.active=cp.elements.active.checked?1:0;
  await api('/api/admin/coupons',{method:'POST',body:JSON.stringify(o)}); toast('✓'); render(); };
 const zf=$('#zoneForm'); if(zf) zf.onsubmit=async e=>{e.preventDefault(); const o=Object.fromEntries(new FormData(zf).entries());
  o.fee=+o.fee||0; o.active=zf.elements.active.checked?1:0;
  await api('/api/admin/delivery-zones',{method:'POST',body:JSON.stringify(o)}); toast('✓'); await load(); render(); };
 const sf=$('#settingsForm'); if(sf) sf.onsubmit=async e=>{e.preventDefault(); const o=Object.fromEntries(new FormData(sf).entries());
  await api('/api/admin/settings',{method:'PUT',body:JSON.stringify(o)}); toast('✓'); await load(); renderBar(); render(); };
}

async function render(){
 const h=location.hash||'#/';
 document.documentElement.lang=lang; document.documentElement.dir=lang==='ar'?'rtl':'ltr';
 if(h.startsWith('#product/')) $('#app').innerHTML=productPage(h.split('/')[1]);
 else if(h==='#shop') $('#app').innerHTML=shop();
 else if(h==='#cart') $('#app').innerHTML=cartPage();
 else if(h==='#checkout') $('#app').innerHTML=checkoutPage();
 else if(h==='#admin') $('#app').innerHTML=await adminPage();
 else if(h==='#contact'){ $('#app').innerHTML=home(); setTimeout(()=>{const el=document.getElementById('contact'); if(el)el.scrollIntoView();},50); }
 else $('#app').innerHTML=home();
 bindForms(); window.scrollTo(0,0);
}
async function load(){ DATA=await api('/api/store'); }
window.addEventListener('hashchange',render);
(async()=>{ try{ await load(); }catch(e){ $('#app').innerHTML='<p class="loading">'+esc(e.message)+'</p>'; return; } renderBar(); render(); })();
