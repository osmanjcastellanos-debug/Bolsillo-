(function(){
"use strict";
var $=function(id){return document.getElementById(id)};
var KEY='bolsillo.v2', BOLSAS=['banco','efectivo','academia'];
var NOM={banco:'Banco',efectivo:'Efectivo',academia:'Academia',tarjeta:'Tarjeta'};
var COLORES={azul:['#1553d6','#e3edff','#fff'],morado:['#6a2bd9','#efe6ff','#fff'],verde:['#0b7a55','#e0f4ea','#fff'],rojo:['#b4233c','#fdeaec','#fff'],negro:['#1d2027','#eceef2','#fff']};
var MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function nuevo(){return {app:'Bolsillo',v:2,movs:[],deudas:[],aportes:[],presupuesto:[],base:null,copia:0,cfg:{color:'azul',corte:6,vence:26,
 catOut:['Comida','Gasolina','Transporte','Alquiler Casa','Alquiler Barbería','Servicios','Insumos Barbería','Salud','Entretenimiento','Ahorro','Otro'],
 catIn:['Cortes','Curso Barbería','Salario','Otro ingreso']}}}
var S=nuevo(), roto=false;
try{var raw=localStorage.getItem(KEY); if(raw) S=JSON.parse(raw);}catch(e){roto=true;}
if(!S.aportes) S.aportes=[];
if(!S.presupuesto) S.presupuesto=[];
if(navigator.storage&&navigator.storage.persist) navigator.storage.persist();

function save(){
  if(roto){toast('No se pueden leer tus datos. Recuperá una copia.');return false;}
  try{localStorage.setItem(KEY,JSON.stringify(S));return true;}catch(e){toast('No se pudo guardar en el celular');return false;}
}
/* guarda el cambio; si falla, lo deshace */
function cambiar(fn){var antes=JSON.stringify(S);fn();if(!save()){S=JSON.parse(antes);render();return false;}render();return true;}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
function r2(n){return Math.round((Number(n)||0)*100)/100}
function L(n){n=r2(n);return (n<0?'−':'')+'L '+Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';'})}
function pad(n){return (n<10?'0':'')+n}
function iso(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function hoy(){return iso(new Date())}
function num(id){var v=parseFloat($(id).value);return isFinite(v)?r2(v):NaN}
var tt;function toast(m){$('toast').textContent=m;$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(function(){$('toast').hidden=true},2500)}

/* ---- cálculos ---- */
function neto(b){return S.movs.reduce(function(s,m){
  if(m.tipo==='mover') return s+(m.a===b?m.monto:0)-(m.de===b?m.monto:0);
  if(m.bolsa!==b||m.previo) return s;
  return s+(m.tipo==='gasto'||m.tipo==='aporte'?-m.monto:m.monto);},0)}
function saldo(b){return r2((S.base?S.base[b]:0)+neto(b))}
function corteActual(){var n=new Date(),c=S.cfg.corte;return new Date(n.getFullYear(),n.getMonth()-(n.getDate()<c?1:0),c)}
function tarjeta(){
  var ini=iso(corteActual()),facturado=0,total=0,pagado=0;
  S.movs.forEach(function(m){
    if(m.bolsa==='tarjeta'){total+=m.monto;if(m.fecha<ini)facturado+=m.monto;}
    if(m.ref==='tarjeta')pagado+=m.monto;});
  var pend=r2(Math.max(0,facturado-pagado)), debe=r2(Math.max(0,total-pagado));
  var c=corteActual(),v=new Date(c.getFullYear(),c.getMonth()+(S.cfg.vence>S.cfg.corte?0:1),S.cfg.vence);
  return {pend:pend,ciclo:r2(debe-pend),vence:iso(v)};
}
function abiertas(){return S.deudas.filter(function(d){return d.capital>0.5})}

/* ---- anotar ---- */
var F={tipo:'gasto',cat:null,bolsa:'efectivo',de:'banco',a:'efectivo',pago:null};
function opts(el,list,sel,key){$(el).innerHTML=list.map(function(o){var v=o[0];return '<button type="button" class="'+(v===sel?'on':'')+'" aria-pressed="'+(v===sel)+'" data-k="'+key+'" data-v="'+esc(v)+'">'+esc(o[1])+'</button>'}).join('')}
function pares(a){return a.map(function(x){return [x,NOM[x]||x]})}
function esPago(){return F.tipo==='gasto'&&F.cat==='Pagar deuda'}
function paintForm(){
  Array.prototype.forEach.call($('tipo').children,function(b){b.className=b.dataset.v===F.tipo?'on':''});
  var mover=F.tipo==='mover', cats=F.tipo==='ingreso'?S.cfg.catIn:catsEgreso().concat(['Pagar deuda']);
  if(cats.indexOf(F.cat)<0) F.cat=null;
  var dp=esPago()&&S.deudas.filter(function(x){return x.id===F.pago})[0], pl=!!(dp&&dp.planilla);
  $('z-cat').hidden=mover;$('z-bolsa').hidden=mover||pl;$('z-mover').hidden=!mover;$('z-planilla').hidden=!pl;
  opts('cats',pares(cats),F.cat,'cat');
  $('z-pago').hidden=!esPago();
  if(esPago()){
    var l=abiertas().map(function(d){return [d.id,d.nombre]});
    var t=tarjeta(); if(t.pend+t.ciclo>0) l.push(['tarjeta','Tarjeta de crédito']);
    opts('pagos',l,F.pago,'pago');
    if(!l.length) $('pagos').innerHTML='<span class="mut">No tenés deudas pendientes.</span>';
  }
  var bolsas=BOLSAS.slice(); if(F.tipo==='gasto'&&!esPago()) bolsas.push('tarjeta');
  if(bolsas.indexOf(F.bolsa)<0) F.bolsa='banco';
  $('l-bolsa').textContent=F.tipo==='ingreso'?'Me lo dieron en':'Pagué con';
  opts('bolsa',pares(bolsas),F.bolsa,'bolsa');
  opts('de',pares(BOLSAS),F.de,'de');opts('a',pares(BOLSAS),F.a,'a');
}
function limpiar(){F.cat=null;F.pago=null;F.bolsa='efectivo';$('monto').value='';$('nota').value='';$('fecha').value=hoy();$('mas').open=false}
function guardar(){
  var v=num('monto'),fecha=$('fecha').value||hoy(),nota=$('nota').value.trim();
  if(!(v>0)){toast('Escribí el monto');$('monto').focus();return}
  var m={id:uid(),tipo:F.tipo,monto:v,fecha:fecha,nota:nota,creado:Date.now()},d=null,msg='Guardado';
  if(F.tipo==='mover'){ if(F.de===F.a){toast('Elegí dos lugares distintos');return} m.de=F.de;m.a=F.a; }
  else{
    if(!F.cat){toast('Tocá una categoría');return}
    m.categoria=F.cat;m.bolsa=F.bolsa;
    if(esPago()){
      if(F.pago==='tarjeta'){m.ref='tarjeta';m.categoria='Pago de tarjeta';}
      else{
        d=abiertas().filter(function(x){return x.id===F.pago})[0];
        if(!d){toast('Elegí cuál deuda');return}
        if(v>r2(d.capital+d.interes)){toast('Es más de lo que debés: '+L(d.capital+d.interes));return}
        if(d.planilla){delete m.bolsa;m.planilla=true;}
        m.ref='deuda';m.refId=d.id;m.categoria='Deuda: '+d.nombre;
        m.antes={capital:d.capital,cuotas:d.cuotas};
      }
    }
  }
  if(cambiar(function(){
    S.movs.push(m);
    if(d){d.capital=r2(Math.max(0,d.capital-Math.max(0,v-d.interes)));d.cuotas=d.capital>0.5?Math.max(1,d.cuotas-1):0;if(d.capital<=0.5){d.capital=0;msg='¡Deuda terminada!'}}
    limpiar();
  })) toast(msg);
}
function orden(a,b){return a.fecha===b.fecha?b.creado-a.creado:(a.fecha<b.fecha?1:-1)}
function item(m){
  var t=m.tipo==='mover'?NOM[m.de]+' → '+NOM[m.a]:m.categoria;
  var neutro=m.tipo==='mover'||m.tipo==='aporte'||m.planilla;
  var cls=neutro?'':(m.tipo==='gasto'?'out':'in'), s=neutro?'':(m.tipo==='gasto'?'−':'+');
  return '<div class="item"><div class="w"><b>'+esc(t)+'</b><br><small>'+esc(m.fecha)+(m.bolsa?' · '+NOM[m.bolsa]:(m.planilla?' · Planilla':''))+(m.nota?' · '+esc(m.nota):'')+'</small></div><b class="'+cls+'">'+s+L(m.monto)+'</b><button class="x" data-borrar="'+esc(m.id)+'" aria-label="Borrar">✕</button></div>';
}
function lista(a,vacio){return a.length?a.map(item).join(''):'<p class="mut">'+vacio+'</p>'}
function borrar(id){
  var m=S.movs.filter(function(x){return x.id===id})[0];if(!m||!confirm('¿Borrar este movimiento de '+L(m.monto)+'?'))return;
  cambiar(function(){
    S.movs=S.movs.filter(function(x){return x.id!==id});
    if(m.tipo==='aporte'){var f=fondo(m.refId);if(f)f.saldo=r2(f.saldo-m.monto);}
    if(m.ref==='deuda'){var d=S.deudas.filter(function(x){return x.id===m.refId})[0];
      if(d){d.capital=r2(d.capital+Math.max(0,m.monto-d.interes));
        if(m.antes){d.capital=Math.min(d.capital,r2(Math.max(m.antes.capital,d.capital-m.monto)));d.cuotas=Math.min(d.cuotas+1,m.antes.cuotas);}}}
  });
}

/* ---- resumen ---- */
var mes=hoy().slice(0,7);
function cuenta(m){return m.tipo!=='mover'&&!m.ajuste&&m.tipo!=='prestamo'&&m.tipo!=='aporte'&&!m.planilla&&m.ref!=='tarjeta'}
function paintResumen(){
  var k={};k[hoy().slice(0,7)]=1;S.movs.forEach(function(m){k[m.fecha.slice(0,7)]=1});
  var ks=Object.keys(k).sort().reverse();if(ks.indexOf(mes)<0)mes=ks[0];
  $('mes').innerHTML=ks.map(function(x){return '<option value="'+esc(x)+'">'+MESES[+x.slice(5)-1]+' '+esc(x.slice(0,4))+'</option>'}).join('');$('mes').value=mes;
  var mm=S.movs.filter(function(m){return m.fecha.slice(0,7)===mes}),i=0,g=0,c={};
  mm.filter(cuenta).forEach(function(m){if(m.tipo==='ingreso')i+=m.monto;else{g+=m.monto;c[m.categoria]=(c[m.categoria]||0)+m.monto}});
  $('r-in').textContent=L(i);$('r-out').textContent=L(g);
  $('r-neto').textContent=i>=g?'Te quedaron '+L(i-g)+' este mes.':'Gastaste '+L(g-i)+' más de lo que entró.';
  paintAportes();
  var rows=Object.keys(c).sort(function(a,b){return c[b]-c[a]});
  $('r-cats').innerHTML=rows.length?rows.map(function(n){return '<div class="item"><div class="w">'+esc(n)+'<div class="bar"><i style="width:'+Math.round(c[n]/c[rows[0]]*100)+'%"></i></div></div><b>'+L(c[n])+'</b></div>'}).join(''):'<p class="mut">Nada todavía.</p>';
  $('r-movs').innerHTML=lista(mm.slice().sort(orden),'Sin movimientos.');
}

/* ---- aportaciones ---- */
var editando=null;
function fondo(id){return S.aportes.filter(function(f){return f.id===id})[0]}
function paintAportes(){
  $('ap-total').textContent=L(S.aportes.reduce(function(s,f){return s+f.saldo},0));
  $('ap-lista').innerHTML=S.aportes.map(function(f){
    var ya=aportadoEsteMes(f.id);
    return '<div class="ap"><div class="row"><b>'+esc(f.nombre)+'</b><b style="text-align:right">'+L(f.saldo)+'</b></div>'+
      '<small class="'+(ya?'in':'mut')+'">'+(ya?'✓ Este mes ya anotaste '+L(ya):'Falta anotar este mes')+' · '+(f.bolsa?'sale de '+NOM[f.bolsa]:'por planilla')+'</small>'+
      '<div class="row apr"><input type="number" inputmode="decimal" min="0" step="0.01" data-monto="'+esc(f.id)+'" value="'+(f.cuota||'')+'" aria-label="Monto del aporte"><button class="mini on" data-aportar="'+esc(f.id)+'">Anotar aporte</button><button class="mini" data-editar="'+esc(f.id)+'">Editar</button></div></div>'}).join('');
}
function aportadoEsteMes(id){var k=hoy().slice(0,7);return r2(S.movs.reduce(function(s,m){return s+(m.tipo==='aporte'&&m.refId===id&&m.fecha.slice(0,7)===k?m.monto:0)},0))}
function aportar(id){
  var f=fondo(id);if(!f)return;
  var v=r2(parseFloat(document.querySelector('[data-monto="'+id+'"]').value));
  if(!(v>0)){toast('Escribí el monto');return}
  var ya=aportadoEsteMes(id);
  if(!confirm((ya?'Ojo: este mes ya anotaste '+L(ya)+'.\n':'')+'¿Anotar '+L(v)+' a '+f.nombre+'?\n'+(f.bolsa?'Sale de '+NOM[f.bolsa]+'.':'No toca tu Disponible.')))return;
  if(cambiar(function(){
    var m={id:uid(),tipo:'aporte',categoria:'Aporte: '+f.nombre,refId:f.id,monto:v,fecha:hoy(),nota:'',creado:Date.now()};
    if(f.bolsa)m.bolsa=f.bolsa;
    S.movs.push(m);f.saldo=r2(f.saldo+v);
  })) toast('Aporte anotado');
}
function formAporte(f){
  editando=f?f.id:null;
  $('ap-titulo').textContent=f?'Editar '+f.nombre:'＋ Agregar aportación';
  $('ap-nombre').value=f?f.nombre:'';$('ap-saldo').value=f?f.saldo:'';$('ap-cuota').value=f?f.cuota:'';$('ap-sale').value=f&&f.bolsa?f.bolsa:'';
  $('ap-quitar').hidden=!f;$('ap-form').open=!!f;
  if(f)$('ap-form').scrollIntoView({block:'start'});
}
function guardarAporte(){
  var n=$('ap-nombre').value.trim(),s=num('ap-saldo'),c=num('ap-cuota')||0;
  if(!n||!(s>=0)){toast('Poné el nombre y cuánto tenés');return}
  if(cambiar(function(){
    var f=editando&&fondo(editando);
    if(!f){f={id:uid()};S.aportes.push(f)}
    f.nombre=n;f.saldo=s;f.cuota=Math.max(0,c);f.bolsa=$('ap-sale').value||null;
  })){formAporte(null);toast('Aportación guardada')}
}
function quitarAporte(){
  var f=fondo(editando);
  if(f&&confirm('¿Quitar "'+f.nombre+'"? Los aportes ya anotados se quedan.'))
    if(cambiar(function(){S.aportes=S.aportes.filter(function(x){return x.id!==f.id})}))formAporte(null);
}

/* ---- presupuesto ---- */
var GRUPOS=['Hogar','Academia','Personales'], prEdit=null;
function catsEgreso(){
  if(!S.presupuesto.length)return S.cfg.catOut;
  var n=[];GRUPOS.forEach(function(g){S.presupuesto.forEach(function(p){if(p.grupo===g)n.push(p.nombre)})});
  if(!n.some(function(x){return /^otro/i.test(x)}))n.push('Otro');
  return n;
}
function paintPresupuesto(){
  var k=hoy().slice(0,7),c={};
  S.movs.forEach(function(m){if(m.tipo==='gasto'&&cuenta(m)&&m.ref!=='deuda'&&m.fecha.slice(0,7)===k)c[m.categoria]=(c[m.categoria]||0)+m.monto});
  var total=0,gasto=0;S.presupuesto.forEach(function(p){total+=p.monto;gasto+=c[p.nombre]||0});
  $('pr-titulo').textContent='Presupuesto de '+MESES[+k.slice(5)-1];
  $('pr-total').textContent=L(total);$('pr-gasto').textContent=L(gasto);
  $('pr-queda').textContent=!total?'Todavía no tenés presupuesto.':(gasto<=total?'Te quedan '+L(total-gasto):'Te pasaste por '+L(gasto-total));
  var cuotas=abiertas().filter(function(d){return !d.planilla}).reduce(function(s,d){return s+Math.min(d.cuota,d.capital+d.interes)},0);
  var ap=S.aportes.reduce(function(s,f){return s+(f.bolsa?f.cuota:0)},0);
  $('pr-todo').textContent=total?'Con cuotas'+(ap?' y aportes':'')+' necesitás '+L(total+cuotas+ap)+' al mes.':'';
  $('pr-lista').innerHTML=GRUPOS.map(function(g){
    var it=S.presupuesto.filter(function(p){return p.grupo===g});if(!it.length)return '';
    var sum=it.reduce(function(s,p){return s+p.monto},0);
    return '<div class="card"><h2>'+g+' · '+L(sum)+'</h2>'+it.map(function(p){
      var v=c[p.nombre]||0,q=r2(p.monto-v),pct=p.monto>0?Math.min(100,v/p.monto*100):(v>0?100:0);
      return '<div class="item"><div class="w"><b>'+esc(p.nombre)+'</b><div class="bar'+(q<0?' mal':'')+'"><i style="width:'+Math.round(pct)+'%"></i></div><small class="'+(q<0?'out':'')+'">'+L(v)+' de '+L(p.monto)+' · '+(q<0?'te pasaste '+L(-q):'quedan '+L(q))+'</small></div><button class="mini" data-pre="'+esc(p.id)+'">Editar</button></div>'}).join('')+'</div>'}).join('');
  $('pr-pegar').hidden=S.presupuesto.length>0;
}
function formPre(p){
  prEdit=p?p.id:null;
  $('pr-ftitulo').textContent=p?'Editar '+p.nombre:'＋ Agregar un gasto fijo';
  $('pr-nombre').value=p?p.nombre:'';$('pr-monto').value=p?p.monto:'';$('pr-grupo').value=p?p.grupo:'Hogar';
  $('pr-quitar').hidden=!p;$('pr-form').open=!!p;
  if(p)$('pr-form').scrollIntoView({block:'start'});
}
function repetido(n,id){return S.presupuesto.some(function(p){return p.id!==id&&p.nombre.toLowerCase()===n.toLowerCase()})||n==='Pagar deuda'}
function guardarPre(){
  var n=$('pr-nombre').value.trim(),v=num('pr-monto');
  if(!n||!(v>=0)){toast('Poné el nombre y el monto');return}
  if(repetido(n,prEdit)){toast('Ya hay uno con ese nombre');return}
  if(cambiar(function(){
    var p=S.presupuesto.filter(function(x){return x.id===prEdit})[0];
    if(!p){p={id:uid()};S.presupuesto.push(p)}
    else if(p.nombre!==n)S.movs.forEach(function(m){if(m.tipo==='gasto'&&m.categoria===p.nombre)m.categoria=n});
    p.nombre=n;p.monto=v;p.grupo=$('pr-grupo').value;
  })){formPre(null);toast('Presupuesto guardado')}
}
function quitarPre(){
  var p=S.presupuesto.filter(function(x){return x.id===prEdit})[0];
  if(p&&confirm('¿Quitar "'+p.nombre+'" del presupuesto? Lo anotado se queda.'))
    if(cambiar(function(){S.presupuesto=S.presupuesto.filter(function(x){return x.id!==p.id})}))formPre(null);
}
function cargarLista(){
  var nuevos=[],mal=null;
  $('pr-texto').value.split('\n').forEach(function(l){
    if(!l.trim())return;
    var a=l.split(';').map(function(s){return s.trim()});
    var g=GRUPOS.filter(function(x){return x.toLowerCase()===(a[0]||'').toLowerCase()})[0];
    var v=parseFloat(String(a[2]||'').replace(/[L,\s]/g,''));
    var n=(a[1]||'').slice(0,30);
    if(!g||!n||!(v>=0)||repetido(n)||nuevos.some(function(p){return p.nombre.toLowerCase()===n.toLowerCase()})){mal=mal||l;return}
    nuevos.push({id:uid(),grupo:g,nombre:n,monto:r2(v)});
  });
  if(mal){toast('Revisá esta línea: '+mal);return}
  if(!nuevos.length){toast('Pegá la lista primero');return}
  if(cambiar(function(){S.presupuesto=S.presupuesto.concat(nuevos)})){$('pr-texto').value='';$('pr-pegar').open=false;toast('Lista cargada')}
}

/* ---- deudas ---- */
/* días que hay para pagar si se compra en la fecha f (lo del día de corte entra al siguiente) */
function diasPara(f){
  var c=S.cfg.corte,v=S.cfg.vence;
  var corte=new Date(f.getFullYear(),f.getMonth()+(f.getDate()<c?0:1),c);
  var vence=new Date(corte.getFullYear(),corte.getMonth()+(v>c?0:1),v);
  return Math.round((vence-f)/864e5);
}
function consejoTarjeta(){
  var c=S.cfg.corte,n=new Date();
  /* tramos desde el día de corte (esas compras ya entran al siguiente), sobre un mes de 31 días */
  var tr=[[c,c+9,'✅ Mejor momento'],[c+10,c+19,'👍 Bien'],[c+20,c+30,'⚠️ Poco tiempo']];
  var filas=tr.map(function(t){
    var d1=((t[0]-1)%31)+1,d2=((t[1]-1)%31)+1;
    var f=function(d){return diasPara(new Date(2027,d>=c?0:1,d))};
    return '<div class="item"><div class="w"><b>Del '+d1+' al '+d2+'</b><br><small>'+t[2]+'</small></div><b>'+f(d2)+' a '+f(d1)+' días</b></div>'}).join('');
  return '<h2 style="margin-top:14px">¿Cuándo conviene usarla?</h2><p><b>Si comprás hoy, tenés '+diasPara(new Date(n.getFullYear(),n.getMonth(),n.getDate()))+' días para pagar.</b></p>'+filas+'<p class="mut">Sirve si pagás la factura completa. Los días son aproximados.</p>';
}
function paintDeudas(){
  var a=abiertas();
  $('d-mes').textContent=L(a.reduce(function(s,d){return s+Math.min(d.cuota,d.capital+d.interes)},0));
  $('d-falta').textContent=L(a.reduce(function(s,d){return s+d.capital},0));
  $('d-lista').innerHTML=S.deudas.length?S.deudas.slice().sort(function(x,y){return (x.capital<=0.5)-(y.capital<=0.5)||x.dia-y.dia}).map(function(d){
    var p=d.inicial>0?Math.round((1-d.capital/d.inicial)*100):0;
    return '<div class="item"><div class="w"><b>'+esc(d.nombre)+'</b><div class="bar"><i style="width:'+Math.max(0,Math.min(100,p))+'%"></i></div><small>'+(d.capital>0.5?'Falta '+L(d.capital)+' · '+L(d.cuota)+' el día '+esc(d.dia)+' · '+esc(d.cuotas)+' cuotas'+(d.planilla?' · planilla':''):'Pagada ✓')+'</small></div><button class="mini" data-deuda="'+esc(d.id)+'">Editar</button><button class="x" data-quitar="'+esc(d.id)+'" aria-label="Quitar deuda">✕</button></div>'}).join(''):'<p class="mut">Sin deudas.</p>';
  var t=tarjeta(), tarde=t.pend>0&&hoy()>t.vence;
  $('tarjeta').innerHTML=(t.pend>0?'<p class="'+(tarde?'out':'')+'"><b>Por pagar: '+L(t.pend)+'</b><br>'+(tarde?'Venció el ':'Antes del ')+t.vence+'</p>':'<p>No tenés factura pendiente.</p>')+'<p class="mut">Compras que entran al próximo corte: '+L(t.ciclo)+'</p>'+consejoTarjeta();
}
var deudaEdit=null;
function formDeuda(d){
  deudaEdit=d?d.id:null;
  $('d-titulo').textContent=d?'Editar '+d.nombre:'＋ Agregar una deuda nueva';
  var v=d?[d.nombre,d.capital,d.cuota,d.cuotas,d.dia,d.interes||'']:['','','','','',''];
  ['d-nombre','d-capital','d-cuota','d-plazo','d-dia','d-interes'].forEach(function(i,n){$(i).value=v[n]});
  $('d-como').value=d&&d.planilla?'planilla':'';$('d-entro').value='';$('d-zentro').hidden=!!d;
  $('nueva').open=!!d;
  if(d)$('nueva').scrollIntoView({block:'start'});
}
function guardarDeuda(){
  var n=$('d-nombre').value.trim(),cap=num('d-capital'),cuota=num('d-cuota'),plazo=parseInt($('d-plazo').value,10),dia=parseInt($('d-dia').value,10),int=num('d-interes')||0,entro=$('d-entro').value;
  var vieja=deudaEdit&&S.deudas.filter(function(x){return x.id===deudaEdit})[0];
  var pagada=vieja&&cap===0;
  if(!n||!(cap>0||pagada)||!(cuota>0)||!(plazo>0||pagada)||!(dia>=1&&dia<=31)){toast('Faltan datos de la deuda');return}
  if(cambiar(function(){
    var d=deudaEdit&&S.deudas.filter(function(x){return x.id===deudaEdit})[0];
    if(!d){d={id:uid(),inicial:cap};S.deudas.push(d);
      if(entro)S.movs.push({id:uid(),tipo:'prestamo',categoria:'Préstamo recibido: '+n,bolsa:entro,monto:cap,fecha:hoy(),nota:'',creado:Date.now()});}
    d.nombre=n;d.capital=cap;d.inicial=Math.max(d.inicial||0,cap);d.cuota=cuota;d.cuotas=pagada?0:plazo;d.dia=dia;d.interes=Math.max(0,int);d.planilla=$('d-como').value==='planilla';
  })){formDeuda(null);toast('Deuda guardada')}
}

/* ---- ajustes ---- */
function pintarColor(){
  var c=COLORES[S.cfg.color]||COLORES.azul,s=document.documentElement.style;
  s.setProperty('--c',c[0]);s.setProperty('--bg',c[1]);s.setProperty('--on',c[2]);
  document.querySelector('meta[name=theme-color]').content=c[0];
}
function paintSaldos(){
  Array.prototype.forEach.call(document.querySelectorAll('.saldos'),function(el){
    el.innerHTML=BOLSAS.map(function(b){return '<label>'+NOM[b]+'<input type="number" inputmode="decimal" step="0.01" data-saldo="'+b+'" value="'+(S.base?saldo(b):'')+'"></label>'}).join('')+'<button class="btn" data-saldos>Guardar saldos</button>';});
}
function guardarSaldos(btn){
  var v={},ok=true;
  Array.prototype.forEach.call(btn.parentNode.querySelectorAll('[data-saldo]'),function(i){var n=parseFloat(i.value);if(!isFinite(n))ok=false;v[i.dataset.saldo]=r2(n)});
  if(!ok){toast('Llená los tres (poné 0 si no hay)');return}
  if(cambiar(function(){var b={};BOLSAS.forEach(function(k){b[k]=r2(v[k]-neto(k))});S.base=b;})){toast('Saldos guardados');if(view==='inicio')show('anotar')}
}
function paintAjustes(){
  $('colores').innerHTML=Object.keys(COLORES).map(function(k){return '<button data-color="'+k+'" class="'+(k===S.cfg.color?'on':'')+'" style="background:'+COLORES[k][0]+'" aria-label="'+k+'"></button>'}).join('');
  $('c-out').value=S.cfg.catOut.join('\n');$('c-in').value=S.cfg.catIn.join('\n');$('corte').value=S.cfg.corte;$('vence').value=S.cfg.vence;
  paintSaldos();
}
function copia(){
  var antes=S.copia;S.copia=Date.now();
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S,null,1)],{type:'application/json'}));
  a.download='bolsillo-copia-'+hoy()+'.json';document.body.appendChild(a);a.click();a.remove();
  if(!save())S.copia=antes;
  toast('Copia guardada en Descargas');render();
}
/* acepta solo copias bien formadas; devuelve null si no */
function revisar(o){
  if(!o||o.app!=='Bolsillo'||o.v!==2||!Array.isArray(o.movs)||!Array.isArray(o.deudas)||!o.cfg||!Array.isArray(o.cfg.catIn)||!Array.isArray(o.cfg.catOut))return null;
  var ok=o.movs.every(function(m){return m&&typeof m.monto==='number'&&/^\d{4}-\d\d-\d\d$/.test(m.fecha)})&&
    o.deudas.every(function(d){return d&&typeof d.capital==='number'&&typeof d.cuota==='number'})&&
    (o.base===null||BOLSAS.every(function(b){return typeof o.base[b]==='number'}));
  if(ok&&!o.aportes)o.aportes=[];
  ok=ok&&Array.isArray(o.aportes)&&o.aportes.every(function(f){return f&&typeof f.saldo==='number'&&(!f.bolsa||BOLSAS.indexOf(f.bolsa)>=0)});
  if(ok&&!o.presupuesto)o.presupuesto=[];
  ok=ok&&Array.isArray(o.presupuesto)&&o.presupuesto.every(function(p){return p&&typeof p.monto==='number'&&typeof p.nombre==='string'&&GRUPOS.indexOf(p.grupo)>=0});
  return ok?o:null;
}
$('file').addEventListener('change',function(){
  var f=this.files[0];this.value='';if(!f)return;
  var r=new FileReader();r.onload=function(){
    var o=null;try{o=revisar(JSON.parse(r.result))}catch(e){}
    if(!o){toast('Ese archivo no es una copia de Bolsillo');return}
    if(S.movs.length&&!confirm('Esto reemplaza lo que hay ahora en el celular. ¿Seguir?'))return;
    var antes=S,eraRoto=roto;S=o;roto=false;
    if(!save()){S=antes;roto=eraRoto;return}
    pintarColor();limpiar();toast('Datos recuperados');show(S.base?'anotar':'inicio');
  };r.readAsText(f);
});

/* ---- navegación ---- */
var view='anotar';
function render(){
  $('total').textContent=S.base?L(BOLSAS.reduce(function(s,b){return s+saldo(b)},0)):'—';
  BOLSAS.forEach(function(b){$('p-'+b).textContent=S.base?L(saldo(b)):'—'});
  if(view==='anotar'){paintForm();$('ultimos').innerHTML=lista(S.movs.slice().sort(orden).slice(0,5),'Todavía nada.');
    $('aviso').hidden=!(S.movs.length&&Date.now()-S.copia>7*864e5);}
  if(view==='resumen')paintResumen();
  if(view==='deudas')paintDeudas();
  if(view==='presupuesto')paintPresupuesto();
  if(view==='ajustes')paintAjustes();
  if(view==='inicio')paintSaldos();
}
function show(v){view=v;['inicio','anotar','resumen','presupuesto','deudas','ajustes'].forEach(function(k){$('v-'+k).hidden=k!==v});
  Array.prototype.forEach.call(document.querySelectorAll('nav button'),function(b){b.className=b.dataset.view===v?'on':''});
  document.querySelector('nav').hidden=v==='inicio';render();scrollTo(0,0)}
document.addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;var d=b.dataset;
  if(d.view)show(d.view);
  else if(b.id==='gear'){if(view!=='inicio')show('ajustes')}
  else if(d.k){F[d.k]=d.v;
    if(d.k==='cat'){F.pago=null;if(d.v==='Pagar deuda')F.bolsa='banco';
      else if(F.tipo==='gasto'){var it=S.presupuesto.filter(function(p){return p.nombre===d.v})[0];
        if(it&&it.grupo==='Academia')F.bolsa='academia';else if(F.bolsa==='academia')F.bolsa='efectivo'}}
    if(d.k==='pago'){var x=abiertas().filter(function(q){return q.id===d.v})[0];var t=tarjeta();$('monto').value=x?r2(Math.min(x.cuota,x.capital+x.interes)):(t.pend||t.ciclo)}
    paintForm()}
  else if(b.parentNode.id==='tipo'){F.tipo=d.v;F.cat=null;F.pago=null;paintForm()}
  else if(b.id==='guardar')guardar();
  else if(d.borrar)borrar(d.borrar);
  else if(b.id==='d-add')guardarDeuda();
  else if(d.deuda)formDeuda(S.deudas.filter(function(x){return x.id===d.deuda})[0]);
  else if(d.aportar)aportar(d.aportar);
  else if(d.pre)formPre(S.presupuesto.filter(function(x){return x.id===d.pre})[0]);
  else if(b.id==='pr-guardar')guardarPre();
  else if(b.id==='pr-quitar')quitarPre();
  else if(b.id==='pr-cargar')cargarLista();
  else if(d.editar)formAporte(fondo(d.editar));
  else if(b.id==='ap-guardar')guardarAporte();
  else if(b.id==='ap-quitar')quitarAporte();
  else if(d.quitar){var q=S.deudas.filter(function(x){return x.id===d.quitar})[0];
    if(q&&confirm('¿Quitar la deuda "'+q.nombre+'"? Los pagos ya anotados se quedan.'))if(cambiar(function(){S.deudas=S.deudas.filter(function(x){return x.id!==d.quitar})}))formDeuda(null)}
  else if(d.color){cambiar(function(){S.cfg.color=d.color});pintarColor()}
  else if(b.hasAttribute('data-saldos'))guardarSaldos(b);
  else if(b.hasAttribute('data-copia'))copia();
  else if(b.hasAttribute('data-recuperar'))$('file').click();
  else if(b.id==='c-save'){var l=function(i){return $(i).value.split('\n').map(function(s){return s.trim()}).filter(Boolean)};var o=l('c-out'),i=l('c-in');
    if(!o.length||!i.length){toast('Dejá al menos una de cada una');return}
    if(cambiar(function(){S.cfg.catOut=o;S.cfg.catIn=i}))toast('Categorías guardadas')}
  else if(b.id==='t-save'){var c=parseInt($('corte').value,10),v=parseInt($('vence').value,10);
    if(!(c>=2&&c<=28&&v>=1&&v<=28)){toast('Usá días entre 2 y 28');return}
    if(cambiar(function(){S.cfg.corte=c;S.cfg.vence=v}))toast('Fechas guardadas')}
});
$('mes').addEventListener('change',function(){mes=this.value;paintResumen()});
document.addEventListener('visibilitychange',function(){if(!document.hidden){if(!$('monto').value)$('fecha').value=hoy();render()}});
pintarColor();$('fecha').value=hoy();show(S.base?'anotar':'inicio');
if(roto)toast('No se pudieron leer tus datos. Recuperá una copia.');
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
})();
