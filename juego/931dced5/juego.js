"use strict";
{
const $=id=>document.getElementById(id),root=$('g'),view=$('c'),TAU=Math.PI*2,R=Math.random;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,azar=l=>l[R()*l.length|0];
const calma=matchMedia('(prefers-reduced-motion:reduce)');

/* ================= Puente con la app =================
   Dentro de la app de iPhone hay un canal nativo para vibrar, comprar, compartir y guardar.
   En la web no existe y cada función tiene su plan B. */
const app=window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.juego;
const nativo=(que,datos={})=>{try{return app?Promise.resolve(app.postMessage({que,...datos})).catch(()=>null):Promise.resolve(null)}catch(e){return Promise.resolve(null)}};
const vibra=(tipo,f=1)=>{if(app)nativo('vibra',{tipo,f:+f.toFixed(2)});else if(tipo==='banda')return;else if(navigator.vibrate&&!calma.matches)try{navigator.vibrate({golpe:8,remate:20,gol:32,pierde:40,glup:14,cristal:36,crac:[30,30,60]}[tipo]||8)}catch(e){}};

/* ================= Partida guardada ================= */
const G={t:0,mudo:false,dientes:0,partidas:0,tiene:[],puesto:{color:'cripta',palo:'hueso',disco:'disco',mesa:'losa'},
  pro:false,plan:'',reto:{n:0,total:0,ronda:0},record:0,racha:0,ultimo:0,perdon:-9,regalo:false,mundos:[0,0,0,0,0,0,0,0,0,0],lugar:0,abre:[],todo:false,cobros:[],idioma:'',nombre:''};   // mundos: rivales vencidos en cada uno
function guardar(){G.t=Date.now();const json=JSON.stringify(G);try{localStorage.setItem('hueso-duro',json)}catch(e){}nativo('guarda',{json})}
/* Dos partidas del mismo jugador, por ejemplo la de este iPhone y la de su iCloud: manda la que más ha jugado y de la otra no se pierde nada */
const mundosDe=o=>Array.isArray(o.mundos)?o.mundos:[o.campeon?5:clamp(o.mejor|0,0,4)];   // partidas de antes de que hubiera mundos
function funde(a,b){
  if(!a||!b)return a||b;const v=o=>(o.partidas||0)*1e14+(o.t||0),m=v(b)>v(a)?b:a,o=m===a?b:a,junta=k=>[...new Set([...(m[k]||[]),...(o[k]||[])])];
  return{...m,mundos:MUNDOS.map((_,i)=>Math.max(mundosDe(m)[i]||0,mundosDe(o)[i]||0)),tiene:junta('tiene'),abre:junta('abre'),cobros:junta('cobros').slice(-40),record:Math.max(m.record||0,o.record||0),nombre:m.nombre||o.nombre||'',idioma:m.idioma||o.idioma||''};
}
function cargar(o){
  if(!o||typeof o!=='object')return;
  for(const c in G)if(o[c]!=null&&typeof o[c]===typeof G[c])G[c]=c==='puesto'||c==='reto'?{...G[c],...o[c]}:o[c];
  G.mundos=MUNDOS.map((_,i)=>clamp(mundosDe(o)[i]|0,0,5));G.lugar=clamp(G.lugar|0,0,MUNDOS.length-1);for(const c of['tiene','cobros','abre'])if(!Array.isArray(G[c]))G[c]=[];
  repasa();
}
/* Nadie lleva puesto lo que no es suyo: si el pase caduca, sus piezas vuelven a la tienda */
function repasa(){for(const c in TIENDA){const it=TIENDA[c].find(t=>t[0]===G.puesto[c]);if(!it||!mio(c,it[0],it[2]))G.puesto[c]=TIENDA[c][0][0]}}
const mio=(cat,id,p)=>p===0||G.tiene.includes(cat+':'+id)||G.pro&&(p<0||p>=200);   // el pase trae las suyas y también las raras

const NIVEL=[];                                           // de Fácil a Brutal; los nombres los pone ponIdioma
const APAGAN=[0,4,1,3,2];                                 // orden en que faltan tus dientes cuando empiezas con menos de cinco

/* ================= Reto del día =================
   El mismo para todo el mundo: la fecha decide la pega. Un intento que cuenta y tres dientes. */
const PEGAS={farol:{},cabezon:{},queso:{},aire:{},uva:{},hielo:{},corto:{}};   // disco que alumbra, pieza especial, queso gigante, viento, uva, mesa helada y palo roído
const DIA0=Date.UTC(2026,11,22),DIA=864e5;
const ESCALON=[1,3,4];                                   // rondas por las que pasa el reto, dentadura a dentadura
const hoy=()=>{const d=new Date();return Math.max(1,Math.floor((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-DIA0)/DIA)+1)};
function pegaDe(n){
  const d=new Date(DIA0+(n-1)*DIA);if(d.getUTCMonth()===11&&d.getUTCDate()===31)return{id:'uva',n:L.pegas.uvas[0],d:L.pegas.uvas[1]};
  const l=Object.keys(PEGAS),sem=Math.floor((n-1)/7);
  if(sem){let s=sem*7919%2147483647;for(let i=l.length-1;i>0;i--){s=s*16807%2147483647;const j=s%(i+1);[l[i],l[j]]=[l[j],l[i]]}}   // cada semana, las siete en otro orden
  const id=l[(n-1)%7];return{id,...PEGAS[id]};
}
const mundoDe=n=>(n-1)%MUNDOS.length;                      // cada día toca un animal, y así se prueban también los de pago
const PREMIOS=[10,15,20,25,30,40,60];                      // dientes de premio según los días seguidos; al octavo se vuelve a empezar
const premio=r=>PREMIOS[(Math.max(1,r)-1)%7];
/* La racha perdona un día suelto, una vez por semana. perdon es el último día en que hizo falta */
const perdona=n=>G.racha>0&&G.ultimo===n-2&&n-G.perdon>=7;
const racha=()=>G.ultimo>=hoy()-1||perdona(hoy())?G.racha:0;

/* ================= Tienda =================
   [clave, nombre, precio en dientes]; el nombre lo pone ponIdioma. 0 viene de serie y -1 solo sale con el Seguro dental, que abre todo.
   Nueve por pestaña: tres con dientes, tres raras que cuestan muchos y tres del Pase, que son las mejores. */
const TIENDA={
  palo:[['hueso','',0],['espina','',40],['cepillo','',90],['pan','',200],['llave','',300],['jamon','',400],['rayo','',-1],['guitarra','',-1],['cetro','',-1]],
  disco:[['disco','',0],['galleta','',40],['ojo','',90],['queso','',200],['uva','',300],['moneda','',400],['fuego','',-1],['bomba','',-1],['dentadura','',-1]],
  mesa:[['losa','',0],['ataud','',40],['azulejo','',90],['billar','',200],['ajedrez','',300],['hielo','',400],['lava','',-1],['galaxia','',-1],['arana','',-1]],
  color:[['cripta','',0],['ambar','',40],['noche','',90],['bosque','',200],['infierno','',300],['neon','',400],['discoteca','',-1],['aurora','',-1],['oro','',-1]]
};
/* Qué hace cada pieza. En el reto del día no cuenta ninguna: ahí todos juegan igual.
   Palos: ancho, fuerza y efecto de 1 a 5, y un poder p */
const PALOS={
  hueso:{a:3,f:3,e:3},
  espina:{a:2,f:3,e:5,p:'curva'},
  cepillo:{a:4,f:2,e:3},
  pan:{a:5,f:2,e:2},
  llave:{a:3,f:3,e:4,p:'propina'},
  jamon:{a:3,f:5,e:2,p:'mazo'},
  rayo:{a:3,f:4,e:4,p:'rayo'},
  guitarra:{a:4,f:4,e:4,p:'aturde'},
  cetro:{a:5,f:4,e:5,p:'escudo'}
};
const DISCOS={
  disco:{},galleta:{vel:.93},ojo:{guia:1},
  queso:{r:.165},uva:{r:.105,lio:1.18},moneda:{extra:2},
  fuego:{acel:1.2},bomba:{mareo:1},dentadura:{muerde:.2}
};
const MESAS={
  losa:{},ataud:{ban:.78},azulejo:{vel:1.06},
  billar:{vel:.90},ajedrez:{ban:1.06},hielo:{vel:1.14},
  lava:{rem:1.25},galaxia:{curva:1},arana:{frena:.82}
};
const FICHAS={palo:PALOS,disco:DISCOS,mesa:MESAS};
/* Lo que se paga con dinero. En la app el precio lo pone la App Store; estos son los de la web */
const BOLSAS=[['bolsa1','',120],['bolsa2','',400],['bolsa3','',1000]];
const precios={anual:'',siempre:'',bolsa1:'',bolsa2:'',bolsa3:'',prueba:0};   // prueba: días gratis del pase anual, si los activas en App Store Connect
const VELA=15;                                            // lo que cuesta seguir con un diente postizo

/* ================= Medidas =================
   Mesa de 2 de ancho por LEN de largo. Una unidad de largo son ZK de ancho. GROSOR: medio palo. XK: metros de la escena 3D por unidad de ancho.
   Para ensanchar la mesa basta con XK: EST pasa a la mesa nueva las medidas que se afinaron con la de .76, así el disco, los palos y las bocas no cambian de tamaño.
   BOCA: hasta dónde llega la boca; más allá, en las esquinas, el disco rebota a la altura de FONDO */
const LEN=6.2,XK=1,EST=.76/XK,ZK=5.54/LEN/XK,PASO=1/120,GROSOR=.125*EST,YZ=.85,BOCA=.74/XK,FONDO=.134;   // YZ: dónde descansa tu palo
const ANCHA=1.3;                                          // entre dos la mesa es más ancha: su medio ancho, cuando el de la normal es 1
const CERCA=.42,LEJOS=2.8;                                // hasta dónde puedes mover tu palo, atrás y adelante

/* ================= Estado ================= */
let fase='titulo',pausa=false,sucio=true,tiempo=0,cola=[],lento=1,rally=0,golpes=0,remates=0;
let modo='torneo',ronda=0,fiero=1,vuelta=0,total=0,num=1,pega=null,viento=0;
/* Los dientes, de izquierda a derecha: dEl los del rival y dYo los tuyos. dientes y velas dicen cuántos quedan de cada fila */
let dEl=[1,1,1,1,1],dYo=[1,1,1,1,1],dientes=5,velas=5,velasMax=5;
const ponDientes=n=>{dientes=n;dEl=[1,1,1,1,1];for(let i=0;i<5-n;i++)dEl[[2,4,0,3,1][i]]=0},ponVelas=n=>{velas=n;dYo=[1,1,1,1,1];for(let i=0;i<5-n;i++)dYo[APAGAN[i]]=0};
const KC={on:0,w:0,r:0};                                  // la cámara del K.O.: 0 en su sitio, 1 dentro de la boca, 2 de retrato. w y r, cuánto lleva de cada una
let temblor=0,vuela=null,habla=0,gesto='normal',gestoT=0,parpadeo=2;
const mira={x:0,y:.3};
const yo={x:0,z:YZ,vx:0,vz:0,w:.25*EST,tx:0,tz:YZ,golpe:0};
const el={x:0,z:LEN-.3,vx:0,w:.25,tx:0,visto:false,reac:0,err:0,hay:true,carga:0,suj:0,bravo:false,aturde:0,mareo:0,bx:0,bv:0,hx:0,hv:0};
const disco={x:0,z:3,vx:0,vz:0,r:.13,giro:0,pasa:false,traga:0,hay:false,alto:0,rot:0,vr:0,halo:false,bandas:0,remate:false,buzo:false,salta:0,st:0,fren:false};
let huevos=[],charcos=[],tintas=[];                       // lo que cada mundo deja por la mesa
let cosas=[];                                             // partículas
const luego=(s,f)=>cola.push({t:s,f});
const poner=(n,t)=>{gesto=n;gestoT=t};
const esReto=()=>modo==='reto'||modo==='practica';
const hay=id=>!!pega&&pega.id===id;
const jugando=()=>fase!=='titulo'&&fase!=='tienda'&&fase!=='niveles';
const discoDe=()=>hay('queso')?'queso':hay('uva')?'uva':G.puesto.disco;
const mesaDe=()=>{const m=hay('hielo')?'hielo':G.puesto.mesa;return m==='losa'?'casa:'+casa().tipo:m};
/* las reglas de las piezas que llevas; en el reto y entre dos, las de serie */
const deSerie=()=>esReto()||modo==='duo';
const miPalo=()=>deSerie()?PALOS.hueso:PALOS[G.puesto.palo],miDisco=()=>deSerie()?DISCOS.disco:DISCOS[G.puesto.disco],miMesa=()=>deSerie()?MESAS.losa:MESAS[G.puesto.mesa];
/* Contador anónimo: qué se juega y dónde se atasca la gente. Sale por la app (Analytics.swift), que descarta lo que no esté en su lista, y solo si el jugador lo acepta.
   permiso: 'si', 'no', '' si falta preguntarle o undefined fuera de la app, donde no se mide nada */
let permiso=window.__permiso;const nivel_=()=>({level:lugar*5+ronda+1,infernal:modo==='infernal'}),tipoReto=()=>duelo?'duel':modo==='reto'?'daily':'practice';
const mide=(ev,datos={})=>{nativo('mide',{ev,datos:Object.fromEntries(Object.entries(datos).map(([k,v])=>[k,typeof v==='boolean'?v?'si':'no':String(v)]))})};
/* ================= Los diez mundos =================
   Cada mundo es un animal, un color, un truco y cinco rivales, de Fácil a Brutal.
   Para añadir otro: una entrada aquí, sus textos en textos/ y su cabeza en modelos.py, con un color que no esté en la lista.

   c: el color del mundo · p: la piel del rival, un tono más clara · o: la letra va en negro (1) o solo la pequeña (2)

   Rival: [gorro, ajustes]. Su nombre y sus dos frases están en textos/, un archivo por idioma

   Números de cada rival. w: medio ancho de su palo · tiro: velocidad a la que devuelve · mano: lo rápido
   que se mueve · reac: segundos que tarda en verla · err: puntería al interceptar · esquina, banda, curva
   y fuerte: probabilidad de cada tipo de tiro · truco: cada cuánto usa el truco de su mundo */
const NUM=[
  {w:.24,tiro:5.3,mano:2.0,reac:.25,err:.39,esquina:.35,banda:.08,curva:.05,fuerte:0,truco:.3},
  {w:.27,tiro:6.0,mano:2.2,reac:.225,err:.37,esquina:.45,banda:.15,curva:.08,fuerte:.06,truco:.35},
  {w:.29,tiro:6.6,mano:2.6,reac:.19,err:.32,esquina:.5,banda:.18,curva:.14,fuerte:.14,truco:.4},
  {w:.27,tiro:7.9,mano:3.2,reac:.16,err:.238,esquina:.62,banda:.28,curva:.16,fuerte:.3,truco:.45},
  {w:.275,tiro:8.4,mano:3.7,reac:.14,err:.225,esquina:.65,banda:.3,curva:.26,fuerte:.3,truco:.48}];
const NUM0=[                                              // las calaveras, que son la puerta de entrada, van a mano
  {w:.25,tiro:4.9,mano:1.7,reac:.26,err:.40,esquina:.25,banda:.05,curva:0,fuerte:0,truco:0},
  {w:.34,tiro:5.7,mano:1.9,reac:.24,err:.40,esquina:.45,banda:.15,curva:0,fuerte:.05,truco:0},
  {w:.26,tiro:6.1,mano:2.4,reac:.2,err:.32,esquina:.5,banda:.15,curva:.36,fuerte:.05,truco:0},
  {w:.26,tiro:7.6,mano:3.1,reac:.165,err:.24,esquina:.6,banda:.25,curva:.1,fuerte:.3,truco:0},
  {w:.28,tiro:8.3,mano:3.8,reac:.14,err:.215,esquina:.65,banda:.3,curva:.28,fuerte:.28,truco:0}];
const MUNDOS=[
 {tipo:'calavera',c:0xF5431D,p:0xF3EADB,peaje:0,r:[
  ['aceituna'],
  ['jamon',{palo:'jamon'}],
  ['halo'],
  ['gafas'],
  ['corona']]},
 {tipo:'gato',c:0x2B45D4,p:0x3F5AEA,peaje:0,truco:'amago',r:[
  ['gorrito'],
  ['ajo'],
  ['melena',{w:.32}],
  ['casco',{palo:'sierra'}],
  ['sable']]},
 {tipo:'pato',c:0xFFC21A,p:0xFFCB2E,o:1,peaje:0,truco:'bucea',r:[
  ['venda'],
  ['pirata'],
  ['boina',{curva:.32}],
  ['negra'],
  ['brava']]},
 {tipo:'vaca',c:0x7A4430,p:0x93553C,peaje:300,truco:'embiste',r:[
  ['merengue'],
  ['lata',{w:.33,mano:1.9}],
  ['sarten'],
  ['carreras',{tiro:8.5,mano:3.6}],
  ['cuernos']]},
 {tipo:'rana',c:0x1F9B57,p:0x2FB46B,o:2,peaje:350,truco:'salta',r:[
  ['panuelo'],
  ['orejas'],
  ['rulos'],
  ['serpiente',{curva:.34}],
  ['peluquin']]},
 {tipo:'pinguino',c:0x9CD2EA,p:0xB2E0F3,o:1,peaje:400,truco:'ventisca',r:[
  ['pajarita'],
  ['minero',{palo:'pala'}],
  ['tomate'],
  ['chistera'],
  ['candado']]},
 {tipo:'pulpo',c:0x6B34A8,p:0x7F45C2,peaje:450,truco:'tinta',r:[
  ['boina'],
  ['pincel'],
  ['detective'],
  ['marinero'],
  ['cinta']]},
 {tipo:'gallina',c:0xFF8420,p:0xFF9438,o:1,peaje:500,truco:'huevos',r:[
  ['frito'],
  ['conejo'],
  ['grenas',{curva:.3}],
  ['gafas'],
  ['corona']]},
 {tipo:'cerdo',c:0xF59BB0,p:0xFAAEBF,o:1,peaje:550,truco:'barro',r:[
  ['cocinero'],
  ['lazo'],
  ['cinta'],
  ['antifaz'],
  ['corona']]},
 {tipo:'marciano',c:0xB4DD12,p:0xC2E92A,o:1,peaje:600,truco:'agujero',r:[
  ['pecera'],
  ['boxeo'],
  ['doctor'],
  ['nazar'],
  ['corona']]}
];
/* Cada mundo aprieta un poco más que el anterior. El truco de cada uno ya suma dificultad: AFINA la compensa (menos de 1, rival más blando) */
const AFINA={gato:1.05,rana:1.02,pulpo:.97,gallina:.92,cerdo:.88,marciano:.90};
for(const l of[NUM,NUM0])l.forEach((q,i)=>{q.tiro*=[1.10,1.20,1.36,1.42,1.50][i];q.mano*=[1,1.05,1.15,1.28,1.36][i];q.err*=[1.25,1.15,.96,.88,.78][i]});      // con la dentadura de cinco hay que rematar más veces: tiran más fuerte y fallan más, y la partida dura lo mismo
MUNDOS.forEach((w,m)=>{const d=1+.018*Math.max(0,m-1),k=AFINA[w.tipo]||1;w.r=w.r.map(([gorro,mas={}],i)=>{
  const b=m?NUM[i]:NUM0[i],q={...b,...mas};if(m){q.tiro*=d*(k+1)/2;q.mano*=d*k;q.reac/=d*k;q.err/=d*k}return{...q,gorro}})});
let lugar=0;const casa=()=>MUNDOS[lugar],riv=(i=ronda,m=lugar)=>MUNDOS[m].r[i],hayTruco=t=>modo!=='duo'&&casa().truco===t;
const ganado=m=>G.mundos[m]>=5,alcanzado=m=>G.todo||!m||ganado(m-1),abierto=m=>alcanzado(m)&&(!MUNDOS[m].peaje||G.todo||G.pro||G.abre.includes(m));
/* ================= Idiomas =================
   Ningún texto que lea el jugador vive en el código: están en textos/<idioma>.json, con la misma forma en los diez.
   dice('clave',{n:3}) devuelve la frase en el idioma puesto. «{n} gol|{n} goles» son singular y plural, y los elige n */
const IDIOMAS=[['en','English'],['es','Español'],['pt-BR','Português'],['fr','Français'],['de','Deutsch'],['it','Italiano'],['nl','Nederlands'],['ja','日本語'],['ko','한국어'],['zh-Hant','繁體中文']];
let L=null,cod='en',plural=null,cifras=null;
const cuadra=c=>{c=String(c||'').toLowerCase();return/^zh/.test(c)?'zh-Hant':/^pt/.test(c)?'pt-BR':(IDIOMAS.find(q=>q[0]===c.slice(0,2))||[])[0]};
/* Manda el que elija el jugador; si no ha elegido, el de la app, que es el del iPhone; y si no está entre los diez, inglés */
const idiomaDe=()=>TEXTOS[G.idioma]?G.idioma:cuadra(window.__idioma)||[...(navigator.languages||[navigator.language])].map(cuadra).find(Boolean)||'en';
const num_=n=>typeof n==='number'?cifras.format(n):n;
function dice(k,d){
  let s=L.ui[k];if(s===undefined)s=TEXTOS.en.ui[k]||k;
  if(!d)return s;
  if(s.includes('|')){const f=s.split('|');s=f[plural.select(d.n)==='one'?0:f.length-1]}
  return s.replace(/\{(\w+)\}/g,(m,c)=>c in d?num_(d[c]):m);
}
function ponIdioma(c){
  cod=c;L=TEXTOS[c];plural=new Intl.PluralRules(c);cifras=new Intl.NumberFormat(c);document.documentElement.lang=c;document.title=marca();
  L.nivel.forEach((t,i)=>{NIVEL[i]=t});
  for(const k in PEGAS)[PEGAS[k].n,PEGAS[k].d]=L.pegas[k];
  for(const s in TIENDA)for(const it of TIENDA[s]){const q=[].concat(L.piezas[s][it[0]]);it[1]=q[0];if(FICHAS[s])FICHAS[s][it[0]].t=q[1]}
  BOLSAS.forEach((b,i)=>{b[1]=L.bolsas[i]});
  MUNDOS.forEach((w,m)=>{const q=L.mundos[m];for(const k in q)if(k!=='r')w[k]=q[k];w.r.forEach((r,i)=>{[r.n,r.di,r.fin]=q.r[i]})});
  if(!app)['anual','siempre','bolsa1','bolsa2','bolsa3'].forEach((k,i)=>{precios[k]=L.precios[i]});
  for(const e of document.querySelectorAll('[data-t]'))e.textContent=dice(e.dataset.t);
  for(const e of document.querySelectorAll('[data-ta]'))e.setAttribute('aria-label',dice(e.dataset.ta));
}
/* Japonés, coreano y chino llevan su tipografía aparte, recortada a las letras que usa el juego. Se carga solo si hace falta */
const LETRA={ja:'ja',ko:'ko','zh-Hant':'zh'},letrasYa={};
const conLetras=c=>{
  const q=LETRA[c];if(!q||letrasYa[q])return Promise.resolve();
  return new Promise(ok=>{const s=document.createElement('script');s.src=(window.__base||'')+'letras-'+q+'.js';s.onload=()=>{
    letrasYa[q]=true;const rango='U+1100-11FF,U+2E80-9FFF,U+AC00-D7AF,U+F900-FAFF,U+FE30-FE4F,U+FF00-FFEF';
    Promise.all(window.LETRAS_CJK.map(([f,w,u])=>new FontFace(f,'url('+u+')',{weight:w,unicodeRange:rango}).load().then(x=>document.fonts.add(x)))).then(ok,ok);window.LETRAS_CJK=null};s.onerror=()=>ok();document.head.append(s)});
};
function cambiaIdioma(c){return conLetras(c).then(()=>{G.idioma=c;guardar();ponIdioma(c);sucio=true})}
function eligeIdioma(){
  fase='niveles';
  ventana({titulo:dice('idioma'),extra:nodo('div','idis',...IDIOMAS.map(([c,n])=>{const b=boton(n,'',()=>cambiaIdioma(c).then(ajustes));b.lang=c;b.setAttribute('aria-pressed',c===cod);return b})),botones:[[dice('volver'),ajustes]]});
}
/* ================= Reto por enlace =================
   No hay servidor: el enlace lleva dentro el número del reto, los goles, el intento y el nombre de quien reta.
   La firma evita cambios a mano, no a quien sepa programar. Por eso un reto de otro día no cuenta para el ranking mundial. */
const SITIO=(window.__sitio||'').replace(/\/+$/,'');         // la dirección de la web de los retos; la da la app (Ajustes.sitio)
const PUB=window.__publico||null;                          // {app}: esta copia es la web donde cae quien no tiene la app
if(PUB&&!/iPhone|iPad|iPod|Mac/.test(navigator.userAgent))PUB.app='';   // en Android se juega igual, pero no hay app que ofrecer
const bytes=s=>String.fromCharCode(...new TextEncoder().encode(s)),texto_=b=>new TextDecoder().decode(Uint8Array.from(b,c=>c.charCodeAt(0)));
const firma=s=>{let h=2166136261;for(const c of bytes('hueso'+s))h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(36).padStart(4,'0').slice(-4)};
const nombreBien=s=>[...String(s||'').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').trim()].slice(0,14).join('').trim();
function cifra({n,g,i=1,q=''}){const s=[n,g,i,nombreBien(q)].join('.');return btoa(bytes(s+'.'+firma(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function descifra(c){
  try{
    const t=texto_(atob(String(c).replace(/^#/,'').replace(/-/g,'+').replace(/_/g,'/'))),k=t.lastIndexOf('.'),s=t.slice(0,k),[n,g,i,...q]=s.split('.');
    if(firma(s)!==t.slice(k+1))return null;const d={n:+n,g:+g,i:+i,q:nombreBien(q.join('.'))};
    return Number.isInteger(d.n)&&d.n>0&&d.n<=hoy()+1&&Number.isInteger(d.g)&&d.g>=0&&d.g<1000&&Number.isInteger(d.i)&&d.i>0&&d.i<1000?d:null;   // +1: puede venir de un país donde ya es mañana
  }catch(e){return null}
}
let duelo=null,intento=1,veces={n:0,v:0};                  // contra quién juegas el reto y cuántas veces lo has intentado
const otroIntento=n=>{if(n===G.reto.n)return G.reto.i=(G.reto.i||1)+1;if(veces.n!==n)veces={n,v:0};return++veces.v};   // el oficial de hoy ya cuenta como el primero
const rival_=()=>duelo.q||dice('amigo'),mayus=s=>s.charAt(0).toUpperCase()+s.slice(1);
/* Azar del reto: el mismo para todo el mundo. El tiro número 12 del rival sale igual a quien juegue ese reto, sea cuando sea y en el móvil que sea.
   Cada tiro (0), cada recepción (1) y cada saque (2) reparte el suyo, según el número del reto y el orden */
let dado=R;const van3=[0,0,0];
const baraja=s=>{s=Math.imul(s^s>>>15,0x2c1b3c6d);s=Math.imul(s^s>>>12,0x297a2d39);return(s^s>>>15)>>>0};
const tiraDado=c=>{dado=esReto()?semilla(1+baraja(num*7919+c*104729+(++van3[c])*15731)%2147483646):R};

/* ---------- retar ---------- */
const miMarca=()=>modo==='practica'&&fase==='ventana'?{n:num,g:total,i:intento,r:ronda}:{n:G.reto.n,g:G.reto.total,i:1,r:G.reto.ronda};
function reta(m=miMarca()){
  if(!G.nombre&&!sinNombre)return pideNombre(()=>reta(m));
  const enlace=SITIO?SITIO+'/'+cod+'/#'+cifra({...m,q:G.nombre}):'',f=[];for(let i=0;i<Math.min(m.g,30);i+=5)f.push('🦷'.repeat(Math.min(5,m.g-i)));
  const tx=`${marca()} · ${dice('reto_n',{n:m.n})}\n${f.join('\n')||'🥣'}\n${dice('goles',{n:m.g})} · ${pegaDe(m.n).n}. ${dice('me_ganas')}`;mide('challenge_shared');
  if(app)return nativo(enlace?'reta':'comparte',{texto:tx,enlace,titulo:dice('te_reta',{nombre:G.nombre||marca()})+' · '+dice('goles',{n:m.g}),imagen:estampa(m).im});
  if(PUB){
    if(navigator.share)return navigator.share({text:tx+'\n'+enlace}).catch(()=>{});   // todo en un texto: con el enlace aparte, hay apps que pierden una de las dos cosas
    return ventana({titulo:dice('retar'),texto:tx,botones:[[dice('copiar'),e=>copia(tx+'\n'+enlace,e)],[dice('volver'),alFinal,'atr']]});
  }
  ventana({titulo:dice('demo_t'),extra:nodo('p','globo',tx+'\n'+dice('demo_e')),botones:[[dice('demo_v'),()=>abreReto(cifra({...m,q:G.nombre}))],[dice('volver'),alFinal,'atr'],[dice('copiar'),e=>copia(tx,e),'cop']]});
}
let sinNombre=false;
function pideNombre(f,atras=alFinal){                      // una sola vez; se cambia en Idioma
  const c=nodo('input','nom');c.type='text';c.maxLength=14;c.value=G.nombre;c.placeholder=dice('nombre_p');c.autocomplete='off';c.autocapitalize='words';c.spellcheck=false;c.enterKeyHint='send';c.setAttribute('aria-label',dice('nombre_p'));
  const va=()=>{G.nombre=nombreBien(c.value);sinNombre=!G.nombre;guardar();c.blur();atras();if(f!==atras)f()};   // detrás de la hoja de compartir queda el resultado, no esta pregunta
  c.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229)va()};   // 229: el Intro que elige letras en japonés o chino no manda
  c.onblur=()=>scrollTo(0,0);                               // al esconderse el teclado, iOS puede dejar la página movida
  ventana({titulo:dice('nombre_t'),texto:dice('nombre_x'),extra:c,botones:[[dice('listo_'),va],[dice('volver'),atras,'atr']]});$('velo').classList.add('alto');setTimeout(()=>c.focus(),320);
}
async function copia(tx,e){
  let ok=false;try{await navigator.clipboard.writeText(tx);ok=true}catch(_){const a=document.createElement('textarea');a.value=tx;document.body.append(a);a.select();try{ok=document.execCommand('copy')}catch(_){}a.remove()}
  const s=e.querySelector('span')||e;s.textContent=dice(ok?'copiado':'no_copia');if(e.classList.contains('gr'))encaja_(e,s.textContent);
}
const alFinal=()=>duelo&&fase==='ventana'?finDuelo():muestraReto();

/* ---------- recibir ---------- */
let listo=false,porAbrir='';
window.alReto=c=>{porAbrir=c;if(listo)abreReto(c)};         // la app llama aquí cuando se toca un enlace
function abreReto(c){
  porAbrir='';const d=descifra(c),medias=jugando()&&fase!=='ventana',gasta=medias&&modo==='reto';if(medias&&!pausa)pausar();   // gasta: aceptar ahora cierra el intento de hoy
  const vuelve=medias?()=>{pausa=false;cerrar();pausar()}:()=>menu();
  if(!d)return ventana({titulo:dice('mal_t'),texto:dice('mal_x'),botones:[[dice('volver'),vuelve]]});
  const nombre=d.q||dice('amigo'),q=pegaDe(d.n);if(!medias){fase='niveles';ponLugar(mundoDe(d.n))}
  ventana({rotulo:dice('reto_n',{n:d.n})+' · '+q.n,titulo:mayus(dice('te_reta',{nombre})),dientes:d.g,
    texto:[mayus(dice(d.i>1?'ha_metido_i':'ha_metido',{nombre,goles:dice('goles',{n:d.g}),i:d.i})),dice('mismo_reto'),...(gasta?[dice('pausa_reto')]:cuentaHoy(d)?[dice('cuenta_hoy')]:[])].join(dice('_')),
    botones:[[dice('acepto'),()=>{pausa=false;if(gasta)apuntaReto();acepta(d)}],[dice('ahora_no'),vuelve,'x']]});
}
const cuentaHoy=d=>!PUB&&d.n===hoy()&&G.reto.n!==d.n;       // si es el de hoy y no lo has jugado, vale también como tu intento del día
function acepta(d){const of=cuentaHoy(d);intento=of?1:otroIntento(d.n);entrar(of?'reto':'practica');duelo=d;empiezaReto(d.n)}
/* Cómo ha quedado contra quien te retó */
function finDuelo(nuevo=false){                            // nuevo: acaba de terminar; si no, se vuelve a enseñar
  const d=duelo,nombre=rival_(),gana=total>d.g,emp=total===d.g,otra=()=>acepta(d);if(nuevo&&gana)fx.confeti();const mia={n:d.n,g:total,i:intento,r:ronda};
  const b=gana?[[dice('devolver'),()=>reta(mia)],[dice('otra_vez'),otra,'otr']]:[[dice('otra_vez'),otra],[dice('retar_otro'),()=>reta(mia),'com']];
  if(PUB&&PUB.app)b.push([dice('consigue'),()=>open(PUB.app,'_blank'),'amg']);b.splice(1,0,[dice('salir'),()=>menu(),'atr']);
  ventana({rotulo:dice('reto_n',{n:d.n})+' · '+pegaDe(d.n).n,titulo:mayus(dice(gana?'ganas_a':emp?'empate':'gana_el',{nombre})),marca:[[total,dice('tu')],[d.g,nombre]],
    texto:[...(gana||emp?[]:[dice('te_faltaban',{n:d.g-total+1})]),...(modo==='reto'?[dice('te_llevas_reto',{a:G.reto.total*doble(),b:G.reto.premio})]:[])].join(dice('_')),botones:b});
}

/* ================= Sonido: todo se sintetiza aquí, sin grabaciones ================= */
let ac=null,sal=null,ruidoB=null,destino=null,musG=null;
function audio(){
  try{
    if(!ac){
      const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
      ac=new A();sal=ac.createGain();sal.gain.value=G.mudo?0:1.8;
      const co=ac.createDynamicsCompressor();sal.connect(co);co.connect(ac.destination);
      musG=ac.createGain();musG.gain.value=.3;musG.connect(sal);destino=sal;
      ruidoB=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=ruidoB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=R()*2-1;
    }
    if(ac.state!=='running')ac.resume().catch(()=>{});
  }catch(e){ac=null}
}
const suena=()=>ac&&!G.mudo&&ac.state!=='closed';
function tono(f,t,d,v,tipo='sine',f2=0){
  if(!suena())return;const a=ac.currentTime+t,o=ac.createOscillator(),h=ac.createGain();
  o.type=tipo;o.frequency.setValueAtTime(f,a);if(f2)o.frequency.exponentialRampToValueAtTime(f2,a+d);
  h.gain.setValueAtTime(0,a);h.gain.linearRampToValueAtTime(v,a+.003);h.gain.exponentialRampToValueAtTime(.0008,a+d);
  o.connect(h);h.connect(destino);o.start(a);o.stop(a+d+.02);
}
function ruido(t,d,v,f,q=1,tipo='bandpass',f2=0){
  if(!suena())return;const a=ac.currentTime+t,s=ac.createBufferSource(),b=ac.createBiquadFilter(),h=ac.createGain();
  s.buffer=ruidoB;s.loop=true;b.type=tipo;b.frequency.setValueAtTime(f,a);if(f2)b.frequency.exponentialRampToValueAtTime(f2,a+d);b.Q.value=q;
  h.gain.setValueAtTime(v,a);h.gain.exponentialRampToValueAtTime(.0008,a+d);
  s.connect(b);b.connect(h);h.connect(destino);s.start(a,R()*.5);s.stop(a+d+.02);
}
function voz(f,t,d,v){                                      // una «a» hueca: sierra por tres formantes
  if(!suena())return;const a=ac.currentTime+t,o=ac.createOscillator(),h=ac.createGain();
  o.type='sawtooth';o.frequency.setValueAtTime(f*1.12,a);o.frequency.exponentialRampToValueAtTime(f*.78,a+d);
  h.gain.setValueAtTime(0,a);h.gain.linearRampToValueAtTime(v,a+.014);h.gain.exponentialRampToValueAtTime(.0008,a+d);h.connect(destino);
  for(const[F,q,w]of[[760,5,1],[1180,7,.7],[2600,9,.35]]){const b=ac.createBiquadFilter(),e=ac.createGain();b.type='bandpass';b.frequency.value=F;b.Q.value=q;e.gain.value=w;o.connect(b);b.connect(e);e.connect(h)}
  o.start(a);o.stop(a+d+.02);
}
/* Una voz por animal, hecha con una sierra y un filtro que se mueve: f0 y f1 son el tono, F el timbre, n las repeticiones de la risa */
const VOCES={gato:[430,760,.34,900,1700,5,.13],pato:[250,205,.13,1150,1500,6,.15],vaca:[118,98,.75,420,330,2,.55],rana:[92,120,.20,520,900,4,.24],pinguino:[330,260,.15,850,700,5,.16],pulpo:[180,560,.12,500,1400,6,.13],gallina:[470,330,.10,1300,900,7,.12],cerdo:[120,82,.17,480,330,5,.19],marciano:[520,1150,.22,1500,2600,5,.15]};
function grunido(f,g,d,F,F2,v,t,k){
  if(!suena())return;const a=ac.currentTime+t,o=ac.createOscillator(),h=ac.createGain(),b=ac.createBiquadFilter(),l=ac.createOscillator(),m=ac.createGain();
  o.type=k==='pulpo'||k==='marciano'?'sine':'sawtooth';o.frequency.setValueAtTime(f,a);if(k==='gato'){o.frequency.linearRampToValueAtTime(g,a+d*.35);o.frequency.linearRampToValueAtTime(f*.8,a+d)}else o.frequency.exponentialRampToValueAtTime(g,a+d);
  b.type='bandpass';b.Q.value=k==='pulpo'||k==='marciano'?.6:2.6;b.frequency.setValueAtTime(F,a);b.frequency.linearRampToValueAtTime(F2,a+d*.5);b.frequency.linearRampToValueAtTime(F,a+d);
  l.frequency.value=k==='rana'?34:k==='cerdo'?46:k==='pato'?58:k==='marciano'?9:24;m.gain.value=k==='rana'||k==='cerdo'||k==='pato'?v*.7:k==='marciano'?v*.2:0;l.connect(m);m.connect(h.gain);
  h.gain.setValueAtTime(0,a);h.gain.linearRampToValueAtTime(v,a+.015);h.gain.setValueAtTime(v,a+d*.6);h.gain.linearRampToValueAtTime(0,a+d);o.connect(b);b.connect(h);h.connect(destino);o.start(a);l.start(a);o.stop(a+d+.02);l.stop(a+d+.02);
}
function canta(k,q,v){if(k==='calavera'){if(q==='risa')sfx.risa();return}const[f,g,d,F,F2,n,p]=VOCES[k],V=v*(k==='pulpo'||k==='marciano'?.55:1.5);if(q==='dano')grunido(f*1.25,g*(k==='gato'?1.25:.8),d*1.35,F*1.1,F2*1.1,V,.05,k);else for(let i=0;i<n;i++)grunido(f*(1+(i%2)*.07),g*(1+(i%2)*.05),d,F,F2,V*(1-i*.07),i*p,k)}
const nota=m=>440*2**((m-69)/12);
const xilo=(m,t=0,v=.34)=>{const f=nota(m);tono(f,t,.34,v);tono(f*3.01,t,.13,v*.34);tono(f*6.2,t,.05,v*.16);ruido(t,.018,v*.5,2400,.8)};
const ESCALA=[57,59,60,62,64,65,68,69,71,72,74,76,77,80,81];   // la menor armónica: cada peloteo sube
const sfx={
  mio:p=>{xilo(ESCALA[Math.min(rally,14)]+12,0,.3+.1*p);if(p>.4){ruido(0,.09,.35*p,300,.7,'lowpass');tono(120,0,.14,.4*p,'sine',52)}},
  suyo:()=>xilo(ESCALA[Math.min(rally,14)],0,.4),
  rayo:p=>{tono(1450,0,.42,.10+p*.06,'sawtooth',2300);ruido(.04,.30,.4*p,3600,3)},      // el torno del dentista
  chicle:()=>{tono(180,0,.22,.5,'sine',620);ruido(.20,.05,.8,1800,.8)},
  glup:()=>{tono(420,0,.16,.5,'sine',110);tono(180,.15,.10,.35,'sine',420)},
  ptu:()=>{ruido(0,.09,.8,900,.7);tono(240,0,.08,.3,'square',120)},
  tac:()=>{tono(1900,0,.10,.16,'triangle',1850);ruido(0,.02,.2,3200)},
  banda:()=>{tono(760,0,.06,.22,'square',420);ruido(0,.03,.5,1800)},
  clac:()=>{tono(300,0,.07,.3,'triangle',160);ruido(0,.03,.3,1200)},
  no:()=>{tono(196,0,.12,.25,'square',180);tono(146,.13,.2,.25,'square',130)},
  losa:()=>{ruido(0,.16,.9,220,.7,'lowpass');tono(70,0,.22,.6,'sine',38)},
  caja:()=>{[84,88,91,96].forEach((m,i)=>xilo(m,i*.06,.24));ruido(.26,.05,.4,3200)},
  mecha:()=>{xilo(76,.05,.22);xilo(81,.15,.22);xilo(88,.25,.2)},
  doble:()=>[69,73,76,81,85].forEach((m,i)=>xilo(m,i*.055,.3)),
  diente:()=>{tono(2350,0,.22,.3,'triangle',2280);tono(3560,.012,.16,.16,'sine',3480);ruido(0,.06,.7,3200,.8);tono(95,0,.2,.5,'sine',45);tono(1900,.17,.10,.16,'triangle',1850);tono(2120,.27,.09,.12,'triangle',2080)},
  /* uno tuyo: con el piano suena su nota, y con las velas, el soplido */
  pierdeDiente:i=>{const q=G.puesto.color;ruido(0,.07,.8,900,.6);tono(140,0,.25,.6,'sine',50);if(q==='neon')for(const[m,v]of[[60,.5],[72,.2]])tono(nota(m+[0,2,4,5,7][i]),.02,1.1,v,'triangle');else if(q==='discoteca')ruido(.04,.45,1.3,1000,.7,'bandpass',180);else tono(1500,0,.18,.28,'triangle',900)},
  risa:()=>{for(let i=0;i<7;i++){const t=i*.143,f=178-i*9;ruido(t,.045,.3,1500,.8);voz(f,t+.028,.105,.85-i*.06);ruido(t+.1,.014,.55,3300,2)}},
  crac:()=>{for(let i=0;i<9;i++){ruido(i*.035+R()*.02,.05,.6,500+R()*2200,1.2);xilo(52+(R()*26|0),i*.045,.2)}tono(80,0,.5,.7,'sine',34)},
  casca:()=>{ruido(0,.05,.8,2600,1.4);ruido(.03,.08,.5,900,.8);tono(420,0,.07,.25,'triangle',160)},
  plof:()=>{tono(520,0,.12,.35,'sine',150);ruido(0,.18,.45,900,.7,'bandpass',300)},
  bote:()=>tono(260,0,.18,.45,'sine',720),
  animal:(q,v)=>canta(casa().tipo,q,v),
  campana:()=>[1,2,2.41,3.02,4.17,5.43].forEach((m,i)=>tono(110*m,0,2.6/(1+i*.45),.2/(1+i*.55))),
  gana:()=>[57,60,64,69,72,76,81].forEach((m,i)=>xilo(m,i*.09,.3)),
  pierde:()=>[69,68,64,60,57,52,45].forEach((m,i)=>xilo(m,i*.19,.3))
};
/* Un vals propio de dieciséis compases. Durante el peloteo calla la melodía y la ponen los golpes */
const BAJO=[45,45,50,45,50,45,40,40,45,45,41,48,50,45,40,45],ACORDE=[[60,64],[60,64],[62,65],[60,64],[62,65],[60,64],[62,68],[62,68],[60,64],[60,64],[60,65],[60,64],[62,65],[60,64],[62,68],[60,64]],
  VOZ=[69,0,72,0,76,0,76,74,72,74,72,69,74,0,77,0,74,0,72,0,69,0,0,0,74,76,77,76,74,0,72,74,76,74,72,0,71,0,74,0,68,0,71,0,76,0,0,0,81,0,76,0,72,0,76,77,76,74,72,69,77,0,72,0,69,0,76,0,72,0,67,0,74,77,76,74,0,0,72,76,74,72,0,0,71,72,71,68,64,0,69,0,0,0,0,0];
let mt=0,mp=0;
function musica(){
  if(!suena()||ac.state!=='running'||pausa||document.hidden)return;
  if(mt<ac.currentTime)mt=ac.currentTime+.06;
  while(mt<ac.currentTime+.22){
    const c=mp/6|0,i=mp%6,t=mt-ac.currentTime,juega=fase==='juego';destino=musG;
    if(i===0)tono(nota(BAJO[c]),t,.32,.5,'triangle');
    if(i===2||i===4)for(const m of ACORDE[c])tono(nota(m),t,.1,.13,'triangle');
    if(!juega&&VOZ[mp])xilo(VOZ[mp],t,.2);
    destino=sal;mp=(mp+1)%96;mt+=.17/(juega?1+Math.min(rally,40)*.009+(velas===1?.07:0):1);
  }
}

/* ================= Interfaz ================= */
const svg=(id,cl)=>{const n='http://www.w3.org/2000/svg',s=document.createElementNS(n,'svg'),a=document.createElementNS(n,'use');if(cl)s.setAttribute('class',cl);s.setAttribute('aria-hidden','true');a.setAttribute('href','#'+id);s.append(a);return s};
const nodo=(t,cl,...h)=>{const e=document.createElement(t);if(cl)e.className=cl;e.append(...h);return e};
const boton=(txt,cl,f)=>{const b=nodo('button',cl,...[].concat(txt));b.onclick=()=>{audio();f(b)};return b};
/* Botones de disco. El principal lleva el texto dentro; los demás, un dibujo dentro y el texto debajo */
function disco_(txt,f,lado=128){
  const b=boton(nodo('span','',txt),'p gr',f);encaja_(b,txt,lado);return b;
}
function encaja_(b,txt,lado=128){                            // la letra más grande con la que caben las palabras en el círculo
  const an=lado*.80,corta=cod==='ja'||cod==='zh-Hant',pal=corta?[]:txt.split(/\s+/),alto=AL<=700?.86:1;let p=corta?24:27;
  for(;p>12;p--){const f=p+'px Titular,Texto,sans-serif',l=Math.ceil(ancha(txt,f)/(an*.88));if(pal.every(q=>ancha(q,f)<=an*(l>1?.96:1))&&l<=(p>18?2:3))break}
  b.style.fontSize=p*alto+'px';
}
const peque=(txt,f,ico='atr',cl='')=>boton([nodo('i','',svg(ico,ico==='di'?'d':'')),nodo('span','',txt)],'s '+cl,f);
const NIV=n=>NIVEL[n];
const regla_=document.createElement('canvas').getContext('2d'),ancha=(t,f)=>{regla_.font=f;return regla_.measureText(t).width};   // mide sin obligar al navegador a recolocar la página
const cabe=(t,an,max,min,lin=1)=>{                          // el cuerpo de letra con el que un titular cabe en ese ancho, en uno o varios renglones
  const pal=cod==='ja'||cod==='zh-Hant'?[]:t.split(/\s+/);let p=max;for(;p>min;p-=2){const f=p+'px Titular,Texto,sans-serif';if(ancha(t,f)<=an*(1+(lin-1)*.82)&&pal.every(q=>ancha(q,f)<=an))break}return p};
function di(t,s){                                           // lo que dice quien está al otro lado de la mesa
  if(gritoT>0&&fase!=='tienda')return;const e=$('say');e.hidden=true;e.textContent='«'+t+'»';habla=s;e.hidden=false;
}
const callar=()=>{$('say').hidden=true;habla=0};
function aviso(t){const e=$('tip');e.hidden=!t;if(t)e.textContent=t}
let gritoT=0;
function grita(t,s){
  const e=$('grito'),b=nodo('b','',t);callar();b.style.fontSize=cabe(t,Math.min(AN,480)-36,Math.min(62,AN*.15),24,2)+'px';e.textContent='';e.append(b);if(s)e.append(nodo('span','',s));e.hidden=true;void e.offsetWidth;e.hidden=false;gritoT=1.25}
const ponLogo=v=>{$('ko').toggleAttribute('hidden',!v)};
function presenta(...h){const c=$('card');c.textContent='';c.append(...h);c.hidden=true;void c.offsetWidth;c.hidden=false}
const cuenta=()=>{$('bn').textContent=G.dientes};
const doble=()=>G.pro?2:1;
function suma(n){G.dientes+=n*doble();cuenta();guardar()}
const conDiente=(...t)=>[...t,svg('di','d')];                // textos de botón con el icono de la moneda
/* En el torneo no hay marcador: se cuentan los dientes de cada boca. Para VoiceOver sí se dice. En el reto, tus goles y los de quien te reta */
function marcador(quien){
  const h=$('hud');h.textContent='';h.className=esReto()?'':'sr';
  if(esReto())h.append(nodo('div','yo',nodo('b','',String(total)),dice('goles_',{n:total})),...(duelo?[nodo('i',total>duelo.g?'pas':'',nodo('b','',String(duelo.g)),nodo('span','',rival_()))]:[]));
  else h.append(dice('van',{a:velas,b:dientes}));
  const b=quien==='yo'&&h.querySelector('.yo b');if(b)b.classList.add('bota');
}
/* Todas las ventanas son la misma: la pantalla del color del mundo, un titular y botones de disco. Con «sobre», encima de la mesa.
   botones: [texto, qué hace, dibujo]. El primero es el grande */
let conTeclas=false,abierta=false,salida=null;
function ventana(o){
  const v=$('velo');v.className=o.sobre?'sobre':'';$('wr').replaceChildren(...[].concat(o.rotulo||[]));$('wr').hidden=!o.rotulo;$('wt').textContent=o.titulo||'';$('wt').hidden=!o.titulo;$('wt').style.fontSize=o.titulo?cabe(o.titulo,Math.min(AN-36,380),o.sobre?Math.min(64,AN*.16):40,22,2)+'px':'';$('wp').textContent=o.texto||'';$('wp').hidden=!o.texto;
  const m=$('wm');m.textContent='';m.hidden=!o.marca;if(o.marca)for(const[n,t]of o.marca)m.append(nodo('span','',String(n),nodo('small','',t)));
  const d=$('wd');d.textContent='';d.hidden=!o.dientes;for(let n=0;n<Math.min(o.dientes||0,30);n++)d.append(svg('di','d'));
  const i=$('wi');i.hidden=!o.imagen;if(o.imagen)i.src=o.imagen;
  $('wx').replaceChildren(...[].concat(o.extra||[]));$('wx').hidden=!o.extra;
  const [p0,...re]=o.botones,gr=disco_(p0[0],p0[1]),pq=re.map(([t,f,i])=>peque(t,f,i));
  if(o.iguales)$('wb').replaceChildren(nodo('div','fila pares',...o.botones.map(([t,f])=>disco_(t,f))));
  else if(!pq.length)$('wb').replaceChildren(gr);
  else if(pq.length<3)$('wb').replaceChildren(nodo('div','fila tresb',pq[0],gr,pq[1]||nodo('span','hueco')));
  else $('wb').replaceChildren(gr,nodo('div','fila',...pq));
  for(const q of['shop','pau','cie','bote','mas','menu','hud'])$(q).hidden=true;if(!o.logo)ponLogo(false);else ponLogo(true);aviso('');v.hidden=true;void v.offsetWidth;v.hidden=false;v.scrollTop=0;abierta=true;
  const bs=[...$('wb').querySelectorAll('button')];for(const b of bs)b.disabled=true;setTimeout(()=>{for(const b of bs)b.disabled=false;(conTeclas?gr:$('win')).focus({preventScroll:true})},280);
}
const cerrar=()=>{abierta=false;$('velo').hidden=true};
const enJuego=v=>{$('hud').hidden=$('pau').hidden=!v;$('son').hidden=v;$('mas').hidden=true;root.classList.toggle('juega',v)};

function limpiar(){
  cola=[];limpiaCosas();vuela=null;lento=1;acum=0;golpes=0;pausa=false;grabaFuera();K.bizco=K.gl=0;brota.fill(0);ponLogo(false);gritoT=0;KC.on=0;guia=0;$('dedo').hidden=true;root.classList.remove('duo','gira');callaDuo();
  Object.assign(disco,{hay:false,r:radio(),rot:0,giro:0,halo:false,pasa:false,traga:0});
  Object.assign(el,{hay:true,w:anchoEl(),tx:0,carga:0,suj:0,bravo:false,aturde:0,mareo:0});yo.w=(hay('corto')?.23:gordo()?.29:.235+.03*miPalo().a)*EST;viento=0;huevos=[];charcos=[];tintas=[];limpiaTrucos();
  callar();aviso('');cerrar();for(const i of['card','grito','menu','shop','cie','bote','mas'])$(i).hidden=true;root.classList.remove('tie');vestirMesa();
}
function ponLugar(m){lugar=m;viste()}
/* La portada es también donde se eligen mundo y rival: diez puntos de color y una fila de cinco dientes, uno por rival */
const siguiente=()=>{for(let m=0;m<MUNDOS.length;m++)if(!ganado(m))return alcanzado(m)?m:Math.max(0,m-1);return G.lugar};   // por dónde va
function menu(m,n){
  if(typeof m!=='number')m=siguiente();                      // también llega aquí como botón
  if(faltaPermiso())return pidePermiso(()=>menu(m,n));
  modo='torneo';pega=duelo=null;ponVelas(velasMax=5);ponDientes(5);fiero=1;total=0;fase='titulo';ronda=typeof n==='number'?n:Math.min(4,G.mundos[m]);if(PUB)m=mundoDe(hoy());ponLugar(m);limpiar();enJuego(false);poner('normal',0);
  const w=MUNDOS[m],al=alcanzado(m),ab=abierto(m),j=$('jugar'),pts=$('pts'),riv_=$('riv');
  $('menu').hidden=$('mas').hidden=false;$('nom').textContent=w.n;$('nom').style.fontSize=cabe(w.n,Math.min(AN,480)-150,AL<=700?33:42,20)+'px';
  $('sub').textContent=PUB?pegaDe(hoy()).n:!al?dice('cerrado'):!ab?dice('peaje_c',{n:w.peaje}):w.r[ronda].n+' · '+NIVEL[ronda];
  const tx=PUB?dice('reto'):!ab&&al?dice('abrir'):dice('jugar');j.firstChild.textContent=tx;encaja_(j,tx);j.disabled=!al&&!PUB;
  $('ados').hidden=$('ant').hidden=$('sig').hidden=pts.hidden=riv_.hidden=!!PUB;$('ant').disabled=!m;$('sig').disabled=m===MUNDOS.length-1;
  riv_.replaceChildren(...!ab?[]:w.r.map((q,i)=>{const si=i<=G.mundos[m]||G.todo,b=boton(svg('di'),i<G.mundos[m]?'':'no',()=>{sfx.clac();menu(m,i)});b.setAttribute('aria-pressed',i===ronda);b.setAttribute('aria-label',q.n+', '+NIVEL[i]+(si?i<G.mundos[m]?', '+dice('superado'):'':', '+dice('bloqueado')));b.disabled=!si;return b}),...ab&&ganado(m)?[(b=>{b.setAttribute('aria-label',dice('infernal'));return b})(boton(svg('fueg'),'inf',()=>pideInfernal(m)))]:[]);
  pts.replaceChildren(...MUNDOS.map((q,i)=>{const b=boton('','',()=>{sfx.clac();menu(i)});b.style.setProperty('--c','#'+q.c.toString(16).padStart(6,'0'));b.setAttribute('aria-label',q.n);b.setAttribute('aria-current',i===m);return b}));
  $('r2').textContent=G.reto.n===hoy()?dice('goles',{n:G.reto.total}):'';$('r2').hidden=G.reto.n!==hoy();$('t2').replaceChildren(svg('di','d'),' '+num_(G.dientes));cuenta();
}
const niveles=menu;
/* Las estadísticas se preguntan una sola vez, después de la primera partida, con los dos botones iguales. Luego se cambia en Ajustes */
const faltaPermiso=()=>permiso===''&&G.partidas>0;
const permite=si=>{permiso=si?'si':'no';nativo('permiso',{si})};
function pidePermiso(sigue){
  limpiar();enJuego(false);fase='niveles';ventana({titulo:dice('permiso_t'),texto:dice('permiso'),iguales:true,botones:[[dice('rechazar'),()=>{permite(false);sigue()}],[dice('aceptar'),()=>{permite(true);sigue()}]]});$('son').hidden=true;
}
function pasaMundo(d){const m=clamp(lugar+d,0,MUNDOS.length-1);if(m!==lugar&&fase==='titulo'&&!PUB){sfx.clac();menu(m)}}
function pideInfernal(m){audio();ventana({titulo:dice('infernal'),texto:dice('infernal_exp'),botones:[[dice('jugar'),()=>{if(!G.pro)return ofertaPro(()=>menu(m));entrar('infernal');nuevaRonda(0)}],[dice('volver'),()=>menu(m),'atr']]})}
function abreMundo(m){
  const w=MUNDOS[m];ventana({titulo:w.n,texto:dice('peaje',{n:w.peaje,m:G.dientes}),botones:[[dice('abrir_por',{n:w.peaje}),()=>paga(w.peaje,()=>{G.abre.push(m);guardar();sfx.gana();menu(m)},()=>menu(m))],[dice('volver'),()=>menu(m),'atr'],[dice('ver_pase'),()=>ofertaPro(()=>menu(m)),'di']]});
}
function juega_(){
  audio();if(PUB)return previoReto();if(!abierto(lugar))return abreMundo(lugar);G.lugar=lugar;juegaRival(lugar,ronda);
}
/* Lo que no hace falta ver siempre: cómo se juega, idioma, ranking y tu nombre */
function ajustes(){
  audio();const v=lugar,f=()=>ajustes();fase='niveles';ventana({titulo:dice('ajustes'),extra:nodo('div','ops',boton(dice('como'),'',()=>reglas(f)),boton(dice('idioma')+' · '+IDIOMAS.find(q=>q[0]===cod)[1],'',eligeIdioma),...(PUB?[]:[boton(dice('ranking'),'',ranking),...(permiso===undefined?[]:[(b=>{b.setAttribute('role','switch');b.setAttribute('aria-checked',permiso==='si');return b})(boton(dice('estadisticas')+' · '+dice(permiso==='si'?'si':'no'),'',()=>{permite(permiso!=='si');ajustes()}))]),...(G.nombre?[boton(dice('nombre_p')+' · '+G.nombre,'',()=>pideNombre(f,f))]:[])]),
    ...(!app&&!G.todo&&!PUB?[boton(dice('abrir_todo'),'',()=>{G.todo=true;guardar();menu(v)})]:[])),botones:[[dice('volver'),()=>menu(v)]]});
}
function entrar(m){audio();modo=m}
function pausar(){
  if(pausa||!jugando()||abierta)return;const seguir=()=>{pausa=false;lento=.2;cerrar();enJuego(true)};
  pausa=true;salida=seguir;$('son').hidden=false;
  ventana({sobre:1,titulo:dice('pausa'),texto:modo==='reto'?dice('pausa_reto'):esReto()||modo==='duo'?'':riv().n+' · '+NIVEL[ronda],botones:[[dice('seguir'),seguir],[dice('salir'),()=>{const l=lugar;pausa=false;if(modo==='reto')finReto();else menu(l)},'atr'],[dice('como'),()=>reglas(()=>{cerrar();pausa=false;pausar()}),'int']]});
  $('son').hidden=false;
}
/* Cómo se juega: tres dibujos y una frase cada uno */
const DIB=[
  '<path d="M14 31h34" stroke="#F4ECDD" stroke-width="10" stroke-linecap="round"/><g fill="#F4ECDD"><circle cx="13" cy="26.500" r="6.500"/><circle cx="13" cy="35.500" r="6.500"/><circle cx="49" cy="26.500" r="6.500"/><circle cx="49" cy="35.500" r="6.500"/></g><path d="M22 52H9m0 0l5-5M9 52l5 5M40 52h13m0 0l-5-5m5 5l-5 5" stroke="#17130F" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  '<g fill="#F4ECDD"><rect x="2" y="4" width="13" height="22" rx="4"/><rect x="17" y="4" width="13" height="22" rx="4"/><rect x="32" y="4" width="13" height="22" rx="4"/><rect x="47" y="4" width="13" height="22" rx="4"/></g><path d="M23.500 42V31" stroke="#17130F" stroke-width="4" stroke-linecap="round"/><circle cx="23.500" cy="50" r="9" fill="#17130F"/>',
  '<g fill="#F4ECDD"><rect x="2" y="4" width="13" height="22" rx="4"/><rect x="47" y="4" width="13" height="22" rx="4"/></g><circle cx="31" cy="16" r="10" fill="#17130F"/><path d="M31 32v20m0 0l-7-7m7 7l7-7" stroke="#17130F" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'];
function reglas(f){
  const l=nodo('ul','pasos');[dice(raton?'r_raton':'r_dedo'),dice('r_gol'),dice('r_hueco')].forEach((t,i)=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 62 62');s.setAttribute('aria-hidden','true');s.innerHTML=DIB[i];l.append(nodo('li','',s,nodo('span','',t)))});
  ventana({titulo:dice('como'),extra:l,texto:dice('r_fin'),botones:[[dice('entendido'),f],...(PUB?[[dice('privacidad'),()=>open(SITIO+'/privacidad.html'),'amg']]:[])]});
}
function dibujo([cat,id]){const cv=nodo('canvas'),c=cv.getContext('2d');cv.width=MW;cv.height=MH;c.drawImage(miniatura(cat,id),0,0);return cv}
function juegaRival(m,i){ponLugar(m);entrar('torneo');nuevaRonda(i)}
/* Pagar con dientes; si no llegan, se ofrecen las bolsas y se vuelve donde se estaba */
function paga(n,si,vuelve){if(G.dientes>=n){G.dientes-=n;cuenta();guardar();return si()}sfx.no();bolsas(n-G.dientes,()=>G.dientes>=n?paga(n,si,vuelve):vuelve())}

/* ================= Compartir ================= */
const marca=()=>{const m=L.marca.join('');return m[0]+m.slice(1).toLowerCase()};
function textoReto(){
  const {n,total:t}=G.reto,f=[];for(let i=0;i<Math.min(t,30);i+=5)f.push('🦷'.repeat(Math.min(5,t-i)));
  return`${marca()} · ${dice('reto_n',{n})}\n${f.join('\n')||'🥣'}\n${dice('goles',{n:t})} · ${pegaDe(n).n}. ${dice('cuantos')}`;
}
/* Tu sonrisa: el rival como lo has dejado, tu marca y tus cinco dientes, los que te quedan y los que no.
   n, g y r: reto, goles y rival. dy y de: qué dientes os quedan a cada uno. tit y sub: lo que se lee */
function cromo({r:ro=0,dy=[0,0,0,0,0],de=[1,1,1,1,1],tit,sub,pie}){
  const w=1080,h=1350,o={a:abre,f:fase,h:suelo.position.y,b:K.bizco,e:dEl,r:ronda,cr:mesa3.visible,c:color.clone()},w_=casa();ronda=ro;fase='foto';dEl=de;
  const im=retrata(w,h,q=>{
    vistePersonaje();const b=cab.base;color.set(w_.c);pintaColor(0,0);ponDeco(w_.tipo,true);mesa3.visible=false;cab.g.visible=true;if(raton3.h)raton3.h.g.visible=false;for(const s of sueltos)s.o.visible=false;for(const k in INST)INST[k].visible=false;
    encaja(!de.some(Boolean));cab.di.forEach((d,i)=>{d.visible=!!de[i]});cab.g.position.set(...b);cab.g.rotation.set(0,-.10,0);cab.g.scale.setScalar(TALLA[cab.k]||1);suelo.position.y=b[1]+PIE[cab.k]*(TALLA[cab.k]||1);for(const p of cab.pu){p.o.visible=true;p.o.position.x=p.x-.05;p.o.position.y=p.y-.05}
    ojo.clearViewOffset();ojo.aspect=w/h;ojo.fov=26.5;ojo.position.set(0,1.55,9.2);ojo.lookAt(0,.62,-3.6);ojo.updateProjectionMatrix();return q(mundo,ojo);
  }),x=im.getContext('2d'),l=w_.o===1?'#17130F':'#F4ECDD',p=w_.o?'#17130F':'#F4ECDD';
  fase=o.f;dEl=o.e;ronda=o.r;mesa3.visible=o.cr;suelo.position.y=o.h;cabV='';logoV=null;color.copy(o.c);for(const s of sueltos)s.o.visible=true;encuadra();
  dibujaLogo(x,540,122,290,l);
  const tx=(s,y,z,c,f)=>{do{x.font=f+' '+z+'px '+(f==='400'?'Titular,Texto':'Texto')+',sans-serif';z-=2}while(x.measureText(s).width>980&&z>24);x.textAlign='center';x.fillStyle=c;x.fillText(s,540,y)};
  tx(tit,1002,128,l,'400');tx(sub,1064,44,p,'700');
  const D=new Path2D(document.querySelector('#di path').getAttribute('d'));for(let i=0;i<5;i++){x.save();x.translate(540+(i-2)*104-36,1098);x.scale(4,4);x.lineWidth=.8;x.strokeStyle=l;x.fillStyle=l;if(dy[i])x.fill(D);else x.stroke(D);x.restore()}
  tx(pie,1262,52,l,'700');return im;
}
function dibujaLogo(x,X,Y,an,l,borde){                       // el logo, centrado en X,Y. Con borde, se lee encima de un hueso
  const e=an/476,ps=[...document.querySelectorAll('#ko path')].map(p=>[new Path2D(p.getAttribute('d')),p.classList.contains('o_')?'#17130F':l]);x.save();x.translate(X,Y);x.scale(e,e);
  if(borde){x.strokeStyle=borde;x.lineWidth=20;x.lineJoin='round';for(const[p]of ps)x.stroke(p)}for(const[p,c]of ps){x.fillStyle=c;x.fill(p,'evenodd')}x.restore();
}
let baja=null;                                              // permiso para guardar archivos, si la página lo tiene
/* La imagen con tu marca, para historias y grupos. estampa la dibuja sin tocar lo que hay en pantalla */
function estampa(m){
  const la=lugar;if(lugar!==mundoDe(m.n))lugar=mundoDe(m.n);const cv=cromo({r:m.r,tit:dice('goles',{n:m.g}),sub:dice('reto_n',{n:m.n})+' · '+pegaDe(m.n).n,pie:dice('cuantos')}),im=cv.toDataURL('image/jpeg',.92);if(la!==lugar&&fase!=='niveles')lugar=la;cabV='';viste();return{cv,im};
}
function ensena(cv,tx,vuelve,nombre){                        // la app abre la hoja de compartir; en la web se enseña
  const im=cv.toDataURL('image/jpeg',.92);if(app){nativo('comparte',{texto:tx,imagen:im});return}
  const b=[[dice('copiar'),e=>copia(tx,e)],[dice('volver'),vuelve,'atr']];
  if(baja)b.push([dice('guardar_img'),async e=>{try{await baja.save({filename:nombre+'.jpg',data:await(await new Promise(r=>cv.toBlob(r,'image/jpeg',.92))).arrayBuffer()});e.lastChild.textContent=dice('guardada')}catch(_){}},'com']);
  ventana({imagen:im,texto:baja?'':dice('manten'),botones:b});
}
function comparte(){const{cv}=estampa({n:G.reto.n,g:G.reto.total,r:G.reto.ronda});ensena(cv,textoReto(),()=>muestraReto(),L.marca.join('').toLowerCase()+'-'+G.reto.n)}
/* Después de ganar: el vídeo del último diente y, si el aparato no sabe grabarlo, tu sonrisa */
async function comparteVideo(){
  const v=await video_,tx=dice('sonrisa_tx',{rival:riv().n,n:velas})+' '+marca();
  if(v&&app){const d=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(v)});return nativo('comparteVideo',{texto:tx,video:d})}
  if(v){const f=new File([v],L.marca.join('').toLowerCase()+(/mp4/.test(v.type)?'.mp4':'.webm'),{type:v.type});try{if(navigator.canShare&&navigator.canShare({files:[f]}))return await navigator.share({files:[f],text:tx})}catch(e){if(e.name==='AbortError')return}}
  const vuelve=(l=>()=>menu(l))(G.lugar);ensena(cromo({r:ronda,dy:[...dYo],de:[0,0,0,0,0],tit:dice('sonrisa'),sub:riv().n+' · '+casa().n,pie:dice('sonrisa_p',{n:velas})}),tx,vuelve,'sonrisa');
}
/* Graba el último golpe. Empieza cuando sale el tiro que puede ser el bueno y se tira si no acaba en gol */
let cinta=null,video_=null;
const GRABA=(()=>{try{return window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream&&['video/mp4','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))}catch(e){return null}})();
function grabaDentro(){
  if(!GRABA||cinta||modo!=='torneo'&&modo!=='infernal'||window.__sinvideo)return;
  try{
    const c=document.createElement('canvas');c.width=view.width>=840?1080:720;c.height=c.width*16/9;const s=c.captureStream(30);if(ac&&sal&&ac.createMediaStreamDestination){const d=ac.createMediaStreamDestination();sal.connect(d);for(const t of d.stream.getAudioTracks())s.addTrack(t);cinta={d}}
    const m=new MediaRecorder(s,{mimeType:GRABA,videoBitsPerSecond:c.width>720?1e7:6e6}),tr=[];m.ondataavailable=e=>{if(e.data.size)tr.push(e.data)};cinta={...cinta,m,c,x:c.getContext('2d'),tr,s};m.start();
  }catch(e){cinta=null}
}
function grabaFoto(){                                       // después de pintar cada fotograma
  if(!cinta)return;const{c,x}=cinta,h=Math.max(c.height,AL*c.width/AN),w=h*AN/AL,y=(c.height-h)*.32;x.drawImage(view,(c.width-w)/2,y,w,h);   // vertical de 9:16, como TikTok; lo que sobra se quita más de abajo, que arriba está el rival
  if($('ko').hasAttribute('hidden'))cinta.l=0;else{const t=performance.now();cinta.l=cinta.l||t;const u=Math.min(1,(t-cinta.l)/320),e=1+.7*(1-u)**3;x.globalAlpha=Math.min(1,u*2.5);dibujaLogo(x,c.width/2,c.height*.66,c.width*.80*e,tinta_?'#17130F':'#F4ECDD',css(destino_));x.globalAlpha=1}
}
function grabaFuera(guarda=false){
  const q=cinta;if(!q)return;cinta=null;if(q.d)try{sal.disconnect(q.d)}catch(e){}
  const fin=new Promise(r=>{q.m.onstop=()=>r(guarda&&q.tr.length?new Blob(q.tr,{type:GRABA.split(';')[0]}):null)});try{q.m.stop()}catch(e){}for(const t of q.s.getTracks())setTimeout(()=>t.stop(),300);video_=guarda?fin:null;
}
/* Los siete premios por jugar días seguidos, con el de hoy señalado */
function semana(){
  const ya=G.reto.n===hoy(),r=racha(),d=(ya?Math.max(1,r):r+1)-1,l=nodo('div','sem');
  PREMIOS.forEach((p,i)=>l.append(nodo('span',i<d%7||i===d%7&&ya?'si':i===d%7?'hoy':'',nodo('small','',i===d%7?dice('hoy_'):dice('dia_n',{n:d-d%7+i+1})),svg('di'),nodo('b','',String(p*doble())))));
  return nodo('div','',nodo('p','',dice(!ya&&perdona(hoy())||ya&&G.perdon===hoy()?'racha_salva':'seguidos')),l);
}
function previoReto(){                                      // para qué sirve el reto, antes de gastar el intento
  const n=hoy(),q=pegaDe(n);fase='niveles';ponLugar(mundoDe(n));
  ventana({rotulo:dice('reto_rot',{n,ani:MUNDOS[lugar].ani}),titulo:q.n,texto:q.d+dice('_')+dice(PUB?'reto_corto':'reto_exp'),extra:PUB?null:semana(),
    botones:[[dice('jugar'),()=>{duelo=null;entrar('reto');empiezaReto(n)}],[dice('volver'),()=>menu(),'atr']]});
}
function muestraReto(){
  const {n,total:t,premio:p=0}=G.reto,pr_=modo==='practica'&&fase==='ventana',v=pr_?total:t;if(fase==='niveles')ponLugar(mundoDe(n));
  const tx=pr_?dice('practica_tx',{n:t}):(p?dice('te_llevas_reto',{a:v*doble(),b:p})+dice('_'):'')+(t>=G.record&&t>0?dice('es_record'):G.record?dice('tu_record',{n:G.record}):dice('sin_goles'));
  ventana({rotulo:dice(pr_?'practica_rot':'reto_n',{n})+' · '+pegaDe(n).n,titulo:dice('goles',{n:v}),dientes:v,texto:PUB?'':tx,extra:pr_||PUB?null:semana(),
    botones:[[dice('retar'),()=>reta()],[dice('salir'),()=>menu(),'atr'],[dice('practicar'),()=>{duelo=null;intento=otroIntento(n);entrar('practica');empiezaReto(n)},'otr'],...(PUB?PUB.app?[[dice('consigue'),()=>open(PUB.app,'_blank'),'amg']]:[]:[[dice('compartir'),comparte,'com']])]});
}

/* ================= Ranking mundial =================
   Lo lleva Game Center, sin servidor propio. Ordena por goles en el reto, que se juega sin poderes */
const TABLAS=['hora','dia','mes','ano','siempre'];
let tabla='dia';
function ranking(){
  fase='niveles';const c=nodo('div','rk'),pes=nodo('div','pes'),l=nodo('ol'),nota=nodo('p','','');c.append(pes,l,nota);
  const pinta=async()=>{
    pes.replaceChildren(...TABLAS.map(id=>{const b=boton(dice('rk_'+id),'',()=>{tabla=id;sfx.clac();pinta()});b.setAttribute('aria-pressed',id===tabla);return b}));l.textContent='';nota.textContent=dice('rk_busca');
    const q=tabla,r=app?await nativo('ranking',{cual:q}):{filas:G.record?[{p:'',n:dice('tu'),g:G.record,yo:true}]:[],nota:'web'};if(q!==tabla)return;
    for(const f of r&&r.filas||[]){const li=nodo('li',(f.yo?'yo ':'')+(f.p<4&&f.p?'p'+f.p:''),nodo('b','',String(f.p)),nodo('span','',f.n),nodo('i','',String(f.g)));l.append(li)}
    nota.textContent=dice(r&&r.nota?'rk_'+r.nota:l.children.length?'rk_goles':'rk_nadie');
  };
  ventana({titulo:dice('ranking'),extra:c,botones:[[dice('jugar_reto'),()=>G.reto.n===hoy()?muestraReto():previoReto()],[dice('volver'),()=>ajustes(),'atr']]});pinta();
}

/* ================= Tienda del Ratón ================= */
let pest='palo',deDonde=0;
function abreTienda(){
  audio();deDonde=fase==='tienda'?deDonde:lugar;modo='torneo';pega=null;fase='tienda';viste();limpiar();enJuego(false);root.classList.add('tie');$('son').hidden=true;$('bote').hidden=$('cie').hidden=$('shop').hidden=false;
  if(!G.regalo){G.regalo=true;G.dientes+=25;guardar();sfx.caja();di(dice('adelanto'),1e9)}
  else di(azar(L.saludo),1e9);
  cuenta();pintaTienda();if(!hayPrecios())pidePrecios();
}
/* Tocar una pieza tuya es ponérsela. La ficha dice qué hace la elegida y, al lado, un sello si la llevas puesta o cómo conseguirla si no es tuya */
let elegida='';
const barras=p=>nodo('div','bar',...[[dice('ancho'),p.a],[dice('fuerza'),p.f],[dice('efecto'),p.e]].map(([n,v])=>{const b=nodo('span','',n);for(let i=1;i<6;i++)b.append(svg('di','d'+(i<=v?' s':'')));return b}));
function ficha(it){
  const f=$('ficha');f.textContent='';f.hidden=pest==='dientes';if(f.hidden)return;const[id,n,p]=it,q=FICHAS[pest]&&FICHAS[pest][id],puesto=G.puesto[pest]===id;
  const tx=nodo('div','',nodo('h2','',n),nodo('p','',q?q.t:dice(id==='cripta'?'de_casa':id==='neon'?'piano':id==='discoteca'?'apagan':'ambiente')));if(pest==='palo')tx.append(barras(q));
  const c=puesto?nodo('span','sello',svg('ok')):p<0?disco_(dice('pase'),()=>ofertaPro(abreTienda,[pest,id,n]),92):disco_(String(p),()=>compraCon(it),92);if(puesto){c.setAttribute('role','img');c.setAttribute('aria-label',dice('puesto'))}else if(p>0){c.append(svg('di','d'));c.setAttribute('aria-label',dice('comprar')+', '+p)}f.append(tx,c);
}
function pintaTienda(){
  const t=$('tabs'),z=$('tiles');t.textContent=z.textContent='';
  for(const c of['palo','disco','mesa','color','dientes']){const b=boton(dice('t_'+c),'',()=>{pest=c;elegida='';sfx.clac();pintaTienda();$('shop').scrollTop=0});b.setAttribute('role','tab');b.setAttribute('aria-selected',c===pest);t.append(b)}
  if(pest==='dientes'){ficha();z.append(nodo('p','cab',dice('prisa')),...fichasBolsa(()=>pintaTienda()))}
  else{
    let it=TIENDA[pest].find(q=>q[0]===elegida);if(!it||mio(pest,it[0],it[2]))it=TIENDA[pest].find(q=>q[0]===G.puesto[pest]);elegida=it[0];ficha(it);
    TIENDA[pest].forEach((it,i)=>{
      const[id,n,p]=it,ya=mio(pest,id,p),puesto=G.puesto[pest]===id,pre=nodo('span','pre'),vip=p<0;
      if(i%3===0)z.append(nodo('p','cab'+(i>5?' vip':i>2?' rar':''),dice(i>5?'mejores':i>2?'raras':'con_dientes')));
      if(puesto){pre.append(svg('ok','ok'),dice('puesto'));pre.classList.add('on')}else if(ya)pre.textContent=dice('tuyo');else if(vip){pre.append(dice('pase'));pre.classList.add('vip')}else pre.append(svg('di','d'),String(p));
      const b=boton([dibujo([pest,id]),nodo('span','',n),pre],(vip?'vip':i>2?'rar':'')+(id===elegida?' sel':''),()=>{if(ya&&!puesto)return ponte(it);sfx.clac();elegida=id;pintaTienda()});b.setAttribute('aria-pressed',puesto);z.append(b);
    });
  }
  const o=$('seg');o.hidden=$('rest').hidden=G.pro;const q=nodo('span','p gr',nodo('span','',dice('comprar')));encaja_(q,dice('comprar'),92);
  o.replaceChildren(nodo('span','',nodo('b','',dice('pase_n')),precios.anual?dice('pase_sub',{p:precios.anual}):L.trae[0]+' · '+L.trae[4]),q);
}
function ponte([id]){elegida=G.puesto[pest]=id;sfx.clac();vibra('golpe',.3);guardar();viste();pintaTienda()}
function compraCon(it){
  const[id,,p]=it,cat=pest;if(G.dientes<p){sfx.no();return bolsas(p-G.dientes,()=>{pest=cat;if(G.dientes>=p)compraCon(it);else abreTienda()})}
  G.dientes-=p;G.tiene.push(cat+':'+id);sfx.caja();vibra('gol');poner('risa',.8);di(azar(L.compra),1e9);cuenta();ponte(it);
}

/* ---------- compras con dinero ----------
   Los precios los da Apple. Si al arrancar no había conexión, se vuelven a pedir al entrar en la tienda y al tocar un precio que falta */
const hayPrecios=()=>['anual','siempre','bolsa1','bolsa2','bolsa3'].every(k=>precios[k]);
async function pidePrecios(){
  if(!app)return false;const r=await nativo('tienda');if(!r)return false;Object.assign(precios,r.precios);
  if(r.pro!==undefined&&(!!r.pro!==G.pro||r.plan!==G.plan)){G.pro=!!r.pro;G.plan=r.plan||'';repasa();guardar();viste()}
  if(fase==='tienda'&&!abierta)pintaTienda();return hayPrecios();
}
const sinRed=()=>{sfx.no();if(abierta){$('wp').textContent=dice('rk_red');$('wp').hidden=false}else di(dice('rk_red'),1e9)};
/* Pide una compra a la app. Cancelar no es un fallo; que Apple no conteste, sí, y se dice */
async function pideCompra(id){const r=await nativo('compra',{id});if(r&&r.ok)return true;if(!r||r.motivo==='error')sinRed();return false}
/* El disco con el precio. Sin precio, la flecha de volver a intentarlo */
const precio_=id=>{const t=precios[id],b=nodo('span','p eur',t?nodo('span','',t):svg('otr'));if(t){let q=20;while(q>11&&ancha(t,q+'px Titular,Texto,sans-serif')>52)q--;b.style.fontSize=q+'px'}return b};
/* Cuántos dientes más da una bolsa por el mismo dinero que la pequeña, con los precios de verdad de cada país */
const deMas=(id,c)=>{const v=precios.valor||{},a=v.bolsa1,b=v[id];if(!a||!b||id==='bolsa1')return'';const x=Math.floor(((c/b)/(BOLSAS[0][2]/a)-1)*100);return x>=5?'+'+new Intl.NumberFormat(cod,{style:'percent'}).format(x/100):''};
const web=()=>app?'':dice('_')+dice('web');
function activaPro(plan='siempre'){if(G.pro)return;G.pro=true;G.plan=plan;guardar();sfx.gana();if(fase==='tienda')fx.confeti()}
/* El seguro dental. Apple pide que se vea qué se compra, cuánto dura, cuánto cuesta y dónde están las condiciones
   y la privacidad. pieza: la que se ha tocado en la tienda, para enseñarla */
let plan='siempre';
function ofertaPro(vuelve=abreTienda,pieza){
  let nada=!precios.siempre;const l=nodo('ul','lista');for(const t of L.trae)l.append(nodo('li','',svg('di','d'),nodo('span','',t)));
  const pl_=nodo('div','planes'),pinta=()=>{pl_.replaceChildren(...[['siempre',dice('siempre'),precios.siempre,dice('un_pago')],['anual',dice('un_ano'),precios.anual,precios.prueba?dice('gratis',{n:precios.prueba}):dice('renueva')]].map(([id,n,p,d])=>{const b=boton([nodo('b','',n),nodo('span','',p||'…'),nodo('small','',d)],id===plan?'on':'',()=>{plan=id;pinta()});b.setAttribute('aria-pressed',id===plan);if(id==='siempre')b.append(nodo('em','',dice('dos_anos')));return b}));const c=$('wb').querySelector('.gr'),q=dice(plan==='anual'?'suscribirme':'comprar');if(c){c.firstChild.textContent=q;encaja_(c,q)}};
  const ley=nodo('span','',plan_legal()),refresca=()=>{ley.textContent=plan_legal();pinta()};
  const pie=nodo('p','legal',ley,nodo('br'),enlace(dice('condiciones'),'condiciones'),' · ',enlace(dice('privacidad'),'privacidad'),' · ',boton(dice('restaurar'),'txt',async()=>{const r=await nativo('restaura');if(r&&r.ok){activaPro(r.plan);cerrar();vuelve()}}));
  const ex=[l,pl_,pie];if(pieza)ex.unshift(nodo('div','mues',dibujo(pieza)));mide('paywall_viewed',{source:pieza?'piece':{tienda:'shop',titulo:'home',niveles:'menu',ventana:'result'}[fase]||'other'});
  ventana({titulo:dice('pase_n'),texto:pieza?dice('viene',{pieza:pieza[2]}):'',extra:ex,botones:[[dice('comprar'),async b=>{
    if(app){b.disabled=true;if(!precios[plan]&&!await pidePrecios()){b.disabled=false;return sinRed()}if(nada){nada=false;b.disabled=false;$('wp').hidden=!pieza;return refresca()}   // primero ve el precio y luego compra
      const ok=await pideCompra(plan);b.disabled=false;if(!ok)return}
    activaPro(plan);if(pieza){G.puesto[pieza[0]]=pieza[1];guardar();viste()}cerrar();vuelve();if(fase==='tienda')di(dice('gracias'),1e9);
  }],[dice('ahora_no'),()=>{cerrar();vuelve()},'x']]});pinta();
  if(nada&&app)pidePrecios().then(ok=>{if(ok&&pl_.isConnected){nada=false;refresca()}});
}
const plan_legal=()=>dice(precios.prueba?'legal_prueba':'legal',{p:precios.anual,n:precios.prueba})+web();
const enlace=(t,q)=>boton(t,'txt',async()=>{const r=await nativo('abre',{pagina:q});if(!r||!r.ok)ventana({titulo:t,texto:dice(q==='privacidad'?'priva':'cond_web'),botones:[[dice('volver'),()=>{cerrar();ofertaPro()}]]})});
const fichasBolsa=f=>BOLSAS.map(([id,n,c])=>{const b=boton([dibujo(['bolsa',id]),nodo('span','pre',svg('di','d'),String(c)),precio_(id)],'bol',async()=>{
  if(app&&!precios[id]){b.disabled=true;const ok=await pidePrecios();b.disabled=false;if(!ok)sinRed();else if(abierta){const n=fichasBolsa(f);[...b.parentNode.children].forEach((x,i)=>x.replaceWith(n[i]))}return}
  if(app){const antes=G.dientes;b.disabled=true;const ok=await pideCompra(id);for(let i=0;ok&&G.dientes===antes&&i<20;i++)await new Promise(q=>setTimeout(q,100));b.disabled=false;if(!ok)return}   // los dientes los da la app por daDientes
  else daDientes(id,'web'+Date.now());f()});b.setAttribute('aria-label',n+', '+c+' '+dice('dientes_',{n:c})+', '+precios[id]);const x=deMas(id,c);if(x)b.append(nodo('em','',x,svg('di','d')));return b});
function daDientes(id,tx){                                  // la app llama aquí cuando Apple confirma una bolsa; tx evita darla dos veces
  const b=BOLSAS.find(q=>q[0]===id);if(b&&!G.cobros.includes(tx)){G.cobros=[...G.cobros.slice(-40),tx];G.dientes+=b[2];cuenta();guardar();sfx.caja();if(fase==='tienda'&&!abierta){poner('risa',.8);di(dice('contados'),1e9);pintaTienda()}}
  nativo('cobrado',{tx});
}
window.daDientes=daDientes;
function bolsas(faltan,vuelve){                             // sale cuando no llega para algo
  const g=nodo('div','tres',...fichasBolsa(()=>{cerrar();vuelve()}));
  ventana({titulo:dice('faltan',{n:faltan}),texto:dice('faltan_tx')+web(),extra:g,botones:[[dice('volver'),()=>{cerrar();vuelve()}]]});
}
/* La web pública solo tiene el reto: el resto del juego es la app */
function publica(){
  $('reto').hidden=!PUB.app;$('tienda').hidden=true;$('reto').onclick=()=>open(PUB.app,'_blank');$('r2').hidden=true;$('reto').querySelector('span').dataset.t='consigue';$('reto').querySelector('span').textContent=dice('consigue');
}
$('jugar').onclick=juega_;$('ados').onclick=empiezaDuo;$('mas').onclick=ajustes;$('ant').onclick=()=>pasaMundo(-1);$('sig').onclick=()=>pasaMundo(1);
$('reto').onclick=()=>{audio();if(G.reto.n===hoy()){fase='niveles';ponLugar(mundoDe(hoy()));muestraReto()}else previoReto()};
$('tienda').onclick=()=>{if(fase!=='tienda')abreTienda()};
$('cie').onclick=()=>{audio();menu(deDonde)};
$('seg').onclick=()=>{audio();ofertaPro(abreTienda)};
$('rest').onclick=async()=>{const r=await nativo('restaura');if(r&&r.ok){activaPro(r.plan);abreTienda()}else di(dice(app?'sin_compra':'solo_app'),1e9)};
$('priv').onclick=()=>{audio();ventana({titulo:dice('letra'),texto:dice('priva')+dice('_')+dice('hecho'),botones:[[dice('volver'),()=>{cerrar();abreTienda()}]]})};
$('son').onclick=()=>{G.mudo=!G.mudo;audio();if(sal)sal.gain.value=G.mudo?0:1.8;$('son').setAttribute('aria-pressed',!G.mudo);guardar()};
$('pau').onclick=pausar;
document.addEventListener('visibilitychange',()=>{if(document.hidden)pausar()});

/* ================= Partida ================= */
function nuevaRonda(n){                                     // torneo: gana quien meta cinco
  if(faltaPermiso()){const m=modo;return pidePermiso(()=>{modo=m;nuevaRonda(n)})}
  const inf=modo==='infernal';ronda=n;pega=null;vuelta=0;total=0;fiero=inf?1.16:1;velasMax=inf?3:5;ponVelas(velasMax);ponDientes(5);limpiar();
  seguido=escudo=false;golpeN=0;inicio=tiempo;mide('level_started',nivel_());if(!inf&&n>G.mundos[lugar]){G.mundos[lugar]=n;guardar()}
  fase='espera';poner('normal',0);enJuego(true);marcador();sfx.campana();
  luego(.35,()=>presenta(nodo('p','',NIVEL[n]),titular(riv(n).n),nodo('p','',dice(inf?'infernal_exp':'gana5')+(casa().aviso&&n<2?dice('_')+casa().aviso:''))));
  if(!inf&&!n&&!lugar&&G.partidas<1)return luego(2.1,ensenaDedo);
  luego(2.1,()=>{$('card').hidden=true;di(riv(n).di,1.3);ayuda()});luego(3.2,sacaEl);
}
/* La primera partida se aprende jugando, sin leer reglas antes. guia 1: el hueso se mueve solo con un dedo pintado hasta que lo mueves tú.
   guia 2: te cae el disco y el rival se aparta hasta que le quitas el primer diente. Lo del hueco se cuenta la primera vez que pasa */
let guia=0,guiaX=0,guiaN=0,guiaT=0,hueco=false;
function ensenaDedo(){$('card').hidden=true;guia=1;guiaX=yo.tx;guiaN=guiaT=0;hueco=false;aviso(dice(raton?'r_raton':'r_dedo'));$('dedo').hidden=raton}
function guiando(dt){
  const d=Math.abs(yo.tx-guiaX);if(d>1e-6||dedo){guiaN+=d;$('dedo').hidden=true}
  else if(!guiaN&&!raton&&!calma.matches){guiaT+=dt;yo.tx=Math.sin(guiaT*2.6)*.42;$('dedo').style.transform='translateX('+(yo.x*XK*AL/(26*Math.tan(ojo.fov*Math.PI/360))).toFixed(1)+'px)'}
  guiaX=yo.tx;if(guiaN>.7){guia=2;aviso(dice('r_gol'));luego(.5,sacaYo)}
}
let seguido=false,escudo=false,golpeN=0,inicio=0;           // diente postizo pagado, escudo gastado, golpes para el torno y cuándo empezó
function empiezaReto(n){                                    // reto del día: los mismos rivales, sin parar, hasta quedarte sin dientes
  ponLugar(mundoDe(n));num=n;pega=pegaDe(n);mide('challenge_started',{mode:tipoReto()});van3.fill(0);inicio=tiempo;vuelta=total=0;ronda=ESCALON[0];fiero=1;velasMax=3;ponVelas(3);ponDientes(5);limpiar();
  Object.assign(el,{x:0,vx:0,z:LEN-.3,aturde:0,visto:false});Object.assign(yo,{x:0,z:YZ,vx:0,vz:0,tx:0,tz:YZ});Object.assign(disco,{x:0,z:3,vx:0,vz:0,bandas:0});tiempoF=banT=0;yo.golpe=-1;   // todo el mundo sale del mismo sitio
  fase='espera';poner('normal',0);enJuego(true);marcador();sfx.campana();
  luego(.35,()=>presenta(nodo('p','',duelo?mayus(dice('te_reta',{nombre:rival_()})):dice(modo==='practica'?'practica_rot':'reto_n',{n})),titular(pega.n),nodo('p','',pega.d+dice('_')+(duelo?dice('pasar_de',{nombre:rival_(),n:duelo.g}):dice('reto_corto')))));
  luego(3.4,()=>{$('card').hidden=true;di(dice(modo==='practica'&&!duelo?'no_cuenta':'cuantos_hoy'),1.1);ayuda()});luego(4.4,sacaEl);
}
const titular=t=>{const b=nodo('b','',t);b.style.fontSize=cabe(t,Math.min(AN,480)-36,Math.min(48,AN*.125),24,2)+'px';return b};
const ayuda=()=>{if(G.partidas<2&&!golpes)aviso(dice(raton?'tip_raton':'tip_dedo'))};
const gordo=()=>hay('queso')||hay('cabezon'),anchoEl=()=>(riv().w*1.22-(gordo()?.06:0))*EST;   // con discos enormes, palos más cortos
const radio=()=>(hay('queso')||hay('cabezon')?.24:hay('uva')?.125:miDisco().r||.18)*EST,con=()=>(disco.r+GROSOR)/ZK;   // a qué distancia se tocan palo y disco
const vr=()=>(hay('hielo')?1.2:gordo()?1.1:1)*(miDisco().vel||1)*(miMesa().vel||1);   // y según la mesa y el disco, todo corre más o menos
function sopla(){                                           // al empezar cada punto se prepara lo que el mundo pone en la mesa
  tiraDado(2);viento=hay('aire')?(dado()<.5?-1:1)*(1.1+dado()*1.1)*EST:hayTruco('ventisca')?(dado()<.5?-1:1)*(.5+dado()*(.5+ronda*.2))*EST:0;
  charcos=[];if(hayTruco('barro'))for(let i=0;i<1+(ronda>1);i++)charcos.push({x:(dado()-.5)*1.1,z:1.9+dado()*1.1+i*1.3,r:(.34+dado()*.12)*EST,g:R()*6});
  Object.assign(disco,{buzo:false,salta:0,fren:false,pasa:false,traga:0});el.suj=0;
}
function sacaEl(){fase='saque';sopla();el.mareo=el.mareo>1?1:0;disco.hay=true;disco.alto=0;disco.vx=disco.vz=disco.giro=0;disco.halo=false;rally=0;el.tx=(dado()-.5)*1.1;luego(.78,()=>{fase='juego';tiraEl(true)})}
function sacaYo(){
  fase='cae';sopla();Object.assign(disco,{hay:true,x:0,z:LEN*.46,vx:0,vz:0,giro:0,alto:120,halo:false});salto=true;rally=0;
  luego(.36,()=>{disco.alto=0;fase='juego';disco.vz=-2.7;disco.vx=(dado()-.5)*1.1;sfx.clac();fx.polvo(disco.x,disco.z)});
}
function tiraEl(saque){
  const llega=saque?0:disco.vz;
  const q=riv(),lim=1-disco.r;rally++;tiraDado(0);
  let v=q.tiro*fiero*vr()*(.92+dado()*.16)*(1+Math.min(rally,50)*.011)*(saque?.86:1)*(el.bravo?1.34:1)*(el.mareo?.8:1);
  if(!saque&&el.carga===1)v*=1.3;
  v+=Math.max(0,llega-v)*.22;                               // si le tiras fuerte, vuelve algo más deprisa
  const vivo=DENTYO.x.filter((_,i)=>dYo[i]),da=dado(),db=dado();
  let a=da<q.esquina?(yo.x>0?-1:1)*(.5+db*.42)*EST:(db*2-1)*.72*EST;
  if(vivo.length&&dado()<.10+.10*ronda+.012*lugar)a=vivo.reduce((m,x)=>Math.abs(x-a)<Math.abs(m-a)?x:m)+(db-.5)*.16*EST;   // cuanto mejor es, más busca un diente que te quede
  if(!saque&&dado()<q.banda)a=(a>0?1:-1)*2*lim-a;             // rebota antes en la banda
  const t=Math.max(.2,(disco.z-YZ-.05)/v);
  disco.vz=-v;disco.giro=0;disco.halo=false;disco.bandas=0;disco.remate=el.bravo;disco.fren=false;disco.mio=false;el.bravo=false;disco.buzo=disco.salta=0;
  if(dado()<q.curva&&Math.abs(a)<1){disco.giro=(dado()<.5?-1:1)*(1.9+dado()*1.3)*EST/(t*t);disco.halo=q.gorro==='halo'}
  else if(dado()<q.truco)truco(saque);
  disco.vx=clamp((a-disco.x)/t-(disco.giro+viento)*t/2,-v*.85,v*.85);
  disco.z=el.z-con()-.01;disco.vr=(R()<.5?-1:1)*11;el.visto=false;el.carga=0;
  sfx.suyo();fx.chispas(disco.x,disco.z+.15,5,.7);
}
/* El truco de cada mundo, cuando toca */
function truco(saque){
  if(hayTruco('bucea'))disco.buzo=1;
  else if(hayTruco('salta'))disco.salta=1;
  else if(hayTruco('tinta')&&!saque){sfx.animal('dano',.5);for(let i=0;i<3;i++)tintas.push({x:(dado()-.5)*1.3,z:1.3+i*1.0+dado()*.7,t:0,d:1.5+dado()*.8,s:.52+dado()*.26,g:R()*6})}
  else if(hayTruco('huevos')&&huevos.length<3){huevos.push({x:(dado()-.5)*1.2,z:2.1+dado()*1.9,r:.14*EST,t:0});sfx.clac()}
}
/* Amago y embestida: sujeta el disco un momento antes de soltarlo */
function agarra(bravo){el.suj=bravo?.55:.30+dado()*.28;el.bravo=bravo;el.am=(el.x>0?-1:1)*(.35+dado()*.4);if(bravo){poner('furia',.7);sfx.animal('risa',.9)}else sfx.clac()}

/* ---------- El choque ----------
   Tu palo es una cápsula: por delante devuelve, por las puntas manda el disco de lado y por detrás también le da. El disco sale
   según por dónde le das y lo rápido que mueves el palo: quieto, rebota; empujando, se acelera; con la punta, cruza la mesa de banda a banda.
   Se calcula en unidades de ancho, con z multiplicada por ZK, para que un choque de lado valga lo mismo que uno de frente */
const TOPE=13.2/XK,VIVO=1.7/XK,TOQUE=3.4/XK;                // lo más deprisa que va el disco, lo mínimo para que nunca se pare y lo mínimo tras darle
const medio=w=>Math.max(.02,w*1.28-GROSOR);                 // medio largo del palo sin las puntas redondas, tal como se dibuja
/* Si el palo que está en (px,pz) toca el disco, lo saca de encima y devuelve hacia dónde empuja */
function toca(px,pz,w){
  const m=medio(w),dx=disco.x-px,cx=clamp(dx,-m,m),ex=dx-cx,ez=(disco.z-pz)*ZK,d=Math.hypot(ex,ez),R0=disco.r+GROSOR;if(d>=R0)return null;
  const nx=d>1e-6?ex/d:0,nz=d>1e-6?ez/d:1;disco.x=px+cx+nx*R0;disco.z=pz+nz*R0/ZK;
  const bx=nx+.16*cx/m*(Math.abs(cx)<m?1:Math.abs(nz)),bz=nz<.2&&nz>-.8&&ex?Math.max(nz*.15,0)+.12:nz,k=Math.hypot(bx,bz);return{x:bx/k,z:bz/k,nx,nz};   // el hueso es algo curvo: cuanto más a un lado, más se abre el tiro. Y con la punta sale cruzado, nunca hacia tus dientes
}
function velocidad(minimo,maximo=TOPE){                     // sujeta la velocidad del disco sin cambiarle el rumbo
  const v=Math.hypot(disco.vx,disco.vz*ZK),k=v<1e-6?1:v<minimo?minimo/v:v>maximo?maximo/v:1;disco.vx*=k;disco.vz*=k;return v*k;
}
function golpeaYo(n){
  const p=miPalo(),d=miDisco(),m=miMesa(),g=(.86+.05*p.f)*(p.p==='mazo'?1.3:1)*(m.rem||1),re=.80*Math.min(1.15,d.acel||1);
  let ux=yo.vx,uz=yo.vz*ZK;const vu=Math.hypot(ux,uz),mx=9/XK;if(vu>mx){ux*=mx/vu;uz*=mx/vu}
  const emp=Math.max(0,ux*n.x+uz*n.z),cierra=emp-(disco.vx*n.x+disco.vz*ZK*n.z);if(cierra<=0)return;
  const q=cierra+(g-1)*emp;let vx=disco.vx+(1+re)*q*n.x,vz=disco.vz*ZK+(1+re)*q*n.z;
  const tx=-n.z,tz=n.x,arr=((ux-vx)*tx+(uz-vz)*tz)*(.10+.03*p.e);vx+=arr*tx;vz+=arr*tz;            // y el palo arrastra un poco al disco cuando lo roza
  disco.vx=vx;disco.vz=vz/ZK;velocidad(TOQUE*vr());disco.mio=true;disco.halo=false;disco.buzo=disco.salta=0;disco.alto=0;
  if(tiempoF-yo.golpe<.14)return;                            // sigue siendo el mismo golpe: empuja, pero no cuenta ni suena otra vez
  yo.golpe=tiempoF;rally++;golpes++;golpeN++;el.visto=false;disco.bandas=0;
  const o=clamp((disco.x-yo.x)/(yo.w+disco.r),-1,1),trueno=p.p==='rayo'&&golpeN%4===0;if(trueno){velocidad(TOPE);sfx.rayo(1);fx.viruta(disco.x,disco.z);fx.sacude(5)}
  disco.giro=p.p==='curva'||m.curva?clamp(yo.vx*.55+o*(m.curva?1.6:.6),-3.4,3.4)*EST:0;if(disco.vz>2.5&&Math.hypot(ux,uz)*XK>.7)apunta();   // la puntería ayuda a quien tira, no a un palo quieto
  if(dientes===1&&disco.vz>0){grabaFuera();grabaDentro()}
  const f=clamp((emp*XK-1.2)/4.5,0,1);disco.remate=f>.55||trueno;if(p.p==='aturde'&&f>.45){el.aturde=.42;poner('dolor',.42);fx.notas(el.x)}sfx.mio(f);if(!esReto()&&G.puesto.palo==='rayo'&&!trueno&&golpeN%4===3)fx.viruta(disco.x,disco.z);vibra(f>.35?'remate':'golpe',f);
  fx.chispas(disco.x-n.nx*disco.r,disco.z-n.nz*disco.r/ZK,4+f*14|0,1+f);
  if(f>.35){remates++;fx.sacude(1.5+f*2.5)}
  if(G.partidas<2&&!guia){
    if(golpes===1)aviso('');
    if(golpes===4&&!remates)aviso(dice(raton?'fuerte_raton':'fuerte_dedo'));
    if(remates===1&&f>.35)aviso(dice('tip_doble'));
    if(golpes===12)aviso('');
  }
}
let tiempoF=0;                                              // reloj de la física, en pasos: el mismo para todos en el reto
/* La ayuda de puntería: arrima el tiro al diente vivo más cercano, y más cuantos menos le quedan */
function apunta(){
  const t=(LEN+.2-disco.z)/disco.vz,l=1-disco.r,x=disco.x+disco.vx*t+(disco.giro+viento)*t*t/2,y=doblar(x,l),q=DENT[lugar].x.filter((_,i)=>dEl[i]);if(!q.length)return;
  const b=q.map(a=>a-y).sort((a,b)=>Math.abs(a)-Math.abs(b))[0];if(Math.abs(b)<.72*EST){const s=doblar(x+.001,l)>y?1:-1;disco.vx+=s*b*(.30+.09*(5-dientes))/t}
}
const doblar=(x,l)=>{const a=4*l;let m=((x+l)%a+a)%a;return m<=2*l?m-l:3*l-m};   // dónde acaba tras rebotar
function paso(dt){
  tiempoF+=dt;
  for(const q of cola)q.t-=dt;
  const ya=cola.filter(q=>q.t<=0);if(ya.length){cola=cola.filter(q=>q.t>0);ya.forEach(q=>q.f())}
  if(modo==='duo')return pasoDuo(dt);
  if(guia===1)guiando(dt);
  // mi palo
  const mx0=yo.x,mz0=yo.z,a=1-Math.exp(-dt*46),nx=yo.x+(yo.tx-yo.x)*a,nz=yo.z+(yo.tz-yo.z)*a;
  yo.vx+=((nx-yo.x)/dt-yo.vx)*.3;yo.vz+=((nz-yo.z)/dt-yo.vz)*.3;yo.x=nx;yo.z=nz;
  if(!raton&&!dedo)yo.tz+=(YZ-yo.tz)*dt*1.3;      // vuelve a su sitio solo si no lo estás tocando
  // su palo
  const q=riv(),ez0=el.z;let tz=LEN-.3;
  if(el.aturde>0)el.aturde-=dt;
  for(const h of huevos)h.t+=dt;if(tintas.length){for(const t of tintas)t.t+=dt;tintas=tintas.filter(t=>t.t<t.d)}
  if(fase==='juego'){
    if(el.suj>0){                                          // tiene el disco agarrado
      el.suj-=dt;el.tx=el.bravo?el.x:Math.sin(el.suj*13)*.12+el.am*(el.suj<.16?-1:1)*.6;tz=el.bravo?LEN-.12:LEN-.3;
    }else if(disco.z>LEN*.5+.15&&disco.z<el.z+.1&&Math.abs(disco.vz)<2.2&&disco.traga<=0){   // se ha quedado lento en su campo: sale a por él
      if(!el.visto){el.visto=true;tiraDado(1);el.reac=q.reac/fiero*(.8+dado()*.5);el.err=(dado()-.5)*.3*EST*q.err;el.carga=0}
      el.reac-=dt;if(el.reac<=0){el.tx=disco.x+disco.vx*.08+el.err;tz=clamp(disco.z+(Math.abs(disco.x-el.x)<el.w?con()*.8:con()+.25),LEN*.5+.5,LEN-.3)}
    }else if(disco.vz>0){
      const t=(el.z-con()-disco.z)/disco.vz;
      if(!el.visto){el.visto=true;tiraDado(1);el.reac=q.reac/fiero*(.8+dado()*.5);el.err=(dado()+dado()+dado()-1.5)*1.55*EST*q.err/fiero*(.62+disco.vz/14)*(1+Math.max(0,rally-14)*.025)*(miDisco().lio||1)*(el.mareo?1.7:1);el.carga=dado()<q.fuerte?.01:0}
      el.reac-=dt;
      if(el.reac<=0&&t>2.2)el.tx=disco.x*.3;else if(el.reac<=0&&t>0)el.tx=doblar(disco.x+disco.vx*t+viento*t*t/2,1-disco.r)+el.err*clamp(.5+t*.8,0,1);
      if(t<.13)tz=LEN-.85;
      if(el.carga>0)el.carga=Math.min(1,el.carga+dt*4);
    }else{el.visto=false;el.tx=disco.x*.22}
    if(guia===2)el.tx=disco.x>0?-.8:.8;
  }
  const mano=el.aturde>0?0:q.mano*EST*fiero*(el.suj>0?1.25:1),obj=clamp((el.tx-el.x)*13,-mano,mano);el.vx+=(obj-el.vx)*Math.min(1,dt*20);el.x=clamp(el.x+el.vx*dt,-1+el.w*.55,1-el.w*.55);
  el.z+=clamp((tz-el.z)*22,-6,6)*dt;
  // disco
  disco.rot+=disco.vx*dt*2;
  if(fase==='saque'||el.suj>0){disco.x=el.x;disco.z=el.z-con()-.02}
  if(fase==='cae')disco.alto=Math.max(0,disco.alto-dt*330);
  if(fase!=='juego'&&fase!=='fuera')return;
  if(disco.traga>0){if((disco.traga-=dt)<=0)escupe();return}
  if(el.suj>0||el.bravo){if(el.suj<=0)tiraEl(false);return}
  const z0=disco.z,l=1-disco.r;let x1,z1;
  disco.vx+=(disco.giro+viento)*dt;
  if(fase==='fuera'){disco.x+=disco.vx*dt;disco.z+=disco.vz*dt;return}
  // cuatro trocitos por paso, para que ni el disco ni el palo se atraviesen por deprisa que vayan
  const fx1=yo.x,fz1=yo.z,h=dt/4;if(disco.pasa&&disco.z>yo.z+con()+.05)disco.pasa=false;
  for(let i=1;i<=4;i++){
    z1=disco.z;disco.x+=disco.vx*h;disco.z+=disco.vz*h;bandas(l,z1);
    if(disco.pasa)continue;const k=i/4,px=mx0+(fx1-mx0)*k,pz=mz0+(fz1-mz0)*k,n=toca(px,pz,yo.w);
    if(n){golpeaYo(n);x1=disco.x;const zt=disco.z;bandas(l,z1);if(disco.x!==x1||disco.z!==zt){const m=medio(yo.w),ex=disco.x-px,q=ex-clamp(ex,-m,m),ez=(disco.z-pz)*ZK,f=disco.r+GROSOR-Math.hypot(q,ez);if(f>0){yo.x-=n.nx*f;yo.z-=n.nz*f/ZK}}}   // el disco está contra la banda: cede el palo
  }
  mundoMueve(dt);bandas(l,disco.z);
  // corre sobre aire: casi no pierde velocidad y nunca se queda parado. Si va muy despacio a lo largo, la mesa lo lleva hacia el campo en el que está
  {const en=charcos.length?.75:1;if(disco.mio){const k=1-.10*dt;disco.vx*=k;disco.vz*=k}if(Math.abs(disco.vz)<1.3)disco.vz+=(disco.z<LEN/2?-1:1)*2.4*dt;velocidad(VIVO*en,disco.mio?TOPE:99)}
  if(miMesa().frena&&!disco.fren&&disco.vz<0&&disco.z<2.7){disco.fren=true;disco.vz*=miMesa().frena;disco.vx*=miMesa().frena}
  const c=con();
  if(ez0-z0>=c-.002&&el.z-disco.z<c&&Math.abs(disco.x-el.x)<el.w+disco.r*.8&&disco.vz>-.4){
    if(hayTruco('amago')&&dado()<q.truco)agarra(false);else if(hayTruco('embiste')&&dado()<q.truco*.7)agarra(true);else tiraEl(false);
  }
  else if(disco.vz>0&&disco.z<el.z&&el.hay&&suPunta());
  else if(disco.z>LEN+.2)muerde(true);
  else if(disco.z<.02&&disco.vz<0&&miPalo().p==='escudo'&&!escudo){escudo=true;salva(dice('escudo'));sfx.doble()}
  else if(disco.z<.02&&disco.vz<0&&miDisco().muerde&&!disco.mordio){disco.mordio=true;if(R()<miDisco().muerde){salva(dice('nac'));sfx.clac()}}
  else if(disco.z<-.25)muerde(false);
}
/* Las bandas de los lados y las esquinas del fondo */
function bandas(l,z0){
  if(Math.abs(disco.x)>l){const s=Math.sign(disco.x),v=Math.abs(disco.vx);disco.x=s*Math.max(0,2*l-Math.abs(disco.x));if(s*disco.vx>0){disco.vx=-s*v*.95*(miMesa().ban||1);disco.giro=0;disco.halo=false;if(v>.5){disco.bandas++;if(tiempoF-banT>.05){sfx.banda();fx.chispas(s*(l+disco.r-.03),disco.z,4,.6);if(v*XK>1.6)vibra('banda',clamp(v*XK/9,.15,1))}banT=tiempoF}}}
  if(Math.abs(disco.x)<=BOCA)return;const a=FONDO,b=modo==='duo'?LD-FONDO:LEN+.02;
  if(disco.vz<0&&disco.z<a&&z0>=a-.001){disco.z=2*a-disco.z;disco.vz*=-.95;sfx.banda();fx.chispas(disco.x,.05,4,.6)}
  else if(disco.vz>0&&disco.z>b&&z0<=b+.001){disco.z=2*b-disco.z;disco.vz*=-.95;sfx.banda();fx.chispas(disco.x,LEN,4,.6)}
}
let banT=0;
/* Si no llega de lleno, el disco le da en la punta del palo y sale desviado */
function suPunta(){
  const n=toca(el.x,el.z,el.w);if(!n)return false;const u=el.vx*n.x,c=u-(disco.vx*n.x+disco.vz*ZK*n.z);if(c>0){disco.vx+=1.8*c*n.x;disco.vz+=1.8*c*n.z/ZK;velocidad(TOQUE);sfx.suyo();fx.chispas(disco.x,disco.z,5,.7)}bandas(1-disco.r,disco.z);return true;
}
/* Qué diente toca el disco, el más cercano; -1 si pasa por un hueco */
function diente(suyo){
  const f=suyo?DENT[lugar]:DENTYO,v=suyo?dEl:dYo;let k=-1,m=9;for(let i=0;i<5;i++)if(v[i]){const d=Math.abs(disco.x-f.x[i]);if(d<f.w[i]/2+disco.r*.62&&d<m){m=d;k=i}}return k;
}
function muerde(suyo){const i=diente(suyo);if(i<0)traga(suyo);else if(suyo)golMio(i);else golSuyo(i)}
/* Por un hueco no hay gol: se lo traga y lo escupe */
function traga(suyo){
  disco.traga=.46;disco.hay=false;disco.suyo=suyo;disco.buzo=disco.salta=0;disco.alto=0;tintas=[];sfx.glup();vibra('glup');grita(dice('glup'));if(G.partidas<1&&modo==='torneo'&&!hueco){hueco=true;aviso(dice('r_hueco'));luego(3.6,()=>{if(guia)aviso(dice('r_gol'));else aviso('')})}if(suyo)K.gl=1;else for(const d of mios)d.userData.v+=(R()-.5)*3;
}
function escupe(){
  disco.traga=0;disco.hay=true;salto=true;disco.bandas=0;disco.giro=0;disco.halo=false;sfx.ptu();rally++;tiraDado(1);
  if(disco.suyo){K.vx=-1.6;disco.x=clamp(disco.x*.4,-.4,.4);disco.z=LEN-.1;const z=el.z;el.z=LEN+con();tiraEl(false);el.z=z;disco.z=LEN-.45}
  else{disco.x=clamp(disco.x*.5,-.6,.6);disco.z=-.1;disco.pasa=true;disco.vz=Math.max(5.6,Math.abs(disco.vz)*.9)*vr();disco.vx=(dado()-.5)*2.4*EST;apunta()}
  fx.chispas(disco.x,clamp(disco.z,.1,LEN-.3),8,.8);
}
function salva(t){disco.z=.02;disco.vz=Math.abs(disco.vz)*1.02;disco.giro=0;disco.salta=disco.buzo=0;disco.alto=0;grita(t);fx.chispas(disco.x,.1,22,1.5);fx.sacude(3);vibra('remate')}
/* Lo que cada mundo le hace al disco mientras corre */
function mundoMueve(dt){
  if(disco.vz<0)disco.mordio=disco.z>1?false:disco.mordio;
  if(disco.salta===1&&disco.vz<0&&disco.z<LEN*.68){disco.salta=2;disco.st=0;sfx.bote();fx.polvo(disco.x,disco.z);disco.vz*=.86;const t=Math.max(.2,(disco.z-YZ-.05)/-disco.vz),L_=.85*EST,va=clamp(disco.x+disco.vx*t,-L_,L_),s=(.3+dado()*.35)*EST;let a=va+(dado()<.5?-s:s);if(Math.abs(a)>L_)a=va+(va>0?-s:s);disco.vx=(a-disco.x)/t}   // el salto cambia el rumbo, siempre a una distancia que da tiempo a cubrir
  if(disco.salta===2){disco.st+=dt;disco.alto=Math.sin(Math.min(1,disco.st/.36)*Math.PI)*46;if(disco.st>=.36){disco.salta=0;disco.alto=0;sfx.clac();fx.polvo(disco.x,disco.z)}}
  for(const c of charcos){const d=Math.hypot(disco.x-c.x,(disco.z-c.z)*ZK);if(d<c.r){const k=1-1.9*dt;disco.vx*=k;disco.vz*=k;if(R()<dt*30)fx.salpica(disco.x,disco.z,barroMt.color.getHex(),1)}}
  if(hayTruco('agujero')){const dx=-disco.x,dz=(LEN/2-disco.z)*ZK,d=Math.hypot(dx,dz)||1;if(d<1.15){const a=(6+ronda*1.3)*(1-d/1.15);disco.vx+=dx/d*a*dt;disco.vz+=dz/d/ZK*a*dt*.45}}
  for(const h of huevos)if(h.t>.35){const dx=disco.x-h.x,dz=(disco.z-h.z)*ZK,d=Math.hypot(dx,dz);if(d<disco.r+h.r){
    const nx=dx/(d||1),nz=dz/(d||1),vx=disco.vx,vz=disco.vz*ZK,p=vx*nx+vz*nz;if(p<0){disco.vx=vx-1.8*p*nx;disco.vz=(vz-1.8*p*nz)/ZK;disco.giro=0}
    h.r=0;fx.salpica(h.x,h.z,HUESO,14);sfx.casca();break}}
  if(huevos.some(h=>!h.r))huevos=huevos.filter(h=>h.r);
}
let salto=false;                                            // el disco acaba de cambiar de sitio: no interpolar
let propina=0;                                              // dientes de más por la mazorca o la muela de oro
/* Un gol a dos bandas vale por dos y a tres por tres: además del que toca, caen los de al lado */
function golMio(i){
  callar();aviso('');guia=0;const n=disco.bandas>2?3:disco.bandas>1?2:1,x=DENT[lugar].x,vx=disco.vx;
  const caen=[i,...[0,1,2,3,4].filter(j=>j!==i&&dEl[j]).sort((a,b)=>Math.abs(x[a]-x[i])-Math.abs(x[b]-x[i]))].slice(0,n);for(const j of caen)dEl[j]=0;dientes=dEl.filter(v=>v).length;const fin=!dientes;
  fase='gol';disco.hay=false;disco.buzo=disco.salta=0;tintas=[];total+=n;propina=(miPalo().p==='propina'?1:0)+(n>1&&miDisco().extra||0);suma(n+propina);
  if(miDisco().mareo){el.mareo=2;fx.chicle(disco.x,LEN);sfx.chicle()}if(n>1)sfx.doble();
  for(const j of caen)fx.mella(j,vx,fin);K.vx=-3.4;K.vy=2.4;K.rz=(R()-.5)*.22;fx.chispas(disco.x,LEN,10,1);sfx.diente();sfx.animal('dano',.9);vibra(fin?'crac':'gol');fx.sacude(fin?9:4+n);botaDeco(fin?1.6:.8+n*.2);marcador('yo');
  if(fin)return nocaut(n);
  cantaGol(n);poner('dolor',1.1);luego(.45,()=>{if(!dientesUno())di(casa().ay[(5-dientes)%4],.8)});luego(1.3,()=>{callar();sacaEl()});
}
const dientesUno=()=>dientes===1;
/* En un reto de un amigo, su marca va delante: cuánto falta, cuándo la igualas y cuándo la pasas */
function cantaDuelo(n){
  const f=duelo.g-total,nombre=rival_();if(f>=0||total-n>duelo.g)return f>0?dice('faltan_para',{n:f+1,nombre}):f?'':dice('igualas',{nombre});
  luego(.25,()=>{sfx.gana();fx.confeti()});return dice('superas',{nombre});
}
const cantaGol=n=>{const s=duelo?cantaDuelo(n):n>1?dice('bandas',{n}):'',g=dientes===1?dice('le_queda'):n>1?dice(n>2?'golazo':'gol'):'';if(g||s)grita(g||s,g?s:'')};
/* El K.O.: la cámara entra en la boca, el último diente viene despacio y se estampa en la pantalla, el disco se queda encajado y el rival, bizco.
   Luego la cámara sale a un retrato y cae el logo. Los tiempos de luego() van a cámara lenta: .25 son un segundo */
function nocaut(n){
  if(!calma.matches){lento=.24;vuela={t:0}}el.hay=false;K.bizco=1;sfx.crac();if(!calma.matches)KC.on=1;luego(calma.matches?.12:.27,()=>{sfx.gana();if(duelo&&total>duelo.g&&total-n<=duelo.g)grita(dice('superas',{nombre:rival_()}));else ponLogo(true)});luego(.25,()=>{vuela=null;if(KC.on)KC.on=2});
  luego(2.2,()=>grabaFuera(true));luego(esReto()?2.0:1.75,esReto()?dentaduraNueva:ganaRonda);
}
function dentaduraNueva(){                                  // en el reto vuelve con dientes nuevos, más bravo, y tú recuperas uno
  vuelta++;ronda=ESCALON[Math.min(vuelta,ESCALON.length-1)];fiero=1+Math.max(0,vuelta-1)*.12;ponDientes(5);brota.fill(1);K.bizco=0;KC.on=0;ponLogo(false);Object.assign(el,{hay:true,w:anchoEl(),tx:0});
  disco.r=radio();fase='espera';poner('furia',1.1);sfx.mecha();
  if(velas<velasMax){const i=[2,1,3,0,4].find(i=>!dYo[i]);dYo[i]=1;velas++;mios[i].userData.v=4}
  marcador();di(casa().nueva[(vuelta-1)%5],1.2);luego(1.5,()=>{callar();sacaEl()});
}
const PRIMA=[5,8,12,18,30];                               // dientes por ganar a cada rival la primera vez; repetir da 3
function ganaRonda(){
  const inf=modo==='infernal',n=ronda,l=lugar,ult=n===4,nuevo=!inf&&n+1>G.mundos[l],pr=inf?(ult?60:6):nuevo?PRIMA[n]:3;
  fase='ventana';lento=1;el.hay=true;el.tx=0;poner('pena',1e9);fx.confeti();G.partidas++;if(nuevo)G.mundos[l]=n+1;suma(pr);mideP(true);
  if(!inf&&n===2)nativo('valora');
  G.lugar=ult&&!inf&&l+1<MUNDOS.length?l+1:l;const s_=[dice('salir'),()=>menu(l),'atr'],vid=[dice('compartir'),comparteVideo,'com'],bote=dice('te_llevas',{n:(total+pr)*doble()}),frase='«'+riv(n).fin+'»',ex=nuevo&&!ult?nodo('p','',dice('abre_rival',{rival:riv(n+1).n})):null;
  luego(.5,()=>{
    if(!ult)return ventana({sobre:1,logo:1,texto:bote,extra:ex,botones:[[dice('siguiente'),()=>nuevaRonda(n+1)],s_,vid]});
    if(inf)return ventana({sobre:1,rotulo:dice('inf_t'),texto:bote,botones:[[dice('otra_vez'),()=>nuevaRonda(0)],s_,vid]});
    const sg=l+1<MUNDOS.length;ventana({sobre:1,rotulo:casa().fin,texto:casa().sig,extra:nodo('p','',bote),botones:[[dice('siguiente'),()=>menu(sg?l+1:l)],s_,vid]});
  });
}
function golSuyo(i){
  const vx=disco.vx;fase='fuera';callar();disco.hay=false;disco.buzo=disco.salta=0;disco.alto=0;tintas=[];vibra('pierde');if(miDisco().mareo)fx.chicle(disco.x,.1);
  dYo[i]=0;velas--;marcador('el');fx.mellaYo(i);fx.sacude(8);botaDeco(1);sfx.pierdeDiente(i);grita(velas===1?dice('te_queda'):velas?azar(casa().ja):dice('perdido'),esReto()&&velas>1?dice('quedan',{n:velas}):'');
  luego(.3,()=>{poner('risa',1.05);sfx.animal('risa',1)});
  luego(1.5,()=>{callar();if(velas<1)(esReto()?finReto:pierde)();else sacaYo()});
}
const mideP=gana=>mide(gana?'level_completed':'level_failed',{...nivel_(),seconds:Math.round(tiempo-inicio),teeth:gana?velas:dientes});
function pierde(){
  fase='ventana';disco.hay=false;sfx.pierde();poner('triunfo',1e9);G.partidas++;guardar();if(!seguido)mideP(false);hasPerdido();   // con el diente postizo ya contó como derrota
}
function hasPerdido(){
  const n=ronda,l=lugar,m=modo,b=[[dice('revancha'),()=>{modo=m;nuevaRonda(n)}],[dice('salir'),()=>menu(l),'atr']];
  if(!seguido)b.push([dice('una_vela',{n:VELA}),()=>paga(VELA,()=>{seguido=true;ponVelas(1);dYo=[0,0,1,0,0];mios[2].userData.v=5;cerrar();enJuego(true);marcador('el');sfx.mecha();fase='espera';poner('furia',1);di(dice('todavia'),1.1);luego(1.4,()=>{callar();sacaYo()})},hasPerdido),'di']);
  ventana({sobre:1,titulo:dice('perdido'),texto:dice(5-dientes>=3?'poco':'empuja')+(total?dice('_')+dice('te_llevas',{n:total*doble()}):''),botones:b});
}
function finReto(){
  fase='ventana';mide('challenge_completed',{mode:tipoReto(),teeth:total});disco.hay=false;cola=[];K.bizco=0;ponLogo(false);callar();sfx.pierde();poner('triunfo',1e9);apuntaReto();if(duelo)finDuelo(true);else muestraReto();
}
/* La práctica también suma en el ranking, con las mismas reglas para todos, pero solo si es el reto de hoy */
function apuntaReto(){
  G.partidas++;if(num===hoy())nativo('marca',{valor:total});if(modo!=='reto')return guardar();
  const salva_=perdona(num);if(salva_)G.perdon=num;G.racha=G.ultimo===num-1||salva_?G.racha+1:G.ultimo===num?G.racha:1;G.ultimo=num;const p=premio(G.racha);G.reto={n:num,total,ronda,premio:p*doble()};
  const rec=total>G.record;if(rec){G.record=total;fx.confeti()}suma(p);nativo('avisa',{racha:G.racha,titulo:dice('av_t',{n:G.racha}),texto:dice(num+2-G.perdon>=7?'av_p':'av_x')});if(rec&&G.partidas>3)nativo('valora');
}

/* ================= Animación ================= */
function animar(dt){
  tiempo+=dt;animaCabeza(dt*lento);{const d=modo==='duo'?1:0;DU.w=calma.matches||Math.abs(d-DU.w)<.002?d:DU.w+(d-DU.w)*(1-Math.exp(-dt*5))}KC.w+=((KC.on?1:0)-KC.w)*(1-Math.exp(-dt*(KC.on?6.5:4)));KC.r+=((KC.on===1?0:1)-KC.r)*(1-Math.exp(-dt*5));if(KC.w<.002&&!KC.on)KC.w=0;
  if(habla>0&&habla<1e6&&(habla-=dt)<=0)callar();
  if(gestoT>0&&gestoT<1e6&&(gestoT-=dt)<=0)gesto='normal';
  if(gritoT>0&&(gritoT-=dt)<=0)$('grito').hidden=true;
  if((parpadeo-=dt)<-.11)parpadeo=1.6+R()*3;
  if(viento&&fase==='juego'&&R()<dt*18)fx.aire(Math.sign(viento));
  animaCosas(dt*lento);
  temblor*=Math.exp(-dt*8);if(temblor<.05)temblor=0;
  if(lento<1&&!vuela)lento=Math.min(1,lento+dt*1.5);
}

/* ================= Escena 3D =================
   Un mundo, un color. Fondo, mesa y animal van del mismo; encima solo hay hueso y negro. Nada brilla ni se degrada.
   El juego lleva las posiciones en sus unidades: x de -1 a 1 y z de 0 (mis dientes) a LEN (los suyos). El mundo 3D usa las
   medidas de la agencia, con la mesa de 2·XK de ancho. lx y lz pasan de unas a otras; el grupo «mesaG» ya las lleva puestas. */
const T3=THREE,PI=Math.PI,C3=h=>new T3.Color(h),V3=(x,y,z)=>new T3.Vector3(x,y,z);
const rdr=new T3.WebGLRenderer({canvas:view,antialias:true,powerPreference:'high-performance'});
rdr.outputColorSpace=T3.SRGBColorSpace;rdr.toneMapping=T3.NoToneMapping;rdr.shadowMap.enabled=true;rdr.shadowMap.type=T3.PCFSoftShadowMap;
const mundo=new T3.Scene(),mini3=new T3.Scene(),ojo=new T3.PerspectiveCamera(40,.5,.5,80);
const MEDL=3,LYO=2.84,ZW=ZK*XK,lx=x=>x*XK,lz=z=>LYO-z*ZW;          // medio largo de la mesa, dónde empiezan mis dientes y metros por unidad de z

/* ---------- luz: un plató con dos paneles y un sol que deja sombras largas ---------- */
function ilumina(){                                         // se guarda en la tarjeta gráfica: si se cae, hay que rehacerla (ver «La imagen», en f_entrada.js)
  const s=new T3.Scene();s.background=C3(0x77716b);const l=(x,y,z,a,b,k)=>{const m=new T3.Mesh(new T3.PlaneGeometry(a,b),new T3.MeshBasicMaterial({color:new T3.Color(k,k,k*.96),side:T3.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};
  l(-5,7,5,5,3.4,7);l(6,3,4,2,6,1.6);l(0,8,-4,9,2,1.4);const p=new T3.PMREMGenerator(rdr);mundo.environment=mini3.environment=p.fromScene(s,.03).texture;p.dispose();
}
ilumina();
const ICI=1.05,ISO=2.35,cielo=new T3.HemisphereLight(0xffffff,0xffffff,ICI),foco=new T3.DirectionalLight(0xfff3e4,ISO),farolL=new T3.PointLight(0xfff0d8,0,4.5,1.2);
foco.position.set(-5,9.5,4.6);foco.target.position.set(0,0,-.9);foco.castShadow=true;foco.shadow.mapSize.set(1536,1536);foco.shadow.radius=5;foco.shadow.bias=-.0005;foco.shadow.normalBias=.018;
Object.assign(foco.shadow.camera,{left:-4,right:4,top:5.4,bottom:-5.4,near:1,far:24});mundo.add(cielo,foco,foco.target,farolL);

/* ---------- mallas ---------- */
const bin=s=>{const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a};
function geo(m){
  const q=new Uint16Array(bin(m.v).buffer),n=new Int8Array(bin(m.n).buffer),o=bin(m.o),N=q.length,p=new Float32Array(N),h=new Float32Array(N),c=new Float32Array(N);
  for(let i=0;i<N;i++){p[i]=m.a[i%3]+(m.b[i%3]-m.a[i%3])*q[i]/65535;h[i]=n[i]/127;c[i]=.42+.58*o[i/3|0]/255}
  const g=new T3.BufferGeometry();g.setAttribute('position',new T3.BufferAttribute(p,3));g.setAttribute('normal',new T3.BufferAttribute(h,3));g.setAttribute('color',new T3.BufferAttribute(c,3));g.setIndex(new T3.BufferAttribute(new Uint16Array(bin(m.i).buffer),1));return g;
}
const GEO={},ge=n=>GEO[n]||(GEO[n]=geo(MODELOS[n]));          // las cabezas se abren cuando hacen falta
const mate=(c,r,e=.45,v=true,m=0)=>new T3.MeshStandardMaterial({color:c,roughness:r,metalness:m,vertexColors:v,envMapIntensity:e});
const HUESO=0xF4ECDD,TINTA=0x17130F,CERA=0xF5431D;
const M={esmL:mate(0xfbf3e2,.24,.6,false),esm:mate(0xfbf3e2,.20,.70),goma:mate(0x080706,.38,.42),neg:new T3.MeshBasicMaterial({color:0x0c0a09}),banda:mate(0xffffff,.5,.4,false),fondo:new T3.MeshBasicMaterial({color:0xffffff}),sombra:new T3.ShadowMaterial({opacity:.17}),pup:new T3.MeshBasicMaterial({color:0xfffaf0})};
const malla=(g,q,m,x=0,y=0,z=0,s=1,sy=s,sz=s)=>{const o=new T3.Mesh(typeof q==='string'?ge(q):q,m);o.position.set(x,y,z);o.scale.set(s,sy,sz);o.castShadow=o.receiveShadow=true;if(g)g.add(o);return o};
const lienzo=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c};
const semilla=s=>()=>(s=s*16807%2147483647)/2147483647;
const css=c=>'#'+c.getHexString(),_k=C3(0),_k2=C3(0),_v=V3(0,0,0),_v2=V3(0,0,0);

/* ---------- piezas de la tienda: cada una son partes de un solo material ---------- */
const MATP={},PZ_={};
function matPieza(i){
  if(MATP[i])return MATP[i];const d=MATES[i],m=mate(d.c,d.r,d.r<.3?.7:.45,true,d.m*.6);if(d.e){m.emissive.set(d.c);m.emissiveIntensity=.55}
  if(d.pat)m.onBeforeCompile=s=>{                             // damero y vichy se pintan por cuentas
    Object.assign(s.uniforms,{q1:{value:C3(d.c)},q2:{value:C3(d.c2)},q3:{value:C3(d.c3||d.c2)}});s.vertexShader='varying vec3 vQ;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vQ=position;');
    s.fragmentShader='varying vec3 vQ;uniform vec3 q1,q2,q3;\n'+s.fragmentShader.replace('#include <color_fragment>',d.pat===1?`diffuseColor.rgb=mix(q1,q2,mod(floor(vQ.x/${d.p}+50.)+floor(vQ.y/${d.p}+50.),2.))*vColor;`:`float a=step(fract(vQ.x/${d.p}+50.25),.5),b=step(fract(vQ.y/${d.p}+50.25),.5);diffuseColor.rgb=mix(mix(q1,q2,max(a,b)),q3,a*b)*vColor;`)};
  return MATP[i]=m;
}
function pieza(n){                                          // grupo nuevo con las mallas compartidas
  if(typeof PIEZAS[n]==='string')n=PIEZAS[n];const l=PZ_[n]||(PZ_[n]=PIEZAS[n].map(m=>[geo(m),m.m])),g=new T3.Group();for(const[q,m]of l)malla(g,q,matPieza(m));return g;
}

/* ================= Los colores ================= */
const TIENDA_C=0x8ADBC3,color=C3(CERA),destino_=C3(CERA),mesaC=C3(0),bandaC=C3(0);
let tinta_=false;                                           // si la letra va en negro
/* Cambia el color de todo: el 3D lo hace poco a poco y la página, por CSS */
function vestirMundo(){
  const t=fase==='tienda',w=casa(),c=t?TIENDA_C:w.c;destino_.set(c);tinta_=t||w.o===1;root.classList.toggle('osc',tinta_);root.classList.toggle('mix',!t&&w.o===2);const h=css(C3(c));root.style.setProperty('--m',h);document.body.style.background=h;document.documentElement.style.background=h;
  const e=document.querySelector('meta[name=theme-color]');if(e)e.content=h;nativo('color',{color:h});
}
function pintaColor(dt,far){
  color.lerp(destino_,dt>1?1:1-Math.exp(-dt*9));_k.copy(color).multiplyScalar(1-.86*far);mundo.background=M.fondo.color.copy(_k);cielo.groundColor.copy(_k).lerp(_k2.set(0xffffff),.35);
  const q=MESA3[tapId];if(q){mesaC.set(q.m);bandaC.set(q.b)}else{mesaC.copy(color).multiplyScalar(.90);bandaC.copy(color).lerp(_k2.set(0xffffff),.10)}
  const m=mesaV.tapa.material;m.color.copy(m.map?_k2.set(0xffffff).multiplyScalar(1-.6*far):mesaC);mesaV.lineas.material.color.copy(q?_k2.set(q.l):_k2.set(0xffffff).lerp(color,.55));M.banda.color.copy(bandaC);cielo.intensity=ICI*(1-.80*far);foco.intensity=ISO*(1-.93*far);farolL.intensity=far*7;
  decoM.color.copy(color).multiplyScalar(1-.6*far);decoS.color.copy(_k.copy(color).multiplyScalar(1-.86*far)).multiplyScalar(.83);
}

/* ================= Suelo y mesa ================= */
const suelo=new T3.Group();mundo.add(suelo);for(const m of[M.fondo,M.sombra]){const s=new T3.Mesh(new T3.PlaneGeometry(70,70),m);s.rotation.x=-PI/2;s.position.y=m===M.sombra?.002:0;s.receiveShadow=m===M.sombra;suelo.add(s)}
const mesa3=new T3.Group(),mesaG=new T3.Group();mundo.add(mesa3);mesaG.scale.setScalar(XK);mesaG.position.z=LYO;mesa3.add(mesaG);   // en mesaG, x va de -1 a 1 y z=-zj·ZK
const zw=z=>-z*ZK;
/* Una mesa de medio ancho X. Hay dos: la de siempre y la de dos jugadores, más ancha, que se hace la primera vez que hace falta.
   Las líneas van en su propia capa, para que cambien de color a la vez que el mundo */
const TW=1024,TH=2880;
function hazMesa(X){
  const g=new T3.Group(),an=2*X+.10,k=X>XK?.72:1,W=TW*an/(2*XK+.10),a=X+.10,b=MEDL-.02,r=.09,s=new T3.Shape();s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
  const q=new T3.ExtrudeGeometry(s,{depth:.28,bevelSize:.04,bevelThickness:.04,bevelSegments:4,curveSegments:8});q.rotateX(PI/2);q.translate(0,-.04,0);malla(g,q,M.banda);
  for(const q of[-1,1]){const h=malla(g,new T3.CapsuleGeometry(.062,2*MEDL-.24,8,18),M.banda,q*(X+.075),.045,.02);h.rotation.x=PI/2}
  for(const q of[-1,1])for(const e of[-1,1]){const a=.86,b=X+.075,h=malla(g,new T3.CapsuleGeometry(.062,b-a,8,18),M.banda,q*(a+b)/2,.045,e*(MEDL-.08));h.rotation.z=PI/2}   // las cuatro esquinas, a los lados de cada boca
  const dibuja=f=>{const t=new T3.CanvasTexture(lienzo(Math.round(W*k),Math.round(TH*k),c=>{c.scale(k,k);f(c,W,TH)}));t.anisotropy=8;return t},plano=(m,y)=>{const o=new T3.Mesh(new T3.PlaneGeometry(an,2*MEDL-.06),m);o.rotation.x=-PI/2;o.position.y=y;g.add(o);return o};
  const tapa=plano(mate(0xffffff,.55,.35,false),.002),lineas=plano(new T3.MeshBasicMaterial({transparent:true,depthWrite:false,map:dibuja((c,w,h)=>{const u=w/an;c.strokeStyle=c.fillStyle='#fff';c.lineWidth=.022*u;c.beginPath();c.moveTo(.07*u,h/2);c.lineTo(w-.07*u,h/2);c.stroke();c.beginPath();c.arc(w/2,h/2,.36*u,0,TAU);c.stroke();c.beginPath();c.arc(w/2,h/2,.05*u,0,TAU);c.fill();for(const y of[0,h]){c.beginPath();c.arc(w/2,y,.52*u,0,TAU);c.stroke()}})}),.004);
  tapa.receiveShadow=true;mesa3.add(g);return{g,X,tapa,lineas,dibuja,id:''};
}
const mesas=[hazMesa(XK)];let mesaV=mesas[0];
/* Cada mesa: color de la tabla, de las bandas, de las líneas y el dibujo, si lleva. Sin color, la de casa: la del mundo */
const MESA3={
  ataud:{m:'#8A4B2A',b:'#5B2F1E',l:'#F4ECDD',f(c,w,h){c.fillStyle='#7d4224';for(let i=0;i<5;i++)c.fillRect(i*w/5-3,0,6,h);c.fillStyle='#F4ECDD';c.fillRect(w/2-22,h*.30,44,h*.40);c.fillRect(w/2-150,h*.39,300,44)},sin:1},
  azulejo:{m:'#F4ECDD',b:'#2B45D4',l:'#2B45D4',f(c,w,h){const a=w/6;for(let j=0;j<h/a;j++)for(let i=0;i<6;i++){const o=i%5===0||j%4===0;c.fillStyle=o?'#2B45D4':'#F4ECDD';c.beginPath();c.roundRect(i*a+4,j*a+4,a-8,a-8,14);c.fill()}},base:'#D8D0C0'},
  billar:{m:'#1F9B57',b:'#7A4430',l:'#F4ECDD'},
  ajedrez:{m:'#F4ECDD',b:'#17130F',l:'#F5431D',f(c,w,h){const a=w/6;c.fillStyle='#4a433c';for(let j=0;j<h/a;j++)for(let i=0;i<6;i++)if((i+j)%2)c.fillRect(i*a,j*a,a,a)}},
  hielo:{m:'#A9DDF3',b:'#E3BE8B',l:'#F4ECDD'},
  lava:{m:'#2a2522',b:'#17130F',l:'#F5431D',f(c,w,h){c.strokeStyle='#F5431D';c.lineWidth=9;for(const[x,y,q]of[[.27,.13,150],[.74,.24,190],[.26,.36,190],[.74,.64,190],[.27,.76,190],[.74,.87,150]])for(const k of[1,.72,.44]){c.beginPath();c.arc(x*w,y*h,q*k,0,TAU);c.stroke()}},rojo:1},
  galaxia:{m:'#FF8420',b:'#F4ECDD',l:'#17130F',f(c,w,h){c.strokeStyle='#17130F';c.lineWidth=7;for(let i=0;i<9;i++){c.beginPath();c.arc(w/2,h/2,w*(.16+i*.036),0,TAU);c.stroke()}c.fillStyle='#FFC21A';c.beginPath();c.arc(w/2,h/2,w*.12,0,TAU);c.fill()}},
  arana:{m:'#FBF3E4',b:'#E8321A',l:'#17130F',f(c,w,h){const a=w/8;c.fillStyle='rgba(232,50,26,.55)';for(let i=0;i<8;i+=2)c.fillRect(i*a,0,a,h);for(let j=0;j<h/a;j+=2)c.fillRect(0,j*a,w,a)}}
};
let tapId='';
function vestirMesa(){
  const id=tapId=mesaDe(),q=MESA3[id],m=mesaV,t=m.tapa.material;if(id===m.id)return;m.id=id;if(t.map){t.map.dispose();t.map=null}m.lineas.visible=!(q&&q.sin);
  if(q&&q.f){t.map=m.dibuja((c,w,h)=>{c.fillStyle=q.base||q.m;c.fillRect(0,0,w,h);q.f(c,w,h)});t.map.colorSpace=T3.SRGBColorSpace}
  t.roughness=id==='hielo'||id==='lava'?.18:id==='billar'||id==='arana'?.9:.55;t.needsUpdate=true;
}
function ponMesa(){                                         // entre dos, la ancha. Al volver a la portada sigue la que estaba hasta que se hunde del todo
  const i=modo==='duo'?1:0;if(!i&&fase==='titulo'&&abre>.02)return;const m=mesas[i]||(mesas[i]=hazMesa(ANCHA*XK));if(m===mesaV)return;mesaV.g.visible=false;mesaV=m;m.g.visible=true;vestirMesa();
}

/* ================= Los rivales =================
   La misma dentadura humana para todos. Medidas de la cabeza: o, ojo; rx y ry, su giro; y, z y k, dónde va la boca y cuánto se curva */
const DX=[-.545,-.283,0,.283,.545],DW=[.232,.258,.282,.258,.232],SX=[-.60,-.305,0,.305,.60],SW=[.262,.282,.296,.282,.262],YX=[-.60,-.302,0,.302,.60],YW=[.275,.290,.300,.290,.275];
const PIE={calavera:-.55,gato:-.60,pato:-.54,vaca:-.62,rana:-.54,pinguino:-.76,pulpo:-.70,gallina:-.92,cerdo:-.66,marciano:-.66,raton:-.62};   // por dónde apoya cada cabeza
const GO={calavera:[.56,-.06,1.04],gato:[.24,-.04,.94],pato:[.58,-.10,.86],vaca:[.60,-.10,.72],rana:[-.18,-.04,.86],pinguino:[.60,-.08,.88],pulpo:[.72,-.14,1.0],gallina:[.62,-.10,.80],cerdo:[.20,-.06,1.0],marciano:[.36,-.10,1.08]};   // sitio del gorro: alto, fondo y talla
const CABEZAS={};
function hazCabeza(k){
  const g=new T3.Group(),h={g,k,di:[],pu:[],ojos:[],gorro:null},cal=k==='calavera',f=CARAS[k];h.piel=mate(0xffffff,.62,.4);
  if(k==='pinguino'&&!GEO.careta){                          // la careta, del mismo color en otro tono
    const q=GEO.careta=ge(k),p=q.attributes.position,c=q.attributes.color;for(let i=0;i<p.count;i++){const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i);if(z>.25&&(((x-.40)/.40)**2+((y-.70)/.46)**2<1||(x/.86)**2+((y+.08)/.50)**2<1)&&!((x/.30)**2+((y-.24)/.14)**2<1&&z>.80))c.setXYZ(i,c.getX(i)*1.42,c.getY(i)*1.16,c.getZ(i)*1.06)}}
  h.cara=malla(g,k,h.piel);
  const dn=(x,y,z,w,al,fo,ry)=>{const d=malla(g,'diente',M.esm,x,y,z,w,al,fo);d.rotation.y=ry;d.receiveShadow=false;d.userData.p=d.position.clone();h.di.push(d)};
  if(cal){
    h.ojo=[.45,.66,.70];h.base=[0,.50,-MEDL-.78];h.boca=[0,-.275,.92,.25];SX.forEach((x,i)=>{const y1=Math.abs(x)>.5?-.44:-.47;dn(x,(.02+y1)/2,.80-.34*x*x,SW[i],.02-y1,.29,Math.atan(.68*x))});
    for(const s of[-1,1]){const c=malla(g,new T3.CircleGeometry(.247,40),M.neg,s*.45,.66,.70);c.castShadow=false;const aro=malla(g,new T3.TorusGeometry(.252,.046,12,48),M.neg,s*.45,.66,.755);aro.rotation.order='YXZ';aro.rotation.set(-.12,s*.34,0);aro.castShadow=false;h.pu.push({o:malla(g,new T3.SphereGeometry(.060,20,14),M.pup,s*.45,.62,.775),x:s*.45,y:.66,s});const n=malla(g,new T3.CapsuleGeometry(.042,.14,6,12),M.neg,s*.074,.345,.918);n.rotation.set(-.12,0,s*.32);n.castShadow=false}
    h.placa=malla(g,new T3.BoxGeometry(1.30,.46,.10),M.neg,0,-.10,.50);
  }else{
    const{o,rx,ry,y,z,k:kc,r=.235,e=1,fr=0,dos}=f;h.ojo=[o[0]||.30,o[1],o[2]];h.base=[0,e===1?.375:.36,-MEDL-.80-(z-.86)];h.boca=[0,y,z-.02,.225];
    if(dos)for(const s of[-1,1])dn(s*.118,-.33,.98,.215,.46,.16,0);
    else{DX.forEach((v,i)=>{const x=v*e;dn(x,y+.005,z-.02+fr-kc*x*x,DW[i]*e,.39,.25,Math.atan(2*kc*x))});malla(g,new T3.BoxGeometry(1.36*e,.40,.05),M.neg,0,y,z-.27).castShadow=false}
    if(k==='gato'||k==='raton'){const m=h.piel2=mate(0xffffff,.6,.4,false);for(const s of[-1,1])for(const[a,b]of k==='gato'?[[.10,.30],[-.02,.04],[-.14,-.23]]:[[.06,.20],[-.08,-.12]]){const v=V3(s*.56,b-a,-.16),c=malla(g,new T3.CylinderGeometry(.009,.017,v.length(),6),m,s*(k==='gato'?1.14:.66),(a+b)/2,k==='gato'?.34:.80);c.quaternion.setFromUnitVectors(V3(0,1,0),v.normalize());c.castShadow=false}}
    for(const s of o[0]?[-1,1]:[1]){const q=new T3.Group();q.position.set(s*o[0],o[1],o[2]);q.rotation.order='YXZ';q.rotation.set(rx*PI/180,s*ry*PI/180*(o[0]?1:0),0);g.add(q);malla(q,'disco',M.goma,0,0,.012,r+.030,r+.030,.25);h.pu.push({o:malla(q,new T3.SphereGeometry(o[0]?.058:.085,20,14),M.pup,0,0,.075),x:0,y:0,s:o[0]?s:0});h.ojos.push(q);
      if(dos&&s<0)malla(q,new T3.TorusGeometry(.30,.035,14,44),mate(0xF4BC36,.26,.6,false,.6),0,0,.08)}
  }
  h.go=new T3.Group();const q=GO[k]||[0,0,1];h.go.position.set(0,q[0],q[1]);h.go.scale.setScalar(q[2]);g.add(h.go);
  g.position.set(...h.base);g.visible=false;mundo.add(g);return h;
}
const cabezaDe=k=>CABEZAS[k]||(CABEZAS[k]=hazCabeza(k));
/* Posición y ancho de los dientes en unidades del juego. Las usa la física */
const dentEl=()=>{const e=(CARAS[casa().tipo]||{}).e||1,c=casa().tipo==='calavera';return{x:(c?SX:DX).map(v=>v*(c?1:e)/XK),w:(c?SW:DW).map(v=>v*(c?1:e)/XK)}},DENT=MUNDOS.map((w,i)=>{const a=lugar;lugar=i;const d=dentEl();lugar=a;return d}),DENTYO={x:YX.map(v=>v/XK),w:YW.map(v=>v/XK)};
let cab=null,cabV='';
const tapon=malla(new T3.Group(),'disco',M.goma);           // el disco que se queda encajado al ganar, como en el logo
const manos=[-1,1].map(s=>{const m=malla(mesa3,'mano',M.esm);m.scale.x=s;return m});
/* Deja listo al rival que toca: cabeza, piel, gorro y dientes */
function vistePersonaje(){
  const w=casa(),r=riv(),id=w.tipo+ronda+fecha_();if(id===cabV)return;cabV=id;if(cab)cab.g.visible=false;cab=cabezaDe(w.tipo);logoV=null;cab.piel.color.set(w.p);if(cab.piel2)cab.piel2.color.set(w.p);manos.forEach(m=>{m.material=cab.piel});ponGorro(cab,lugar===0&&ronda===G.mundos[0]&&fecha_()||r.gorro,w);
}
const fecha_=()=>{const d=new Date(),m=d.getMonth(),n=d.getDate();return fase==='titulo'&&(m===11&&n>7||m===0&&n<7)?'navidad':''};   // en Navidad, la calavera de la portada lleva gorro
function encaja(si){                                        // el K.O.: el disco ocupa el hueco del centro y el rival se queda bizco
  const cal=cab.k==='calavera';if(tapon.parent)tapon.parent.remove(tapon);if(cal){cab.cara.geometry=ge(si?'craneo':'calavera');cab.placa.visible=!si}
  if(si){const b=cab.boca;tapon.position.set(b[0],b[1],b[2]);tapon.scale.set(b[3],b[3],b[3]*1.13);tapon.rotation.set(.09,0,.09);cab.g.add(tapon)}
}

/* ---------- palos, disco y mis dientes ---------- */
const paloYo=new T3.Group(),paloEl=new T3.Group(),disco3=new T3.Group();mesa3.add(paloYo,paloEl,disco3);
function hazPalo(id){
  const g=new T3.Group();if(id==='hueso'){malla(g,'hueso',M.esm);g.userData={an:.86,al:1.05};return g}
  if(PALOS_R[id]){PALOS_R[id](g);g.userData={an:2.3,al:1.2,plano:1};return g}
  const p=pieza('p_'+id);p.rotation.x=-PI/2;g.add(p);g.userData={an:id==='pan'?2.75:2.62,al:1.35,plano:1};return g;
}
function ponPalo(g,id,w){                                   // w: medio ancho en el juego
  if(g.userData.id!==id){g.userData.id=id;g.clear();g.add(hazPalo(id))}const h=g.children[0],u=h.userData,e=2*w*XK*1.28/u.an;h.scale.set(e,u.plano?e*1.15:.86,u.plano?e*u.al:.86*u.al);
}
const BOLA={ojo:1,uva:1,bomba:1,moneda:.7,dentadura:.7,fuego:.5};   // piezas con volumen: cuánto se levantan de la mesa
function hazDisco(id){
  const g=new T3.Group();if(id==='especial'){const e=hazEspecial();e.position.y=.75;e.scale.setScalar(.95);g.add(e);return g}if(id==='disco'){const d=malla(g,'disco',M.goma,0,0,0,1,1,.97);d.rotation.x=-PI/2;return g}
  const p=pieza('d_'+id);p.rotation.x=id==='ojo'?-.9:id==='uva'||id==='bomba'||id==='moneda'||id==='dentadura'?-.75:-PI/2;p.scale.setScalar(1/.74);if(!BOLA[id])p.scale.z=.95;g.add(p);return g;
}
const mios=YX.map((x,i)=>{const g=new T3.Group();g.position.set(x,.11,MEDL+.10+.32*x*x);g.rotation.y=Math.atan(.64*x);mesa3.add(g);g.userData={y:.11,a:0,v:0};return g});
let dentV='';
function vistemios(){                                       // la dentadura que llevas puesta
  const id=G.puesto.color;if(id===dentV)return;dentV=id;mios.forEach((g,i)=>{g.clear();const d=id==='cripta'?malla(g,'diente',M.esm,0,0,0,YW[i],.60,.25):g.add(pieza('t_'+id+'_'+i))&&g.children[0];if(id!=='cripta')d.scale.set(YW[i]/.50,.60,.62)});
}

/* ================= Lo que vuela ================= */
const _o=new T3.Object3D(),TIPOS={gota:[new T3.SphereGeometry(.5,8,6),130],diente:[null,46],aire:[new T3.BoxGeometry(1,.02,.02),26]},INST={};
{const d=ge('diente').clone();TIPOS.diente[0]=d;for(const t in TIPOS){const[g,n]=TIPOS[t],i=INST[t]=new T3.InstancedMesh(g,t==='diente'?M.esm:new T3.MeshBasicMaterial({color:t==='aire'?HUESO:0xffffff}),n);i.count=0;i.frustumCulled=false;i.castShadow=t==='diente';if(t==='gota')for(let k=0;k<n;k++)i.setColorAt(k,C3(HUESO));mesaG.add(i)}}
const lanza=(k,x,y,z,vx,vy,vz,s,d,o={})=>{if(cosas.length<200)cosas.push({k,x,y,z,vx,vy,vz,s,d,t:0,g:9,rx:R()*6,ry:R()*6,rz:R()*6,wx:(R()-.5)*14,wy:(R()-.5)*14,...o})};
/* un diente que sale volando: el de verdad, desde su sitio */
function salta(o,vx,vy,vz){
  const p=V3(0,0,0),q=new T3.Quaternion(),s=V3(0,0,0);o.updateWorldMatrix(true,true);const n=o.clone();o.matrixWorld.decompose(p,q,s);n.position.copy(p);n.quaternion.copy(q);n.scale.copy(s);n.visible=true;mundo.add(n);sueltos.push({o:n,vx,vy,vz,rx:R()*14-7,ry:R()*14-7,rz:R()*16-8,t:0});
}
let sueltos=[];
const fx={
  chispas(x,z,n,s=1,col=HUESO){for(let i=0;i<n;i++){const a=R()*TAU,v=.8+R()*2.2*s;lanza('gota',x,.1,zw(z),Math.cos(a)*v,.8+R()*2*s,Math.sin(a)*v,.03+R()*.03,.22+R()*.2,{col})}},
  polvo(x,z){for(let i=0;i<8;i++){const a=i/8*TAU;lanza('gota',x,.05,zw(z),Math.cos(a)*1.5,.3,Math.sin(a)*1.5,.06,.3,{g:0})}},
  mella(i,vx,ultimo){salta(cab.di[i],(R()-.5)*1.6+vx*.09,3.4+R(),3.6+R()*1.4);if(ultimo&&!calma.matches){const s=sueltos[sueltos.length-1];s.cristal={p:s.o.position.clone(),q:s.o.quaternion.clone(),k:0,y:0};s.o.castShadow=false}},          // cae uno suyo
  mellaYo(i){salta(mios[i],(R()-.5)*1.4,3.6+R(),1.4+R());mios.forEach((d,j)=>{if(dYo[j])d.userData.v=(R()-.5)*3})},
  confeti(){for(let i=0;i<34;i++)lanza('diente',(R()-.5)*2.4,3.4+R()*2.4,zw(R()*LEN),(R()-.5)*.8,-.6-R(),(R()-.5)*.6,.10+R()*.07,3.4,{g:2.2,bota:1})},
  aire(s){lanza('aire',-s*1.15,.08+R()*.25,zw(R()*LEN),s*(3.4+R()*2),0,0,.32,.75,{g:0,rx:0,ry:0,rz:0,wx:0,wy:0})},
  salpica(x,z,col,n){for(let i=0;i<n;i++){const a=R()*TAU,v=.4+R()*1.3;lanza('gota',x,.05,zw(z),Math.cos(a)*v,1.1+R()*1.7,Math.sin(a)*v,.04+R()*.05,.5+R()*.3,{col})}},
  notas(x){for(let i=0;i<8;i++){const a=i/8*TAU;lanza('gota',x+Math.cos(a)*.6,2.1+R()*.2,zw(LEN)-.2,Math.cos(a)*.5,.5,.3,.10,.8,{g:0,col:i%2?HUESO:TINTA})}},
  viruta(x,z){for(let i=0;i<22;i++)lanza('gota',x+(R()-.5)*.2,.1+R()*.2,zw(z),(R()-.5)*3,1+R()*2.4,-1-R()*3,.03+R()*.04,.5,{col:HUESO})},
  chicle(x,z){for(let i=0;i<18;i++){const a=R()*TAU,v=.6+R()*1.6;lanza('gota',x,.2,zw(z),Math.cos(a)*v,1+R()*2,Math.sin(a)*v,.10+R()*.10,.6,{col:0xF77FA8})}},
  sacude(v){if(!calma.matches)temblor=Math.max(temblor,v)}
};
function limpiaCosas(){for(const s of sueltos)mundo.remove(s.o);sueltos=[];cosas=[]}

/* ================= Cámara ================= */
let AN=390,AL=720,calidad=Math.min(2.5,window.devicePixelRatio||1),abre=0;
const TALLA={marciano:.86,gallina:.90,pulpo:.96};              // en la portada, las cabezas altas se encogen un poco
const VM={p:[0,1.55,9.2],m:[0,.62,-3.6],t:.134},VJ={p:[0,8.09,12.655],m:[0,.80,-.905],t:.1019},VK={p:[-1.0,1.25,4.9],m:[.04,.16,-3.7]},VR={p:[.5,3.0,12],m:[0,-.15,-3.7]},VT={p:[0,1.0,9.2],m:[0,-1.12,-3.6],t:.158},_p=V3(0,0,0),_m=V3(0,0,0);
const ALTODUO=4.35;                                         // entre dos, medio alto de lo que se ve desde arriba
function medir(){
  const w=root.clientWidth,h=root.clientHeight;if(!w||!h)return;AN=w;AL=h;rdr.setPixelRatio(Math.min(window.devicePixelRatio||1,calidad));rdr.setSize(w,h,false);ojo.aspect=w/h;sucio=true;if(cab)pinta(0,1);   // al cambiar de tamaño el lienzo se borra: se repinta en el acto para que no parpadee
}
const apaisado=()=>AN>=700&&AL<=560;                        // el móvil tumbado: la tienda y la portada ocupan la mitad derecha
function encuadra(){
  const k=abre*abre*(3-2*abre),a=apaisado()&&abre<1?AN*.5/AL:AN/AL,t=fase==='tienda'?VT:VM;_p.set(...t.p).lerp(_v.set(...VJ.p),k);_m.set(...t.m);if(t===VM)_m.y-=clamp((a-.47)*3,0,.3);_m.lerp(_v.set(...VJ.m),k);
  if(KC.w){const w=KC.w,r=KC.r*KC.r*(3-2*KC.r),y=cab?cab.base[1]+cab.boca[1]-.225:0;_v.set(...VK.p).lerp(_v2.set(...VR.p),r);_v.y+=y;_p.lerp(_v,w);_v.set(...VK.m).lerp(_v2.set(...VR.m),r);_v.y+=y;_m.lerp(_v,w)}   // el K.O.
  const tj=Math.max(VJ.t/(AN/AL),.2205);if(DU.w){_p.lerp(_v.set(0,ALTODUO/tj,.02),DU.w);_m.lerp(_v.set(0,0,0),DU.w)}if(DU.w>.5)ojo.up.set(0,0,-1);else ojo.up.set(0,1,0);   // mirando a plomo, arriba es el fondo de la mesa: así la sacudida no la gira
  const s=calma.matches?0:temblor*.010;ojo.position.set(_p.x+(R()-.5)*s,_p.y+(R()-.5)*s,_p.z);ojo.lookAt(_m.x,_m.y,_m.z);
  const tv=lerp(Math.max(t.t/a,.282+clamp((a-.47)*.32,0,.046)),tj,k);ojo.fov=2*Math.atan(tv)*180/PI;ojo.aspect=AN/AL;
  if(apaisado()&&abre<1)ojo.setViewOffset(AN,AL,AN*.25*(1-k),0,AN,AL);else if(ojo.view&&ojo.view.enabled)ojo.clearViewOffset();ojo.updateProjectionMatrix();
}

/* ================= Fotograma ================= */
let pr={x:0,z:0,yx:0,yz:0,ex:0,ez:0},oscuro=0;
const MIEDO=[1,1,.62,.3,.1,0];                             // según los dientes que le quedan: pupilas pequeñas y temblor
const K={mi:0,rx:0,vx:0,rz:0,y:0,vy:0,x:0,bizco:0,gl:0};              // cómo está la cabeza: recula, bota, mira, se pone bizca y traga
const raton3={h:null};
function pinta(dt,al){
  const tie=fase==='tienda',ti=fase==='titulo'||fase==='niveles'||tie,t=tiempo;abre=clamp(abre+(ti?-1:1)*dt*(calma.matches?9:2.1),0,1);
  const dx=lerp(pr.x,disco.x,al),dz=lerp(pr.z,disco.z,al),yx=lerp(pr.yx,yo.x,al),yz=lerp(pr.yz,yo.z,al),ex=lerp(pr.ex,el.x,al),ez=lerp(pr.ez,el.z,al);   // interpolado entre dos pasos de física: sin tirones aunque cambie el ritmo de la pantalla
  const far=hay('farol')&&!ti?1:0;oscuro+=(far-oscuro)*Math.min(1,dt*3);pintaColor(dt,oscuro);pintaDeco(dt*lento);vistemios();
  ponMesa();mesa3.visible=abre>.02;mesa3.position.y=-2.6*(1-abre)**2;
  // la cabeza respira, sigue al disco, recula al perder un diente y se ríe al quitarte uno
  if(tie){if(!raton3.h){raton3.h=hazCabeza('raton');raton3.h.piel.color.set(0x98E2CC);raton3.h.piel2.color.set(0xC4F0E3)}}else vistePersonaje();
  if(raton3.h)raton3.h.g.visible=tie;if(cab)cab.g.visible=!tie&&!(modo==='duo'&&DU.w>.35);const h=tie?raton3.h:cab,b=h.base,z=lerp(TALLA[h.k]||1,1,abre),gl=Math.sin(K.gl*PI)*.10,rie=gesto==='risa'||gesto==='triunfo',ri=rie&&!calma.matches?Math.abs(Math.sin(t*19))*.075:habla>0&&habla<1e8&&!calma.matches&&(habla<1e6||t%5<1.4)?Math.abs(Math.sin(t*13))*.03:0,resp=calma.matches?0:Math.sin(t*1.9)*.012;
  suelo.position.y=lerp(b[1]+PIE[h.k]*z,lerp(-1.15,-.42,DU.w),Math.min(1,abre*2.5));
  h.g.position.set(K.x*.05*abre,b[1]+resp+K.y*.3+ri,b[2]+K.rx*.35);h.g.rotation.set(clamp(K.rx,-.5,.3)-(gesto==='furia'?-.08:0),K.x*(abre>.5?.12:.28),K.rz+(K.bizco>.5&&!calma.matches?Math.sin(t*2.2)*.05:0)+(gesto==='pena'?.05:0));h.g.scale.set((1+gl*.8)*z,(1-gl)*z,(1+gl*.8)*z);
  const my=!ti&&disco.hay?lerp(-.13,.03,clamp(dz/LEN,0,1)):-.05+mira.y*-.03,par=parpadeo<0;
  const mied=tie||ti||fase==='ventana'?0:MIEDO[dientes]||0;K.mi+=(mied-K.mi)*Math.min(1,dt*4);if(K.mi>.5&&!calma.matches&&!K.bizco)h.g.position.x+=Math.sin(t*46)*.011*(K.mi-.3);
  for(const p of h.pu){const bz=K.bizco;p.o.scale.setScalar(1-.42*K.mi*(1-bz));p.o.position.x=p.x+lerp(K.x*.10,-p.s*.078,bz);p.o.position.y=p.y+lerp(my,-.095,bz);p.o.visible=!par||bz>0}
  if(!tie){
    const lo=ti&&fase==='titulo'&&cab.k==='calavera'&&modo!=='reto';h.di.forEach((d,i)=>{const cr=brota[i];d.visible=ti?!(lo&&i===2):!!dEl[i];d.position.x=d.userData.p.x+(lo||K.bizco>.5&&cab.k==='calavera'?[-.074,-.097,0,.097,.074][i]:0);d.position.y=d.userData.p.y+(cr>0?cr*.35:0)});if(lo!==logoV||K.bizco!==bizcoV){logoV=lo;bizcoV=K.bizco;encaja(lo||K.bizco>.5)}
    if(h.go.userData.pez){const q=t*.9;h.go.userData.pez.position.set(Math.sin(q)*.95,.72+Math.sin(q*2.3)*.18,.55*Math.cos(q)+.35);h.go.userData.pez.rotation.y=Math.cos(q)>0?0:PI}
  }
  // lo de la mesa
  if(mesa3.visible){
    const du=modo==='duo',id=du?G.puesto.palo:riv().palo||PALO_R[casa().tipo]||'hueso';ponPalo(paloEl,id,el.w);paloEl.visible=el.hay&&!KC.on&&!(du&&abierta);paloEl.position.set(lx(ex),.105,lz(ez));paloEl.rotation.y=clamp(-el.vx*.05,-.3,.3)+(id==='hueso'&&!du?0:PI);manos.forEach((m,i)=>{m.visible=el.hay&&!KC.on&&!du;m.position.set(lx(ex)+(i?1:-1)*el.w*XK*.70,.20,lz(ez)-.05)});
    const hun=KC.w*KC.w*1.6;ponPalo(paloYo,G.puesto.palo,yo.w);paloYo.visible=KC.w<.7&&!(du&&abierta);paloYo.position.set(lx(yx),.105-hun,lz(yz));   // en el K.O. lo tuyo se hunde en la mesa: ahí van el logo y los botones
    paloYo.rotation.y=clamp(-yo.vx*.03,-.35,.35);
    disco3.visible=disco.hay;if(disco.hay){
      const q=hay('cabezon')?'especial':discoDe(),v=q+(q==='especial'?casa().tipo:'')+(tapId==='lava'&&q==='disco'?'r':'');if(disco3.userData.id!==v){disco3.userData.id=v;disco3.clear();disco3.add(hazDisco(q));if(v==='discor')disco3.children[0].children[0].material=ROJO}
      const r=disco.r*XK,b=BOLA[q]||0,y=disco.alto*.012*XK;disco3.scale.setScalar(r);if(!b)disco3.scale.y=r;disco3.position.set(lx(dx),(b?r*b:.052)+y,lz(dz));disco3.rotation.y=q==='ojo'||q==='dentadura'?clamp(disco.vx*.08,-.6,.6)+(disco.vz>0&&q==='ojo'?0:0):-disco.rot*1.4;
      if(disco.buzo){const h=clamp(Math.min(4.6-dz,dz-2.0)*4,0,1),hun=h>.5;disco3.position.y-=h*.34;if(hun!==buzoV){buzoV=hun;fx.salpica(dx,dz,HUESO,14);sfx.plof()}if(hun&&R()<.4)lanza('gota',dx+(R()-.5)*.12,.02,zw(dz),0,.35,0,.04+R()*.04,.35,{g:0})}else buzoV=false;
      if(q==='fuego'&&fase==='juego'&&!pausa&&R()<.5)lanza('gota',dx+(R()-.5)*.1,.1,zw(dz),(R()-.5)*.5,.4+R()*.8,(R()-.5)*.5,.05,.3,{col:R()<.5?CERA:0xFFC21A});
      farolL.position.set(lx(dx),.7+y,lz(dz));
    }
    mios.forEach((d,i)=>{const u=d.userData;d.visible=!!dYo[i]&&KC.w<.7&&!(du&&DU.w>.35);d.position.y=u.y-hun;if(!calma.matches){u.v+=(-u.a*160-u.v*8)*Math.min(dt,.03);u.a+=u.v*Math.min(dt,.03)}d.rotation.z=u.a*.35});
    pintaDuo();if(!ti)pintaTrucos(dt,dx,dz);
  }
  // partículas
  const cu={};for(const t in INST)cu[t]=0;
  for(const c of cosas){if(c.t<0)continue;const m=INST[c.k],n=cu[c.k];if(n>=TIPOS[c.k][1])continue;const v=1-c.t/c.d;_o.position.set(c.x,c.y,c.z);_o.rotation.set(c.rx,c.ry,c.rz);let s=c.s*Math.min(1,v*(c.k==='diente'?5:2.4));_o.scale.setScalar(s);if(c.k==='diente')_o.scale.set(s,s*1.45,s*.8);if(c.k==='gota'){m.setColorAt(n,_k.set(c.col===undefined?HUESO:c.col));m.instanceColor.needsUpdate=true}_o.updateMatrix();m.setMatrixAt(n,_o.matrix);cu[c.k]=n+1}
  for(const t in INST){const m=INST[t];m.count=cu[t];m.visible=cu[t]>0;if(cu[t])m.instanceMatrix.needsUpdate=true}
  encuadra();alCristal();if(!NOPINTA)rdr.render(mundo,ojo);
}
/* ¿Está la mesa en la pantalla? Lee un punto de cada banda y, si no salen, los dientes de abajo. Si todos son del color del fondo, no se está dibujando */
function seVe(){
  const g=rdr.getContext(),p=new Uint8Array(4),f=M.fondo.color.getHex(),q=[f>>16,f>>8&255,f&255],a=mesaV.X+.075;
  return[[-a,0],[a,0],...YX.filter((_,i)=>dYo[i]).map(x=>[x,MEDL+.1+.32*x*x])].some(([x,z])=>{
    _v.set(x,.1,z).project(ojo);if(Math.abs(_v.x)>=1||Math.abs(_v.y)>=1)return false;
    g.readPixels((_v.x+1)/2*view.width|0,(_v.y+1)/2*view.height|0,1,1,g.RGBA,g.UNSIGNED_BYTE,p);return p[0]+p[1]+p[2]>0&&q.some((c,i)=>Math.abs(c-p[i])>24)});
}
let logoV=null,bizcoV=0,buzoV=false,NOPINTA=false;const brota=[0,0,0,0,0],ROJO=mate(CERA,.38,.42);
/* El último diente vuela hasta la pantalla, se estampa y resbala. Va pegado a la cámara, así que se coloca después de encuadrar */
function alCristal(){
  for(const s of sueltos){const c=s.cristal;if(!c)continue;const u=Math.min(1,s.t/.17),e=u*u*(1.6*u-.6*u*u*u),d=Math.max(0,s.t-.27);
    ojo.updateMatrixWorld();_v.set(-.09,-.20-d*d*3.2,-3.0).applyMatrix4(ojo.matrixWorld);s.o.position.copy(c.p).lerp(_v,e);s.o.position.y+=Math.sin(u*PI)*.35;
    _o.rotation.set(.12,.35,.30+d*.6);_o.quaternion.premultiply(ojo.quaternion);s.o.quaternion.copy(c.q).slerp(_o.quaternion,e);s.o.rotateX((1-e)*7);
    if(u===1&&!c.k){c.k=1;sfx.tac();sfx.losa();vibra('cristal');fx.sacude(7)}
    if(d>.75){mundo.remove(s.o);s.fin=true}}
  sueltos=sueltos.filter(s=>!s.fin);
}
function animaCosas(dt){
  for(const c of cosas){c.t+=dt;if(c.t<0)continue;c.vy-=c.g*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt;c.rx+=c.wx*dt;c.ry+=c.wy*dt;if(c.bota&&c.y<.1&&c.vy<0&&Math.abs(c.x)*XK<mesaV.X+.05&&c.z<.1&&c.z>-LEN*ZK){c.y=.1;c.vy*=-.42;c.vx*=.7;c.vz*=.7;c.wx*=.6;c.wy*=.6}}
  cosas=cosas.filter(c=>c.t<c.d&&c.y>-4);
  sueltos=sueltos.filter(s=>{s.t+=dt;if(s.cristal)return true;s.vy-=9.5*dt;const o=s.o;o.position.x+=s.vx*dt;o.position.y+=s.vy*dt;o.position.z+=s.vz*dt;o.rotation.x+=s.rx*dt;o.rotation.y+=s.ry*dt;o.rotation.z+=s.rz*dt;
    if(o.position.y<.12&&Math.abs(o.position.x)<mesaV.X+.1&&Math.abs(o.position.z)<MEDL&&s.vy<0){o.position.y=.12;s.vy*=-.45;s.vx*=.7;s.vz*=.6;s.rx*=.5;s.rz*=.5;if(Math.abs(s.vy)>.7)sfx.tac()}
    if(s.t>1.9)o.scale.multiplyScalar(Math.exp(-dt*9));if(s.t>2.5||o.position.y<-3){mundo.remove(o);return false}return true});
}
/* La cabeza, con sus muelles */
function animaCabeza(dt){
  for(let n=Math.ceil(dt/.012),h=dt/n;n--;){K.vx+=(-K.rx*95-K.vx*9)*h;K.rx+=K.vx*h;K.vy+=(-K.y*120-K.vy*10)*h;K.y+=K.vy*h}K.rz*=Math.exp(-dt*5);K.gl=Math.max(0,K.gl-dt*2.4);
  K.x+=((jugando()&&disco.hay?clamp(disco.x,-1,1):calma.matches?0:mira.x*.7+Math.sin(tiempo*.7)*.2)-K.x)*(1-Math.exp(-dt*5));for(let i=0;i<5;i++)brota[i]=Math.max(0,brota[i]-dt*3);
}

/* ================= Miniaturas y retratos, con el mismo motor ================= */
const miniC=new T3.PerspectiveCamera(20,1.2,1,40),miniH={};
{const a=new T3.DirectionalLight(0xfff3e4,3.0),p=new T3.Mesh(new T3.PlaneGeometry(30,30),new T3.ShadowMaterial({opacity:.20}));a.position.set(-3.2,5,5.4);a.castShadow=true;a.shadow.mapSize.set(1024,1024);a.shadow.radius=4;a.shadow.normalBias=.02;a.shadow.bias=-.0006;Object.assign(a.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:.5,far:20});p.position.z=-.55;p.receiveShadow=true;mini3.add(a,p,new T3.HemisphereLight(0xffffff,TIENDA_C,1.7))}
/* f recibe foto(), que dibuja y devuelve una copia: así un solo cambio de tamaño vale para toda la tanda */
function retrata(w,h,f){const p=rdr.getPixelRatio(),cc=new T3.Color(),ca=rdr.getClearAlpha();rdr.getClearColor(cc);rdr.setPixelRatio(1);rdr.setSize(w,h,false);const c=f((e,o)=>lienzo(w,h,x=>{rdr.render(e,o);x.drawImage(rdr.domElement,0,0)}));rdr.setPixelRatio(p);rdr.setSize(AN,AL,false);rdr.setClearColor(cc,ca);sucio=true;return c}
const MW=264,MH=220;
function miniatura(cat,id,foto){
  const k=cat+id;if(miniH[k])return miniH[k];const g=new T3.Group();
  if(cat==='palo'){if(id==='hueso'){const p=malla(g,'hueso',M.esm,0,0,0,2.75,2.75,2.75);p.rotation.x=PI/2}else g.add(pieza('p_'+id));g.rotation.set(-.10,.15,.42);g.scale.setScalar(.80)}
  else if(cat==='disco'){if(id==='disco')malla(g,'disco',M.goma,0,0,0,.74,.74,.70);else g.add(pieza('d_'+id));g.rotation.set(-.10,.08,.07);g.scale.setScalar(1.2)}
  else if(cat==='mesa'){g.add(pieza('m_'+id));g.rotation.set(-.10,0,.17);g.scale.setScalar(.78)}
  else if(cat==='color'){for(let i=0;i<5;i++){const d=pieza('t_'+id+'_'+i);d.position.x=[-1.04,-.52,0,.52,1.04][i];g.add(d)}g.rotation.set(-.10,0,.07);g.scale.setScalar(.80)}
  else{const n={bolsa1:4,bolsa2:9,bolsa3:19}[id],r=semilla(id.charCodeAt(5)*77),c=Math.sqrt(n)*.23;for(let i=0;i<n;i++){const t=i/n,ra=c*(1-t*.6)*Math.sqrt(r()),a=r()*TAU,s=.38,m=malla(g,'diente',M.esm,Math.cos(a)*ra*1.25,-.75+t*c*1.7+r()*.1,Math.sin(a)*ra*.7+.1,s*.9,s*1.25,s*.9);m.rotation.set(r()*.8,r()*3,r()*3)}}
  mini3.add(g);miniC.position.set(0,0,8.6);miniC.aspect=MW/MH;miniC.updateProjectionMatrix();
  const una=q=>{rdr.setClearColor(TIENDA_C,1);return q(mini3,miniC)};miniH[k]=foto?una(foto):retrata(MW,MH,una);mini3.remove(g);return miniH[k];
}
/* Antes de empezar se dibuja todo una vez en pequeño: los materiales quedan listos y nada da un tirón la primera vez que sale */
function calienta(){
  const v=[mesa3,paloYo,paloEl,disco3,...Object.values(INST)].map(o=>[o,o.visible,o.count]);vistePersonaje();abre=1;for(const[o]of v){o.visible=true;if(o.isInstancedMesh){o.count=1;_o.position.set(0,-9,0);_o.updateMatrix();o.setMatrixAt(0,_o.matrix)}}vistemios();retrata(64,64,q=>q(mundo,ojo));abre=0;for(const[o,a,c]of v){o.visible=a;if(o.isInstancedMesh)o.count=c}
}
function viste(){vestirMundo();vestirMesa();sucio=true}
/* ================= Gorros =================
   Los cincuenta sombreros de los rivales. El gorro es el chiste, así que va de su color de verdad, llevado al más parecido de la marca (GAMA). Si es el del mundo, se aclara o se oscurece para que no se pierda.
   Las piezas especiales y los palos de los rivales sí van teñidos del color del mundo.
   Coordenadas de la cabeza: la coronilla queda en y=1.15 y mide unos .6 de radio a esa altura. Cada cabeza los coloca con GO, en e_escena.js */
const ESF=new T3.SphereGeometry(1,22,16),CIL=new T3.CylinderGeometry(1,1,1,24),CON=new T3.ConeGeometry(1,1,20),CAJ=new T3.BoxGeometry(1,1,1),TORS={},tor3=r=>TORS[r]||(TORS[r]=new T3.TorusGeometry(1,r,12,36)),MC={};
const GAMA=[...MUNDOS.map(w=>w.c),0x7E9A2B,0xC98A3C,0x5B2F1E,0x8C8478].map(C3);   // los diez mundos, oliva, pan, madera y gris
let deVerdad=false;                                         // si lo que se hace es un gorro
let tinteW=null;                                            // mundo que está tiñendo; null, la tienda
function mc(k,ro=.5,me=0,em=0){                             // material de una pieza, según lo claro que fuera su color
  const w=tinteW,i=[k,ro,w?w.tipo:'',deVerdad].join();if(MC[i])return MC[i];const q=C3(k),l=.30*q.r+.59*q.g+.11*q.b,s={};q.getHSL(s);let c;
  if(l<.045)c=C3(TINTA);else if(l>.80||l>.55&&s.s<.35)c=C3(HUESO);else{
    c=C3(w?w.c:CERA);if(deVerdad){const d=g=>(g.r-q.r)**2*.9+(g.g-q.g)**2*1.4+(g.b-q.b)**2*.7,g=GAMA.reduce((a,b)=>d(b)<d(a)?b:a);if(g.getHex()!==w.c){const m=mate(0xffffff,Math.max(.3,ro),.45,false);m.color.copy(g);return MC[i]=m}}
    const t=clamp(l*2.2,.35,1.35);if(t<1)c.multiplyScalar(t);else c.lerp(C3(0xffffff),(t-1)*.7)}
  const m=mate(0xffffff,Math.max(.3,ro),.45,false);m.color.copy(c);return MC[i]=m;
}
function pon(g,geo,k,x,y,z,sx,sy=sx,sz=sx,rx=0,ry=0,rz=0){const m=new T3.Mesh(geo,typeof k==='number'?mc(k):k);m.castShadow=m.receiveShadow=true;m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.set(rx,ry,rz);g.add(m);return m}
const llamita=(g,x,y,z,s)=>{const m=pon(g,CON,0xffb040,x,y+s*.22,z,s*.13,s*.46,s*.13);pon(g,CON,BLA,x,y+s*.13,z+s*.10,s*.06,s*.22,s*.05);return m};
const BLA=0xffffff,NEG=0x17141f,ROJ=0xe2352f,AMA=0xffc531,DOR=()=>mc(AMA,.3),PDG=0x4a4453,TRAPO=0xe06a50,CRI=new T3.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.16,depthWrite:false});
const GORROS={
  navidad(g){pon(g,tor3(.17),BLA,0,.98,-.04,.72,.70,.9,PI/2);pon(g,CON,ROJ,.04,1.30,-.06,.70,.66,.68,-.10,0,-.20);pon(g,CON,ROJ,.46,1.42,-.06,.26,.62,.26,0,0,-1.75);pon(g,ESF,BLA,.80,1.24,-.04,.17)},
  aceituna(g){pon(g,ESF,0x7e9a2b,0,1.40,-.02,.44,.40,.42);pon(g,CIL,0xf5431d,0,1.78,-.02,.13,.06,.13);pon(g,CIL,BLA,.0,1.62,0,.022,1.5,.022,0,0,-.7);pon(g,ESF,BLA,.50,2.20,0,.06)},
  jamon(g){pon(g,ESF,ROJ,-.10,1.36,0,.62,.34,.42,0,0,.14);pon(g,ESF,0xd8a088,-.44,1.32,.10,.30,.26,.34,0,0,.14);pon(g,CIL,BLA,.62,1.48,0,.07,.46,.07,0,0,PI/2+.14);for(const s of[-1,1])pon(g,ESF,BLA,.86,1.52+s*.07,0,.10)},
  halo(g){pon(g,tor3(.13),BLA,0,1.62,-.04,.52,.50,.8,PI/2-.22)},
  gafas(g){const[x,y,z]=g.userData.ojo;for(const s of[-1,1]){pon(g,CAJ,NEG,s*x,y,z+.20,.58,.40,.10,-.04,s*.16,0);pon(g,CAJ,BLA,s*x-.12,y+.06,z+.262,.07,.18,.02,-.04,s*.16,-.5);pon(g,CAJ,NEG,s*(x+.32),y+.08,z-.25,.06,.09,.95,0,s*.14,0)}pon(g,CAJ,NEG,0,y+.08,z+.22,x,.09,.08)},
  corona(g){pon(g,CIL,AMA,0,1.10,-.04,.60,.28,.60);for(let i=0;i<7;i++){const a=i/7*PI*2;pon(g,CON,AMA,Math.sin(a)*.52,1.40,Math.cos(a)*.52-.04,.15,.42,.15);pon(g,ESF,BLA,Math.sin(a)*.52,1.63,Math.cos(a)*.52-.04,.075)}},
  gorrito(g){pon(g,new T3.SphereGeometry(1,26,18,0,PI*2,0,PI*.52),0xffffff,0,.42,-.16,1.02,.86,.98,-.42);for(let i=0;i<15;i++){const a=-1.9+i*.271;pon(g,ESF,0xffc4dd,Math.sin(a)*1.0,.42+Math.cos(a)*.84,.16,.13)}pon(g,ESF,0x8fd3ff,.12,-.98,.80,.11);pon(g,CON,0x8fd3ff,.30,-1.0,.78,.15,.28,.08,0,0,PI/2);pon(g,CON,0x8fd3ff,-.06,-1.0,.78,.15,.28,.08,0,0,-PI/2)},
  ajo(g){const q=mc(0xfdf6ea,.45);for(let i=0;i<7;i++){const a=i/7*PI*2;pon(g,ESF,q,Math.sin(a)*.17,1.38,Math.cos(a)*.17,.20,.30,.20,Math.cos(a)*.25,0,-Math.sin(a)*.25)}pon(g,CON,q,0,1.80,0,.13,.46,.13);pon(g,CIL,0x9a7a4a,0,2.02,0,.035,.18,.035);for(const s of[-1,1])pon(g,ESF,0xe3cfe6,s*.05,1.10,.16,.16,.08,.16)},
  melena(g){const k=[0xb8551d,0xd2702a,0x9a4215];for(let c=0;c<2;c++)for(let i=0;i<18;i++){const a=i/18*PI*2+c*.17,r=1.02+c*.20;pon(g,ESF,k[(i+c)%3],Math.sin(a)*r,.22+Math.cos(a)*r*.95,-.12-c*.22,.30,.20,.30,0,0,-a)}for(const x of[-.16,0,.16])pon(g,CON,0xd2702a,x,1.26,.30,.14,.40,.14,.5,0,-x*2)},
  casco(g){pon(g,new T3.SphereGeometry(1,28,16,0,PI*2,0,PI*.5),0xffc02e,0,.82,-.06,.80,.62,.86);pon(g,CIL,0xffc02e,0,.84,.10,.92,.05,1.0);pon(g,CAJ,0xffd75a,0,1.36,-.06,.16,.14,1.1);pon(g,CIL,0x2c2c34,0,1.05,.76,.17,.06,.17,PI/2-.3);pon(g,CIL,mc(0xfff6c0,.2,0,1.2),0,1.06,.80,.12,.05,.12,PI/2-.3)},
  sable(g){for(const[x,z,r]of[[0,.30,.24],[-.20,.16,.22],[.20,.16,.22],[0,.02,.26],[-.10,-.16,.24],[.12,-.18,.24]])pon(g,CON,0x6b4426,x,1.26,z,r,.62,r,.35,0,-x*1.6);const h=malla(g,'hueso',M.esm,0,1.34,.48,1.0);h.rotation.set(PI/2+.2,.12,.12)},
  venda(g){pon(g,tor3(.12),0xfff6e6,0,.90,-.02,.86,.90,.9,PI/2-.10,0,.14);pon(g,tor3(.10),0xf3e6cf,0,1.02,-.02,.78,.80,.8,PI/2-.24,0,-.18);pon(g,CAJ,0xf6c9a0,.34,.98,.66,.36,.13,.05,-.5,.42,.6);pon(g,CAJ,0xf6c9a0,.34,.98,.66,.36,.13,.05,-.5,.42,-.8);pon(g,CON,0xfff6e6,-.62,1.22,-.20,.12,.42,.07,0,0,.8)},
  pirata(g){pon(g,ESF,NEG,0,1.06,-.06,.66,.46,.60);for(const[a,s]of[[0,1],[2.2,.92],[-2.2,.92]])pon(g,ESF,0x221c30,Math.sin(a)*.42,1.06,Math.cos(a)*.42-.06,.74*s,.30,.20,-.35,a,0);const c=malla(g,'calavera',M.esm,0,1.22,.60,.17);c.rotation.x=-.3;for(const s of[-1,1])pon(g,ESF,DOR(),s*.72,1.10,.18,.07);pon(g,ESF,NEG,.40,.52,.86,.30,.28,.10,0,.35,0);pon(g,tor3(.05),NEG,0,.66,-.02,.98,.90,.95,PI/2-.5,0,.42)},
  boina(g){pon(g,ESF,PDG,-.10,1.12,-.04,.84,.26,.80,0,0,.16);pon(g,tor3(.10),NEG,0,.98,-.02,.60,.60,.5,PI/2,0,0);pon(g,CIL,NEG,-.12,1.42,-.04,.04,.16,.04)},
  negra(g){GORROS.gafas(g);pon(g,tor3(.07),DOR(),0,-.98,.28,.62,.62,.7,PI/2+.5);pon(g,ESF,DOR(),0,-1.28,.66,.17,.17,.07)},
  brava(g){const k=mc(ROJ,.2);pon(g,CON,k,.34,1.36,.42,.21,1.05,.21,.1,0,-1.0);pon(g,ESF,k,-.12,1.10,.42,.22);pon(g,CIL,0x3f9a3a,-.32,1.02,.42,.05,.30,.05,0,0,1.0);pon(g,ESF,0x3f9a3a,-.22,1.06,.42,.17,.14,.17);[[-.62,.86,-.1,1.0],[-.30,1.04,-.30,1.4],[.10,1.10,-.34,1.6],[.48,1.0,-.28,1.35],[.72,.80,-.1,.95]].forEach(a=>llamita(g,...a))},
  merengue(g){const q=mc(0xfffdf6,.35);for(let i=0;i<5;i++)pon(g,tor3(.42),q,Math.sin(i*2)*.03,1.10+i*.20,Math.cos(i*2)*.03,.52-i*.10,.52-i*.10,.36-i*.03,PI/2,0,0);pon(g,CON,q,.02,2.06,0,.12,.30,.12);for(let i=0;i<12;i++){const a=i*2.4;pon(g,ESF,0xb5652a,Math.sin(a)*(.62-i*.035),1.12+i*.07,Math.cos(a)*(.62-i*.035),.035)}pon(g,CIL,0xa85a2a,.34,1.78,.1,.055,.72,.055,.1,0,-.55)},
  lata(g){pon(g,CIL,mc(0xdfe6f2,.25,.6),0,1.46,-.04,.46,.62,.46);pon(g,CIL,0x2a7bd0,0,1.46,-.04,.468,.44,.468);pon(g,CIL,BLA,0,1.46,-.04,.474,.16,.474);pon(g,ESF,0xfff3d0,.16,1.78,.12,.24,.07,.2);pon(g,CIL,0xfff3d0,.42,1.60,.20,.055,.40,.055);pon(g,ESF,0xfff3d0,.42,1.40,.20,.075)},
  sarten(g){pon(g,CIL,mc(0x24222e,.4,.4),0,1.22,-.04,.72,.10,.72,-.10);pon(g,tor3(.07),mc(0x24222e,.4,.4),0,1.30,-.05,.72,.72,.9,PI/2-.10);pon(g,CIL,0x7a4a2a,.98,1.24,-.06,.065,.66,.065,0,0,PI/2-.12);for(const[x,z,r]of[[-.25,.10,.3],[.20,.22,-.5],[.06,-.28,.9]])pon(g,CAJ,0xf0b04a,x,1.36,z,.34,.12,.26,-.1,r,0)},
  carreras(g){const s=new T3.SphereGeometry(1,28,16,0,PI*2,0,PI*.56);pon(g,s,mc(ROJ,.2),0,.56,-.10,.90,.84,.90);for(const x of[-.12,.12])pon(g,tor3(.05),BLA,x,.60,-.10,.86,.82,1,0,PI/2,0);pon(g,tor3(.10),NEG,0,.66,-.05,.86,.80,.8,PI/2-.10);for(const x of[-1,1]){pon(g,CIL,mc(0x2c2c34,.3,.5),x*.33,1.02,.62,.26,.12,.26,PI/2-.55,0,0);pon(g,CIL,mc(0x7fe0ff,.05,.2),x*.33,1.045,.655,.20,.11,.20,PI/2-.55,0,0)}},
  cuernos(g){for(const s of[-1,1]){pon(g,CON,mc(0xff2a1a,.25,0,.35),s*.22,1.24,.42,.11,.46,.11,.15,0,-s*.28);llamita(g,s*.64,1.50,-.02,.95);llamita(g,s*.26,.98,-.30,1.1)}},
  panuelo(g){pon(g,new T3.SphereGeometry(1,26,14,0,PI*2,0,PI*.5),TRAPO,0,.94,-.08,.92,.56,.82);pon(g,tor3(.09),0xffb347,0,.95,-.08,.90,.80,.9,PI/2);for(const[x,z]of[[-.45,.50],[.05,.68],[.50,.42],[-.15,.22],[.28,.10]])pon(g,ESF,BLA,x,1.0+(.75-Math.hypot(x,z))*.62,z,.09,.06,.09);for(const s of[-1,1])pon(g,CON,0xffb347,.92+s*.0,.95+s*.12,-.30,.12,.40,.07,0,0,-PI/2+s*.5)},
  orejas(g){pon(g,tor3(.06),0x6b3a1c,0,.96,-.05,.86,.62,1,0);for(const s of[-1,1]){pon(g,CON,0x6b3a1c,s*.46,1.62,-.05,.26,.50,.12,0,0,-s*.25);pon(g,CON,0xffb3c8,s*.46,1.58,.02,.16,.34,.10,0,0,-s*.25)}},
  rulos(g){const k=[0xff7ac0,0xffb0dd,0xb066d6];let n=0;for(const[y,z]of[[1.34,.34],[1.46,.0],[1.32,-.36]])for(const x of[-.44,0,.44]){pon(g,CIL,k[n%3],x,y-Math.abs(x)*.3,z,.17,.40,.17,0,0,PI/2);pon(g,CIL,0x6a3a86,x,y-Math.abs(x)*.3,z,.10,.42,.10,0,0,PI/2);n++}pon(g,ESF,0xe9c9a0,0,1.0,-.05,.80,.34,.70)},
  serpiente(g){const v=mc(0x3f9a3a,.35),a=mc(0xc9e265,.35);for(let i=0;i<4;i++)pon(g,tor3(.26),i%2?a:v,0,1.06+i*.19,-.04,.62-i*.12,.62-i*.12,.62,PI/2);pon(g,CIL,v,.02,1.92,.02,.10,.36,.10);pon(g,ESF,v,.02,2.14,.10,.17,.13,.24);for(const s of[-1,1])pon(g,ESF,0xffe22e,.02+s*.09,2.21,.22,.045);pon(g,CAJ,ROJ,.02,2.10,.40,.03,.015,.22)},
  peluquin(g){const k=mc(0xffd86a,.6);pon(g,ESF,k,-.06,1.14,-.10,.74,.24,.62);for(let i=0;i<9;i++)pon(g,ESF,k,-.52+i*.14,1.20+Math.sin(i*.5)*.09,.34+Math.sin(i)*.03,.15,.15,.26,.3,0,-.5);pon(g,ESF,k,.62,1.08,.22,.16,.22,.22,0,0,-.4)},
  pajarita(g){for(const s of[-1,1])pon(g,CON,ROJ,s*.24,-1.0,.72,.24,.40,.12,0,0,s*PI/2);pon(g,ESF,0xb01f1a,0,-1.0,.74,.12);pon(g,tor3(.08),DOR(),.40,.36,.80,.30,.30,.3,0,.3,0);pon(g,CIL,CRI,.40,.36,.80,.28,.02,.28,PI/2,0,-.3).castShadow=false;pon(g,CIL,NEG,0,1.18,-.06,.70,.05,.70);pon(g,CIL,NEG,0,1.50,-.06,.46,.62,.46);pon(g,CIL,ROJ,0,1.28,-.06,.468,.12,.468)},
  minero(g){GORROS.casco(g);pon(g,CIL,mc(0xffffff,.1,0,1.5),0,1.06,.84,.16,.05,.16,PI/2-.3)},
  tomate(g){const t=mc(0xe8301f,.28);for(let i=0;i<6;i++){const a=i/6*PI*2;pon(g,ESF,t,Math.sin(a)*.18,1.42,Math.cos(a)*.18,.38,.36,.38)}for(let i=0;i<5;i++){const a=i/5*PI*2;pon(g,CON,0x3f9a3a,Math.sin(a)*.16,1.80,Math.cos(a)*.16,.07,.30,.05,Math.cos(a)*1.2,0,-Math.sin(a)*1.2)}pon(g,CIL,0x3f9a3a,0,1.88,0,.04,.18,.04)},
  chistera(g){pon(g,CIL,NEG,0,1.12,-.06,.84,.06,.84);pon(g,CIL,NEG,0,1.52,-.06,.52,.78,.52);pon(g,CIL,DOR(),0,1.24,-.06,.53,.14,.53);pon(g,tor3(.09),DOR(),0,-.98,.24,.62,.62,.6,PI/2+.45);pon(g,CIL,BLA,0,-1.26,.66,.20,.05,.20,PI/2-.2)},
  candado(g){pon(g,CAJ,DOR(),0,-.56,1.24,.36,.30,.16);pon(g,tor3(.16),mc(0xc9ced8,.2,.9),0,-.36,1.24,.13,.17,.13);pon(g,CIL,NEG,0,-.54,1.33,.05,.03,.05,PI/2);pon(g,CAJ,NEG,0,-.61,1.33,.03,.09,.03);pon(g,ESF,NEG,0,1.06,-.08,.78,.30,.74);pon(g,tor3(.14),0x2c2c3a,0,.98,-.08,.76,.72,.8,PI/2)},
  pincel(g){pon(g,CIL,0xe9b05a,.10,1.70,0,.07,1.1,.07,0,0,-.5);pon(g,CIL,mc(0xc9ced8,.2,.9),-.20,1.16,0,.10,.18,.10,0,0,-.5);const k=[0xff4f7b,0x35e0ff,0xffd23f];k.forEach((c,i)=>{pon(g,ESF,mc(c,.15),-.45+i*.42,1.06-.10*Math.abs(i-1),.42,.26,.10,.22);pon(g,CIL,mc(c,.15),-.45+i*.42,.92-.1*i%2*.1,.64-.06*Math.abs(i-1),.06,.34,.06);pon(g,ESF,mc(c,.15),-.45+i*.42,.74,.66-.06*Math.abs(i-1),.075)})},
  detective(g){const k=0x6f7f92;pon(g,CIL,k,0,1.02,.0,.98,.05,.92,.06);pon(g,CIL,k,0,1.30,-.06,.60,.54,.60);pon(g,ESF,k,0,1.55,-.06,.60,.12,.60);pon(g,CIL,0x2c3442,0,1.12,-.05,.615,.16,.615);pon(g,CAJ,0x5a6a7e,0,1.62,-.06,.12,.12,.9)},
  marinero(g){pon(g,CIL,BLA,0,1.08,-.06,.62,.26,.62);pon(g,ESF,BLA,0,1.30,-.06,.80,.18,.80);pon(g,CIL,0x1d3a8a,0,1.04,-.06,.63,.10,.63);pon(g,ESF,ROJ,0,1.50,-.06,.11);for(const s of[-1,1])pon(g,CAJ,0x1d3a8a,s*.09,.86,-.64,.09,.42,.02,.2,0,s*.15)},
  cinta(g){pon(g,tor3(.13),ROJ,0,.80,-.02,.86,.86,1.1,PI/2-.10);pon(g,tor3(.05),BLA,0,.80,-.02,.99,.99,.8,PI/2-.10);for(const s of[-1,1])pon(g,CON,ROJ,.86,.76+s*.12,-.34,.09,.46,.05,.2,0,-PI/2+s*.55);for(const[x,y]of[[.62,.52],[-.70,.40],[-.52,1.14]])pon(g,ESF,mc(0x7fe0ff,.05),x,y,.62,.055,.08,.055)},
  frito(g){const q=new T3.Group();q.position.set(.40,1.12,.22);q.rotation.set(.42,0,-.42);g.add(q);const b=mc(0xffffff,.3),t=mc(0xd89a4a,.5);for(const[x,z,r]of[[0,0,.52],[.36,.20,.32],[-.36,.24,.34],[-.28,-.32,.32],[.32,-.28,.32],[.05,.46,.28]]){pon(q,ESF,t,x,-.03,z,r*1.08,.07,r*1.08);pon(q,ESF,b,x,.02,z,r,.09,r)}pon(q,ESF,mc(AMA,.12),.02,.09,.06,.27,.20,.27)},
  conejo(g){pon(g,tor3(.05),0xff8fc0,0,.88,-.05,.80,.52,1.2,0);for(const s of[-1,1]){pon(g,ESF,BLA,s*.30,1.80,-.05,.17,.58,.09,0,0,-s*.20);pon(g,ESF,0xff9fc8,s*.30,1.80,.02,.09,.42,.05,0,0,-s*.20)}},
  grenas(g){const k=[0xffd23f,0xffe58a,0xf5b52a];for(let i=0;i<26;i++){const a=i*2.4,r=Math.sqrt(i/26)*.66;pon(g,tor3(.34),k[i%3],Math.sin(a)*r,1.16+(1-r)*.34,Math.cos(a)*r-.04,.17,.17,.17,i*1.3,i*.7,i)}},
  cocinero(g){pon(g,CIL,BLA,0,1.16,-.06,.58,.42,.58);for(let i=0;i<7;i++){const a=i/7*PI*2;pon(g,ESF,BLA,Math.sin(a)*.38,1.56,Math.cos(a)*.38-.06,.34)}pon(g,ESF,BLA,0,1.70,-.06,.42)},
  lazo(g){for(const s of[-1,1])pon(g,CON,mc(0xff2f86,.35),s*.36,1.16,.18,.34,.62,.18,0,0,s*PI/2);pon(g,ESF,mc(0xd81a6a,.35),0,1.16,.20,.17);for(const s of[-1,1])pon(g,ESF,DOR(),s*.98,.10,.10,.09)},
  antifaz(g){for(const s of[-1,1])pon(g,CON,NEG,.92,.44+s*.13,-.42,.10,.52,.05,-.2,0,-PI/2+s*.5);pon(g,ESF,NEG,0,1.08,-.10,.74,.34,.70);pon(g,tor3(.12),0x2c2836,0,1.0,-.10,.72,.70,.9,PI/2)},
  pecera(g){pon(g,ESF,CRI,0,.36,-.02,1.30,1.28,1.26).castShadow=false;pon(g,tor3(.09),mc(0xdfe6f2,.25,.6),0,-.80,.0,.78,.78,1,PI/2);const p=new T3.Group();p.position.set(.86,.86,.42);p.scale.setScalar(.8);g.add(p);pon(p,ESF,0xff8a1f,0,0,0,.16,.11,.07);pon(p,CON,0xff8a1f,-.20,0,0,.10,.16,.03,0,0,-PI/2);pon(p,ESF,NEG,.09,.03,.05,.022);g.userData.pez=p},
  boxeo(g){const k=mc(ROJ,.3);pon(g,new T3.SphereGeometry(1,26,16,0,PI*2,0,PI*.42),k,0,.42,-.10,1.08,.98,1.0);for(const s of[-1,1]){pon(g,ESF,k,s*.92,.16,.16,.22,.44,.42);pon(g,CAJ,BLA,s*1.12,.18,.16,.03,.22,.30)}pon(g,CAJ,BLA,0,1.10,.66,.62,.14,.06,-.75)},
  doctor(g){pon(g,tor3(.10),0x2c3442,0,.88,-.04,.92,.90,.9,PI/2-.12);pon(g,CIL,mc(0xe9f4ff,.12,.25),0,1.14,.80,.32,.05,.32,PI/2-.55);pon(g,CIL,NEG,0,1.155,.825,.07,.06,.07,PI/2-.55);pon(g,tor3(.05),mc(0x2c3442,.3,.4),0,-.86,.20,.66,.66,1,PI/2+.4);pon(g,CIL,mc(0xc9ced8,.2,.9),.10,-1.18,.66,.13,.06,.13,PI/2)},
  nazar(g){pon(g,tor3(.10),DOR(),0,.92,-.04,.90,.88,.8,PI/2-.10);const q=new T3.Group();q.position.set(0,1.30,.62);q.rotation.x=-.25;g.add(q);[[0x2b45d4,.36,0],[0xffffff,.25,.04],[0x5fd0ff,.17,.07],[0x0a0a1a,.085,.10]].forEach(([k,r,z])=>pon(q,ESF,mc(k,.12),0,0,z,r,r,.09))}
};
const ALTO=3.12;                                          // hasta dónde puede llegar un gorro sin salirse por arriba
function ponGorro(h,id,w){
  if(h.gorro===id+w.tipo)return;h.gorro=id+w.tipo;{const q=GO[h.k]||[0,0,1];h.go.position.set(0,q[0],q[1]);h.go.scale.setScalar(q[2])}h.go.clear();h.go.userData={ojo:[0,1,2].map(i=>(h.ojo[i]-h.go.position.getComponent(i))/h.go.scale.x)};if(!id||!GORROS[id])return;tinteW=w;deVerdad=true;GORROS[id](h.go);tinteW=null;deVerdad=false;
  const b=new T3.Box3(),q=h.go.clone();q.position.set(0,0,0);q.scale.setScalar(1);b.setFromObject(q);const s=h.go.scale.x,k=clamp(((ALTO-h.base[1]-h.go.position.y)/s-1.1)/(b.max.y-1.1),.6,1);if(b.max.y>1.3&&k<1){h.go.position.y+=1.1*s*(1-k);h.go.scale.setScalar(s*k)}   // los muy altos se encogen desde la coronilla para que quepan en pantalla
}

/* ================= La pieza especial de cada animal: la que sacan el día del Disco gordo ================= */
const ESPECIAL={
  calavera(g){malla(g,'calavera',M.esm,0,-.1,0,.86)},
  gato(g){pon(g,ESF,0xff5fa8,0,0,0,.93);for(let i=0;i<9;i++)pon(g,tor3(.10),i%2?BLA:0xe0408c,0,0,0,.90,.90,.9,i*.9,i*1.7,i*.5)},
  pato(g){const a=mc(0xffd52e,.3);pon(g,ESF,a,0,-.18,-.05,.92,.66,1.0);pon(g,ESF,a,0,.62,.36,.52);pon(g,CON,a,0,.22,-1.0,.34,.6,.24,-2.2);pon(g,ESF,BLA,0,.52,.90,.26,.09,.24);for(const s of[-1,1]){pon(g,ESF,NEG,s*.24,.78,.74,.085);pon(g,ESF,a,s*.78,-.10,-.10,.24,.36,.56,0,0,-s*.2)}},
  vaca(g){pon(g,new T3.CylinderGeometry(.50,1,1.35,26,1),BLA,0,0,0,.92);pon(g,tor3(.12),NEG,0,-.60,0,.92,.92,1,PI/2);pon(g,ESF,BLA,0,.62,0,.46,.20,.46);pon(g,tor3(.18),NEG,0,.90,0,.24,.26,.4);pon(g,ESF,NEG,0,-.78,0,.20)},
  rana(g){pon(g,ESF,NEG,0,-.05,-.20,.74,.66,.86);pon(g,ESF,NEG,0,.10,.62,.48);for(const s of[-1,1]){pon(g,ESF,BLA,s*.28,.26,.82,.26);pon(g,ESF,BLA,s*.86,.46,-.30,.78,.05,.40,0,s*.35,s*.45)}},
  pinguino(g){pon(g,ESF,BLA,0,0,0,.95);for(let i=0;i<16;i++){const a=i*2.4,y=1-i/7.5,r=Math.sqrt(Math.max(0,1-y*y));pon(g,ESF,BLA,Math.sin(a)*r*.74,y*.74,Math.cos(a)*r*.74,.34)}},
  pulpo(g){const q=new T3.Group();q.rotation.z=PI/2;g.add(q);pon(q,tor3(.36),NEG,0,0,0,.74,.74,1.15,PI/2);pon(q,CIL,BLA,0,0,0,.50,.40,.50);pon(q,CIL,NEG,0,0,0,.18,.46,.18)},
  gallina(g){pon(g,ESF,BLA,0,0,0,.80,.80,1.02)},
  cerdo(g){const p=mc(0xff8fb0,.3);pon(g,ESF,p,0,0,-.05,.86,.78,.96);pon(g,CIL,p,0,-.02,.92,.28,.20,.28,PI/2);for(const s of[-1,1]){pon(g,ESF,NEG,s*.10,-.02,1.02,.055,.08,.03);pon(g,CON,p,s*.46,.72,.30,.20,.36,.10,.3,0,-s*.4);pon(g,ESF,NEG,s*.36,.24,.78,.075);for(const z of[-.45,.45])pon(g,CIL,p,s*.42,-.72,z,.16,.36,.16)}pon(g,CAJ,NEG,0,.76,-.10,.09,.08,.46)},
  marciano(g){pon(g,ESF,BLA,0,-.12,0,1.15,.26,1.15);pon(g,ESF,NEG,0,-.24,0,.72,.26,.72);pon(g,ESF,0x7bdd30,0,.06,0,.52,.50,.52);for(let i=0;i<8;i++){const a=i/8*PI*2;pon(g,ESF,NEG,Math.sin(a)*.98,-.10,Math.cos(a)*.98,.09)}}
};
function hazEspecial(){const g=new T3.Group();tinteW=casa();ESPECIAL[casa().tipo](g);tinteW=null;return g}
/* palos que solo llevan los rivales */
const PALOS_R={
  sierra(g){const h=mc(0xdfe6f2,.18,.9);pon(g,CAJ,h,.18,0,-.02,1.62,.05,.42);for(let i=0;i<16;i++)pon(g,CON,h,-.58+i*.10,0,.24,.055,.14,.03,PI/2,0,0);pon(g,CAJ,0x8a4a2a,-.80,0,0,.42,.16,.56);pon(g,CAJ,NEG,-.80,.02,0,.20,.17,.24)},
  pala(g){pon(g,CIL,0xb5793a,-.15,0,0,.07,1.5,.07,0,0,PI/2);pon(g,CAJ,mc(0xc9d2e0,.2,.85),.76,0,0,.52,.08,.52);pon(g,CON,mc(0xc9d2e0,.2,.85),1.06,0,0,.26,.24,.06,0,0,-PI/2);pon(g,CIL,0x8a4a2a,-.94,0,0,.07,.42,.07,PI/2,0,0)}
};

/* ================= Lo que cada mundo pone en la mesa =================
   Todo va en mesaG, que lleva las unidades del juego, y en el color del mundo, más oscuro o más claro */
const huevosM=[0,1,2].map(()=>{const g=new T3.Group();pon(g,ESF,M.esmL,0,.17,0,.15,.19,.15);g.visible=false;mesaG.add(g);return g});
const borron=r=>{const s=new T3.Shape(),n=60;for(let i=0;i<=n;i++){const t=i/n*TAU,q=.40+Math.sin(t*3+r)*.055+Math.sin(t*7+r*2)*.03;s[i?'lineTo':'moveTo'](Math.cos(t)*q,Math.sin(t)*q)}return new T3.ShapeGeometry(s,1)};
const barroMt=new T3.MeshBasicMaterial({color:0}),tintaMt=new T3.MeshBasicMaterial({color:TINTA,depthTest:false});
const charcosM=[0,1].map(i=>{const m=new T3.Mesh(borron(3+i*4),barroMt);m.rotation.x=-PI/2;m.visible=false;mesaG.add(m);return m});
const tintasM=[0,1,2,3,4,5].map(i=>{const m=new T3.Mesh(borron(5+i*3),tintaMt);m.rotation.x=-PI/2;m.renderOrder=8;m.visible=false;mesaG.add(m);return m});
const agujeroM=new T3.Group();{const n=new T3.MeshBasicMaterial({color:TINTA});for(let i=0;i<3;i++){const m=new T3.Mesh(i?new T3.RingGeometry(.40+i*.17,.44+i*.17,56,1,0,TAU*.8):new T3.CircleGeometry(.44,48),n);m.rotation.z=i*2;m.position.z=i*.001;agujeroM.add(m)}}agujeroM.rotation.x=-PI/2;agujeroM.visible=false;mesaG.add(agujeroM);
const guiaM=new T3.Mesh(new T3.RingGeometry(.12,.17,32),new T3.MeshBasicMaterial({color:HUESO,transparent:true,opacity:.7,depthWrite:false}));guiaM.rotation.x=-PI/2;guiaM.visible=false;mesaG.add(guiaM);
const NNI=46,nieveM=new T3.InstancedMesh(new T3.SphereGeometry(1,6,5),new T3.MeshBasicMaterial({color:HUESO}),NNI),nieveP=[...Array(NNI)].map(()=>[R()*4.4-2.2,R()*3.6,-R()*LEN*ZK-.2,.016+R()*.026,R()*9]);nieveM.visible=false;nieveM.frustumCulled=false;mesaG.add(nieveM);
function limpiaTrucos(){for(const m of[...huevosM,...charcosM,...tintasM,agujeroM,guiaM,nieveM])m.visible=false}
function pintaTrucos(dt){
  huevosM.forEach((g,i)=>{const h=huevos[i];g.visible=!!h;if(h){const t=Math.min(1,h.t/.35);g.position.set(h.x,(1-t)*.9,zw(h.z));g.rotation.set(0,i,t<1?.3:Math.sin(tiempo*2+i)*.06)}});
  charcosM.forEach((m,i)=>{const c=charcos[i];m.visible=!!c;if(c){m.position.set(c.x,.009,zw(c.z));m.scale.setScalar(c.r*2.4);m.rotation.z=c.g;barroMt.color.copy(color).multiplyScalar(.42)}});
  tintasM.forEach((m,i)=>{const c=tintas[i];m.visible=!!c;if(c){const a=Math.min(1,c.t*9)*clamp((c.d-c.t)*4,0,1);m.position.set(c.x,.30,zw(c.z));m.scale.setScalar(Math.max(.001,c.s*2.0*a*(1-KC.w)));m.rotation.z=c.g}});
  const ag=hayTruco('agujero');agujeroM.visible=ag&&KC.w<.95;if(ag){agujeroM.scale.setScalar(1-KC.w*.99);   // en el K.O. se cierra, que ahí va el logo
    agujeroM.position.set(0,.010,zw(LEN/2));agujeroM.rotation.z=calma.matches?0:-tiempo*1.4}
  const vi=hayTruco('ventisca');nieveM.visible=vi;if(vi){nieveP.forEach((p,i)=>{p[0]+=(viento*1.5+Math.sin(tiempo+p[4])*.25)*dt;p[1]-=(.5+p[3]*12)*dt;if(p[1]<0)p[1]=3.4;if(p[0]>2.3)p[0]=-2.3;if(p[0]<-2.3)p[0]=2.3;_o.position.set(p[0],p[1],p[2]);_o.rotation.set(0,0,0);_o.scale.setScalar(p[3]);_o.updateMatrix();nieveM.setMatrixAt(i,_o.matrix)});nieveM.instanceMatrix.needsUpdate=true}
  const gu=miDisco().guia&&fase==='juego'&&disco.vz<0;guiaM.visible=!!gu;if(gu){const t=Math.max(0,(disco.z-YZ-.12)/-disco.vz),x=doblar(disco.x+disco.vx*t+(disco.giro+viento)*t*t/2,1-disco.r);guiaM.position.set(x,.012,zw(YZ+.12));guiaM.material.opacity=.45+.5*clamp(1-t,0,1);guiaM.scale.setScalar(1+t*.7)}
}
const PALO_R={gato:'espina',pato:'pan',gallina:'cepillo',pulpo:'llave'};   // los que no juegan con un hueso

/* ================= Decorados =================
   Lo que hay detrás y a los lados de la mesa. Todo del color del mundo, más claro o más oscuro: nada de colores nuevos, para que manden los dientes y el disco.
   Cada decorado se une en una sola malla y se dibuja dos veces, la pieza y su sombra aplastada en el suelo, así que cuesta dos dibujos.
   Los objetos brotan al llegar al mundo y botan cuando cae un diente. Eso lo hace la tarjeta gráfica: ver PULSO.

   objeto(x,z) empieza uno nuevo, con su pie en ese punto. t(forma, tono, x,y,z, rx,ry,rz, escala) le añade una pieza.
   tono: menos de 0 oscurece y más de 0 aclara. La cabeza está en z=-3.8 y la mesa, de z=-3 a 3 y de x=-1.1 a 1.1 */
const OSC=-.11,MUY=-.23,CLA=.11;
const F3={cil:(a,b,h,n=28)=>new T3.CylinderGeometry(a,b,h,n),esf:(r,n=26)=>new T3.SphereGeometry(r,n,18),cap:(r,h)=>new T3.CapsuleGeometry(r,h,6,16),toro:(a,b)=>new T3.TorusGeometry(a,b,12,40),
  extruye(s,f,b=.03){const g=new T3.ExtrudeGeometry(s,{depth:f,bevelSize:b,bevelThickness:b,bevelSegments:3,curveSegments:14});g.translate(0,0,-f/2);return g},
  caja(a,h,f,r=.08){const s=new T3.Shape(),x=a/2,y=h/2;s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);return F3.extruye(s,f)},
  muela(a,h){const s=new T3.Shape(),x=a/2;s.moveTo(-x,0);s.lineTo(-x,h*.62);s.bezierCurveTo(-x,h*1.02,-a*.18,h*1.05,0,h*.92);s.bezierCurveTo(a*.18,h*1.05,x,h*1.02,x,h*.62);s.lineTo(x,0);return F3.extruye(s,.28,.06)},
  hoja(l){const s=new T3.Shape();s.moveTo(0,0);s.bezierCurveTo(l*.38,l*.25,l*.26,l*.8,0,l);s.bezierCurveTo(-l*.26,l*.8,-l*.38,l*.25,0,0);return F3.extruye(s,.06)},
  pico(r,h,n=5){const g=new T3.ConeGeometry(r,h,n,1).toNonIndexed();g.computeVertexNormals();return g}};
const FONDOS={
  calavera(o,t){                                            // un cementerio de muelas
    for(const[x,z,a,h,g,q]of[[-2.05,-6.2,1.05,1.7,.10,OSC],[2.1,-6.8,1.1,2.1,-.08,OSC],[-1.5,-10.5,1.2,2.6,-.05,MUY],[1.35,-11.5,1.3,3.0,.06,MUY],[-3.4,-10,1.2,2.4,.1,MUY],[3.4,-11,1.2,2.6,-.1,MUY],[-1.75,-1.9,.5,.75,.12,OSC],[1.72,-.5,.42,.6,-.1,OSC]]){o(x,z);t(F3.muela(a,h),q,x,-.05,z,-.04,-x*.06,g)}
  },
  gato(o,t){                                                // tejados con chimeneas, una antena y la luna
    for(const[x,z,a,h,q]of[[-2.1,-6.4,.9,1.7,OSC],[2.2,-7.4,1.0,2.4,OSC],[-3.6,-10,1.1,3.0,MUY],[-1.7,-1.6,.4,.6,OSC],[1.72,.3,.34,.5,OSC]]){o(x,z);t(F3.caja(a,h,a),q,x,h/2,z);t(F3.caja(a*1.25,a*.24,a*1.25,.05),CLA,x,h,z);t(F3.cil(a*.24,a*.24,a*.55),MUY,x,h+a*.34,z)}
    o(1.3,-10.5);t(F3.cil(.05,.05,3.6),MUY,1.3,1.8,-10.5);for(let i=0;i<4;i++)t(F3.cil(.04,.04,1.2-i*.2),MUY,1.3,3.5-i*.3,-10.5,0,0,PI/2);
    o(-1.3,-14);t(F3.cil(1.5,1.5,.12,56),.09,-1.3,3.1,-14,PI/2);
  },
  pato(o,t){                                                // nenúfares, ondas y juncos
    for(const[x,z,r,q]of[[-2.0,-5.5,.8,OSC],[2.1,-6.5,1.0,OSC],[-1.3,-9.5,1.1,OSC],[1.9,-11,1.2,MUY],[-3,-12,1.3,MUY],[1.72,-1.4,.42,OSC],[-1.75,.2,.36,OSC]]){o(x,z);t(new T3.CylinderGeometry(r,r*.94,.10,40,1,false,.35,5.6),q,x,.06,z,0,x*3,0)}
    o(-2.05,-5.4);t(F3.esf(.20),CLA,-2.05,.22,-5.4);for(let i=0;i<7;i++){const a=i/7*TAU;t(F3.esf(.17,14),CLA,-2.05+Math.cos(a)*.24,.24,-5.4+Math.sin(a)*.24,Math.sin(a)*.6,0,-Math.cos(a)*.6,[.7,1.5,.7])}
    for(const[x,z,h]of[[-2.3,-7.6,1.7],[-1.9,-8,2.3],[-2.7,-8.2,2.0],[2.4,-8.2,2.2],[2.0,-8.7,1.7],[2.8,-8.8,2.6]]){o(x,z);t(F3.cil(.05,.06,h,10),MUY,x,h/2,z);t(F3.cap(.16,.5),MUY,x,h,z)}
    o(2.1,-6.5);for(const r of[1.35,1.7])t(F3.toro(r,.03),CLA,2.1,.02,-6.5,PI/2);
  },
  vaca(o,t){                                                // valla, balas de paja y lomas
    o(0,-7.6);for(const y of[.5,1.05])t(F3.caja(9,.2,.12,.06),MUY,0,y,-7.75);for(let i=-4;i<5;i++)t(F3.caja(.36,1.5,.14,.12),OSC,i*.85,.75,-7.6);
    o(-3.2,-14);t(F3.esf(4,36),OSC,-3.2,-1.9,-14,0,0,0,[1.1,.95,1]);o(3.4,-16);t(F3.esf(4.4,36),MUY,3.4,-2,-16);
    for(const[x,z,r]of[[2.0,-5.6,.55],[-2.0,-6.0,.5]]){o(x,z);t(F3.cil(r,r,r*1.4,36),CLA,x,r,z,PI/2);for(const k of[.75,.5,.25])t(F3.toro(r*k,.03),OSC,x,r,z+r*.7)}
    o(-1.7,-.6);for(const z of[-1.4,.2])t(F3.caja(.14,.5,.1,.05),OSC,-1.7,.25,z);t(F3.caja(.08,.1,2.2,.03),MUY,-1.7,.36,-.6);
    o(1.72,.1);for(let i=0;i<5;i++)t(F3.pico(.05,.34,6),OSC,1.66+i*.05,.16,.1+(i%2)*.07,0,0,(2-i)*.2);
  },
  rana(o,t){                                                // hojas enormes
    const h=(x,z,l,g,q)=>{o(x,z);t(F3.hoja(l),q,x,-.05,z,-.12,0,g);t(F3.cap(.03,l*.72),q===MUY?OSC:CLA,x-Math.sin(g)*l*.44,Math.cos(g)*l*.44-.05,z+.05,-.12,0,g)};
    for(const s of[-1,1]){h(s*2.5,-5.6,1.8,-s*.6,MUY);h(s*2.0,-6,2.5,-s*.15,OSC);h(s*2.3,-6.4,3.0,s*.35,OSC);h(s*1.9,-7.2,3.6,s*.05,MUY);h(s*1.2,-10,4.6,-s*.12,MUY);h(s*1.85,-.6-s*.5,.8,-s*.25,OSC)}
    for(const[x,z,r]of[[-1.55,-5.2,.20],[1.6,-5.0,.16]]){o(x,z);t(F3.cil(r*.4,r*.5,r*2),CLA,x,r,z);t(new T3.SphereGeometry(r*1.5,24,10,0,TAU,0,PI/2),CLA,x,r*1.7,z)}
  },
  pinguino(o,t){                                            // icebergs y un iglú
    for(const[x,z,r,h,g,q]of[[-2.2,-6.4,1.0,2.0,.4,OSC],[2.2,-7,1.2,2.7,1.2,OSC],[2.75,-6,.6,1.1,.3,CLA],[-1.4,-11,1.7,4,.2,MUY],[1.9,-13,2,4.6,.8,MUY],[-1.75,-1.8,.35,.6,.5,OSC],[1.72,.1,.3,.5,.1,OSC]]){o(x,z);t(F3.pico(r,h),q,x,h/2-.05,z,0,g)}
    o(-3.1,-9.2);t(new T3.SphereGeometry(1.1,28,14,0,TAU,0,PI/2),.2,-3.1,0,-9.2);t(F3.cil(.42,.42,.7),.2,-2.7,.3,-8.2,PI/2);
  },
  pulpo(o,t){                                               // ruedas, bidones y conos
    o(-2.1,-6.2);for(let i=0;i<4;i++)t(F3.toro(.56,.21),MUY,-2.1+(i%2)*.08,.2+i*.42,-6.2,PI/2);o(2.0,-6);t(F3.toro(.55,.21),MUY,2.0,.74,-6,0,-.3);
    for(const[x,z,h,r]of[[2.5,-7.8,2.0,.65],[-1.3,-10,2.6,.8],[1.2,-10.8,3,.8],[-3.2,-9,2.2,.7]]){o(x,z);t(F3.cil(r,r,h,32),OSC,x,h/2,z);for(const y of[.05,.35,.65,.98])t(F3.toro(r,.045),CLA,x,h*y,z,PI/2)}
    for(const[x,z,s]of[[-1.75,-1.2,.6],[1.74,.2,.5]]){o(x,z);t(F3.cil(.05*s,.3*s,.8*s),CLA,x,.42*s,z);t(F3.cil(.135*s,.20*s,.2*s),MUY,x,.45*s,z,0,0,0,1.06);t(F3.caja(.75*s,.75*s,.06,.05),OSC,x,.03,z,PI/2)}
  },
  gallina(o,t){                                             // tablas, nidos y huevos
    o(0,-9.5);for(let i=-5;i<6;i++)t(F3.caja(.95,3.8+(i%2?.2:0),.14,.04),i%2?OSC:MUY,i,1.9,-9.5);
    for(const[x,z,r,l]of[[-2.1,-6.2,.72,[[-.25,0,.38,.2],[.25,.1,.40,-.2]]],[2.15,-6.8,.8,[[0,0,.52,.05]]]]){o(x,z);for(const[a,g,y]of[[r,.2,.16],[r*.92,.17,.38]])t(F3.toro(a,g),y>.2?MUY:OSC,x,y,z,PI/2);for(const[a,b,s,g]of l)t(F3.esf(s),.17,x+a,s*1.35,z+b,0,0,g,[1,1.3,1])}
    for(const[x,z,s,g]of[[-1.75,-1.4,.17,.3],[1.72,-.2,.15,-.4],[-1.7,-.9,.13,-.2]]){o(x,z);t(F3.esf(s),.17,x,s*1.15,z,0,0,g,[1,1.3,1])}
  },
  cerdo(o,t){                                               // granero, silo, valla y calabazas
    {const s=new T3.Shape();[[-1,0],[-1,1.5],[-.6,2.2],[0,2.5],[.6,2.2],[1,1.5],[1,0]].forEach((p,i)=>s[i?'lineTo':'moveTo'](p[0]*1.35,p[1]*1.35));o(2,-10);t(F3.extruye(s,1.3,.05),OSC,2,0,-10,0,-.1);t(F3.caja(1.1,1.5,.1,.03),MUY,1.93,.75,-9.3,0,-.1);for(const g of[-.94,.94])t(F3.caja(.1,1.7,.06,.02),CLA,1.92,.75,-9.2,0,-.1,g*.68)}
    o(-2,-10);t(F3.cil(.75,.75,3.2,32),OSC,-2,1.6,-10);t(new T3.SphereGeometry(.77,30,12,0,TAU,0,PI/2),MUY,-2,3.2,-10);for(const y of[.8,1.6,2.4])t(F3.toro(.76,.035),MUY,-2,y,-10,PI/2);
    o(0,-6.4);for(const y of[.4,.8])t(F3.caja(7,.15,.1,.05),OSC,0,y,-6.5);for(let i=-4;i<5;i++)t(F3.caja(.3,1.1,.12,.1),CLA,i*.8,.55,-6.4);
    for(const[x,z,r]of[[-1.75,-1.3,.26],[1.72,.1,.22],[-2.1,-5.3,.42]]){o(x,z);for(let i=0;i<8;i++){const a=i/8*TAU;t(F3.esf(r*.55,14),OSC,x+Math.cos(a)*r*.5,r*.6,z+Math.sin(a)*r*.5,0,0,0,[1,1.15,1])}t(F3.cil(.05,.08,.26,8),MUY,x,r*1.3,z,0,0,.2)}
  },
  marciano(o,t){                                            // cráteres, planetas y un cohete
    for(const[x,z,r]of[[-2.0,-5.6,.66],[2.05,-5.4,.5],[-.9,-8.5,.8],[1.72,-.6,.27],[-1.75,.4,.24]]){o(x,z);t(F3.toro(r,r*.24),OSC,x,0,z,PI/2);t(F3.cil(r*.95,r*.95,.02,36),MUY,x,.01,z)}
    o(-1.9,-9.5);t(F3.esf(.85,32),OSC,-1.9,1.5,-9.5);t(F3.toro(1.35,.10),CLA,-1.9,1.5,-9.5,1.25,.35,0,[1,1,.4]);
    o(2.2,-8);t(F3.cil(.42,.42,1.3,30),OSC,2.2,1.15,-8);t(new T3.SphereGeometry(.42,28,14,0,TAU,0,PI/2),MUY,2.2,1.8,-8,0,0,0,[1,2.1,1]);t(F3.toro(.18,.05),CLA,2.2,1.4,-7.6);for(let i=0;i<3;i++){const a=i/3*TAU+PI/2;t(F3.pico(.32,1.0,4),MUY,2.2+Math.cos(a)*.48,.48,-8+Math.sin(a)*.48,0,-a,0,[1,1,.35])}
    o(1.2,-14);t(F3.esf(1.0,34),MUY,1.2,2.9,-14);
  }
};

/* El suelo se pone y se quita entero. PULSO hace en la tarjeta gráfica lo que se mueve: brotar (uN) y botar (uB, lo fuerte, y uT, hace cuánto) */
const PULSO={uN:{value:9},uB:{value:0},uT:{value:9}},decoM=new T3.MeshStandardMaterial({roughness:.78,envMapIntensity:.4,side:T3.DoubleSide}),decoS=new T3.MeshBasicMaterial({side:T3.DoubleSide}),TINTA3=C3(TINTA);
{
  const cab_='attribute vec4 pie;uniform float uN,uB,uT;\n',mueve=`
    float nq=clamp((uN-pie.z*.16)*3.4,0.,1.)-1.,crece=1.+2.4*nq*nq*nq+1.4*nq*nq,bt=uB*exp(-uT*4.2)*sin(uT*17.-pie.z*2.4);
    transformed.y=transformed.y*crece*(1.+bt*.16)+max(0.,bt)*.16;transformed.x+=transformed.y*bt*.05*(pie.z>.5?1.:-1.);`;
  decoM.onBeforeCompile=s=>{Object.assign(s.uniforms,PULSO,{uK:{value:TINTA3}});s.vertexShader=cab_+'varying float vTo;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTo=pie.w;'+mueve);
    s.fragmentShader='varying float vTo;uniform vec3 uK;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb=vTo<0.?mix(diffuseColor.rgb,uK,-vTo):mix(diffuseColor.rgb,vec3(1.),vTo);')};
  decoS.onBeforeCompile=s=>{Object.assign(s.uniforms,PULSO);s.vertexShader=cab_+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+mueve+'\ntransformed=vec3(transformed.x+transformed.y*.526,.006,transformed.z-transformed.y*.579);if(pie.y<-12.5)transformed=vec3(0.,-9.,0.);')};   // la dirección es la de «foco»; lo del cielo no deja sombra
}
const DECOS={};let decoV='';
function hazDeco(k){
  const P=[],N=[],I=[],Q=[],e=new T3.Object3D(),nm=new T3.Matrix3(),v=V3(0,0,0);let pie=[0,0],n=-1;
  FONDOS[k]((x,z)=>{pie=[x,z];n++},(g,to,x,y,z,rx=0,ry=0,rz=0,s=1)=>{
    e.position.set(x,y,z);e.rotation.set(rx,ry,rz);if(s.length)e.scale.set(...s);else e.scale.setScalar(s);e.updateMatrix();nm.getNormalMatrix(e.matrix);
    const b=P.length/3,p=g.attributes.position,q=g.attributes.normal,f=n*.618%1;
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(e.matrix);P.push(v.x,v.y,v.z);v.fromBufferAttribute(q,i).applyMatrix3(nm).normalize();N.push(v.x,v.y,v.z);Q.push(pie[0],pie[1],f,to)}
    if(g.index)for(const i of g.index.array)I.push(b+i);else for(let i=0;i<p.count;i++)I.push(b+i);g.dispose();
  });
  const g=new T3.BufferGeometry(),d=new T3.Group();g.setAttribute('position',new T3.Float32BufferAttribute(P,3));g.setAttribute('normal',new T3.Float32BufferAttribute(N,3));g.setAttribute('pie',new T3.Float32BufferAttribute(Q,4));g.setIndex(I);
  const a=new T3.Mesh(g,decoM),s=new T3.Mesh(g,decoS);a.receiveShadow=true;a.frustumCulled=s.frustumCulled=false;d.add(s,a);suelo.add(d);return d;
}
/* Deja puesto el decorado que toca. En la tienda no hay: la pared es para las piezas */
function ponDeco(k,ya){
  if(k!==decoV){if(DECOS[decoV])DECOS[decoV].visible=false;decoV=k;if(FONDOS[k])(DECOS[k]||(DECOS[k]=hazDeco(k))).visible=true;PULSO.uN.value=0;PULSO.uB.value=0}
  if(ya||calma.matches)PULSO.uN.value=9;
}
function pintaDeco(dt){ponDeco(fase==='tienda'||modo==='duo'&&DU.w>.35?'':casa().tipo);PULSO.uN.value=Math.min(9,PULSO.uN.value+dt);PULSO.uT.value=Math.min(9,PULSO.uT.value+dt)}
const botaDeco=f=>{if(!calma.matches){PULSO.uB.value=f;PULSO.uT.value=0}};
/* ================= Dos en un móvil =================
   El teléfono tumbado entre los dos, visto desde arriba, con una dentadura en cada extremo. Todo es igual para ambos: palos de serie, sin trucos ni poderes.
   El de abajo es «yo», el de siempre. El de arriba es «dos» y se calcula en su propio sitio, como si la mesa estuviera girada: gira() le da la vuelta
   al disco, se hace la cuenta y se vuelve a girar. Así no hay dos físicas que cuadrar. La mesa es más ancha que en solitario (ANCHA) y las bocas, iguales.
   dYo son los dientes de abajo y dEl los de arriba, contados desde su lado */
const LD=2*LYO/ZW;                                          // largo de la mesa entre las dos dentaduras
const dos={x:0,z:YZ,vx:0,vz:0,w:.25*EST,tx:0,tz:YZ,golpe:0,toca:false},DU={w:0},manosDuo=new Map();   // DU.w: cuánto ha subido la cámara. manosDuo: qué dedo es de quién
const gira=()=>{disco.x=-disco.x;disco.z=LD-disco.z;disco.vx=-disco.vx;disco.vz=-disco.vz};
const enLado=(l,f)=>{if(l===2)gira();const r=f();if(l===2)gira();return r};
function diceDuo(l,t,s=''){                                 // l: 1 abajo, 2 arriba, 0 los dos
  $('duo').hidden=false;for(const i of l?[l]:[1,2]){const c=$('duo').children[i-1];c.replaceChildren(...(t?[titular(t)]:[]),...(s?[nodo('span','',s)]:[]));c.hidden=true;void c.offsetWidth;c.hidden=false}
}
const callaDuo=()=>{for(const c of $('duo').children)c.hidden=true};
function empiezaDuo(){
  entrar('duo');ronda=0;pega=duelo=null;vuelta=total=rally=0;fiero=1;ponVelas(velasMax=5);ponDientes(5);limpiar();mide('duo_started');
  visteDuo();root.classList.add('duo');for(const p of[yo,dos])Object.assign(p,{x:0,z:YZ,vx:0,vz:0,tx:0,tz:YZ,golpe:-1,toca:false});dos.w=el.w=yo.w;manosDuo.clear();
  fase='espera';poner('normal',0);enJuego(true);marcador();sfx.campana();
  luego(.5,()=>diceDuo(0,'',dice('duo_exp')+dice('_')+dice('gana5')));luego(3.1,()=>{callaDuo();sacaDuo(R()<.5?1:2)});
}
function sacaDuo(l){                                        // cae en el centro y va hacia quien acaba de perder un diente
  fase='cae';Object.assign(disco,{hay:true,x:0,z:LD/2,vx:0,vz:0,giro:0,alto:120,halo:false,pasa:0,traga:0,bandas:0,mio:false});salto=true;rally=0;
  luego(.36,()=>{disco.alto=0;fase='juego';disco.vz=l===1?-2.7:2.7;disco.vx=(R()-.5)*1.1;sfx.clac();fx.polvo(disco.x,disco.z)});
}
/* El golpe, sin poderes. Se llama con el disco ya girado hacia quien pega */
function golpeDuo(p,n,rival){
  let ux=p.vx,uz=p.vz*ZK;const vu=Math.hypot(ux,uz),mx=9/XK;if(vu>mx){ux*=mx/vu;uz*=mx/vu}
  const emp=Math.max(0,ux*n.x+uz*n.z),cierra=emp-(disco.vx*n.x+disco.vz*ZK*n.z);if(cierra<=0)return null;
  let vx=disco.vx+1.8*cierra*n.x,vz=disco.vz*ZK+1.8*cierra*n.z;const tx=-n.z,tz=n.x,arr=((ux-vx)*tx+(uz-vz)*tz)*.10;
  disco.vx=vx+arr*tx;disco.vz=(vz+arr*tz)/ZK;velocidad(TOQUE*(1+Math.min(rally,24)*.045));disco.mio=true;   // cuanto más se alarga el punto, más corre
  if(tiempoF-p.golpe<.14)return null;p.golpe=tiempoF;rally++;disco.bandas=0;
  if(disco.vz>2.5&&Math.hypot(ux,uz)*XK>.7){                // la misma ayuda de puntería que en solitario, para los dos
    const t=(LD+.25-disco.z)/disco.vz,l=ANCHA-disco.r,x=disco.x+disco.vx*t,y=doblar(x,l),b=DENTYO.x.filter((_,i)=>rival[i]).map(v=>-v-y).sort((a,b)=>Math.abs(a)-Math.abs(b))[0];
    if(Math.abs(b)<.72*EST)disco.vx+=(doblar(x+.001,l)>y?1:-1)*b*(.30+.09*(5-rival.filter(v=>v).length))/t}
  return{f:clamp((emp*XK-1.2)/4.5,0,1),x:disco.x-n.nx*disco.r,z:disco.z-n.nz*disco.r/ZK};
}
function pasoDuo(dt){
  const ps=[[yo,1,dEl],[dos,2,dYo]].map(([p,l,r])=>{
    const x0=p.x,z0=p.z,a=1-Math.exp(-dt*46),nx=p.x+(p.tx-p.x)*a,nz=p.z+(p.tz-p.z)*a;p.vx+=((nx-p.x)/dt-p.vx)*.3;p.vz+=((nz-p.z)/dt-p.vz)*.3;p.x=nx;p.z=nz;if(!p.toca)p.tz+=(YZ-p.tz)*dt*1.3;return{p,l,r,x0,z0,x1:nx,z1:nz}});
  el.x=-dos.x;el.z=LD-dos.z;el.vx=-dos.vx;disco.rot+=disco.vx*dt*2;
  if(fase==='cae')disco.alto=Math.max(0,disco.alto-dt*330);
  if(fase!=='juego')return;
  if(disco.traga>0){if((disco.traga-=dt)<=0)escupeDuo(disco.suyo);return}
  const l=ANCHA-disco.r,h=dt/4;
  for(let i=1;i<=4;i++){
    const zb=disco.z;disco.x+=disco.vx*h;disco.z+=disco.vz*h;bandas(l,zb);
    for(const q of ps){const g=enLado(q.l,()=>{
      const p=q.p;if(disco.pasa===q.l){if(disco.z>p.z+con()+.05)disco.pasa=0;return null}
      const k=i/4,px=q.x0+(q.x1-q.x0)*k,pz=q.z0+(q.z1-q.z0)*k,n=toca(px,pz,p.w);if(!n)return null;const r=golpeDuo(p,n,q.r),lim=clamp(disco.x,-l,l);
      if(lim!==disco.x){disco.x=lim;const m=medio(p.w),ex=lim-px,c=ex-clamp(ex,-m,m),f=disco.r+GROSOR-Math.hypot(c,(disco.z-pz)*ZK);if(f>0){p.x-=n.nx*f;p.z-=n.nz*f/ZK}}   // el disco está contra la banda: cede el palo
      return r});
      if(g){sfx.mio(g.f);vibra(g.f>.35?'remate':'golpe',g.f);const e=q.l===2?-1:1;fx.chispas(g.x*e,q.l===2?LD-g.z:g.z,4+g.f*14|0,1+g.f);if(g.f>.35)fx.sacude(1+g.f*1.5)}}
  }
  if(disco.mio){const k=1-.10*dt;disco.vx*=k;disco.vz*=k}if(Math.abs(disco.vz)<1.3)disco.vz+=(disco.z<LD/2?-1:1)*2.4*dt;velocidad(VIVO);
  const m=disco.z<-.25?1:disco.z>LD+.25?2:0;if(m)muerdeDuo(m);
}
function muerdeDuo(l){
  const v=l===1?dYo:dEl,x=l===1?disco.x:-disco.x;let k=-1,m=9;for(let i=0;i<5;i++)if(v[i]){const d=Math.abs(x-DENTYO.x[i]);if(d<DENTYO.w[i]/2+disco.r*.62&&d<m){m=d;k=i}}
  if(k>=0)return caeDuo(l,k);
  disco.traga=.46;disco.suyo=l;disco.hay=false;sfx.glup();vibra('glup');diceDuo(l,dice('glup'));luego(.9,()=>{if(fase==='juego')callaDuo()});
}
function escupeDuo(l){                                      // por el hueco no hay gol: sale disparado hacia el otro lado
  disco.traga=0;disco.hay=true;salto=true;disco.bandas=0;sfx.ptu();rally++;
  enLado(l,()=>{disco.x=clamp(disco.x*.5,-.6,.6);disco.z=-.1;disco.vz=5.6;disco.vx=(R()-.5)*2.4*EST});disco.pasa=l;fx.chispas(disco.x,clamp(disco.z,.1,LD-.1),8,.8);
}
function caeDuo(l,i){
  (l===1?dYo:dEl)[i]=0;const q=l===1?--velas:--dientes,fin=!q;fase='gol';disco.hay=false;callaDuo();saltaDuo(l,i,fin);sfx.diente();sfx.pierdeDiente(i);vibra(fin?'crac':'gol');fx.sacude(fin?9:6);fx.chispas(disco.x,clamp(disco.z,0,LD),10,1);marcador();
  if(!fin){if(q===1)diceDuo(l,dice('te_queda'));return luego(1.3,()=>{callaDuo();sacaDuo(l)})}
  const g=3-l;if(!calma.matches){lento=.24;vuela={t:0}}luego(.25,()=>{vuela=null});
  luego(.5,()=>{sfx.gana();fx.confeti();diceDuo(g,dice('duo_gana'));diceDuo(l,dice('perdido'))});
  luego(2.7,()=>{fase='ventana';lento=1;callaDuo();root.classList.toggle('gira',g===2);ventana({sobre:1,logo:1,rotulo:dice('duo_gana'),botones:[[dice('revancha'),empiezaDuo],[dice('salir'),()=>menu(lugar),'atr']]})});
}

/* ---------- lo que se ve ---------- */
const dentaduras=[0,PI].map(r=>{const g=new T3.Group();g.rotation.y=r;mesa3.add(g);g.visible=false;return g});let duoV='';
function visteDuo(){                                        // las dos llevan la que tengas puesta, abierta hacia fuera para que se vea desde arriba
  const id=G.puesto.color;if(id===duoV)return;duoV=id;
  for(const g of dentaduras){g.clear();YX.forEach((x,i)=>{const p=new T3.Group(),q=new T3.Group();p.position.set(x,.09,MEDL+.10+.20*x*x);p.rotation.y=Math.atan(.40*x);q.rotation.x=1.12;p.add(q);g.add(p);
    if(id==='cripta')malla(q,'diente',M.esm,0,.30,0,YW[i],.60,.25);else{const d=pieza('t_'+id+'_'+i);d.position.y=.30;d.scale.set(YW[i]/.50,.60,.62);q.add(d)}})}
}
function saltaDuo(l,i,fin){
  const o=dentaduras[l-1].children[i].children[0].children[0],e=l===1?1:-1;salta(o,(R()-.5)*1.4,4+R(),-e*(1.2+R()));
  if(fin&&!calma.matches){const s=sueltos[sueltos.length-1];s.cristal={p:s.o.position.clone(),q:s.o.quaternion.clone(),k:0,y:0};s.o.castShadow=false}
}
function pintaDuo(){
  const v=modo==='duo'&&DU.w>.35;for(const g of dentaduras)g.visible=v;if(!v)return;visteDuo();dentaduras.forEach((g,l)=>g.children.forEach((p,i)=>{p.visible=!!(l?dEl:dYo)[i]}));
}

/* ---------- los dedos ---------- */
function dedoDuo(e){                                        // cada dedo manda en el palo del lado donde se posa; un segundo dedo en el mismo lado no cuenta
  const b=root.getBoundingClientRect(),l=(e.clientY-b.top)/AL>.5?1:2,p=l===1?yo:dos;if([...manosDuo.values()].some(m=>m.p===p))return;manosDuo.set(e.pointerId,{p,s:l===1?1:-1,x:e.clientX,y:e.clientY});p.toca=true;
}
function mueveDuo(e){
  const m=manosDuo.get(e.pointerId);if(!m)return;const pm=AL/(2*ALTODUO),lim=ANCHA-m.p.w*.8;
  m.p.tx=clamp(m.p.tx+m.s*(e.clientX-m.x)/pm/XK*1.25,-lim,lim);m.p.tz=clamp(m.p.tz-m.s*(e.clientY-m.y)/pm/ZW*1.15,CERCA,LEJOS);m.x=e.clientX;m.y=e.clientY;
}
function sueltaDuo(e){const m=manosDuo.get(e.pointerId);if(m){m.p.toca=false;manosDuo.delete(e.pointerId)}}

/* ================= Entrada ================= */
let desl=null,dedo=null,ultimo='',raton=matchMedia('(hover:hover) and (pointer:fine)').matches;
const teclas={};
const _r=new T3.Raycaster(),_n=new T3.Vector2(),_pl=new T3.Plane(new T3.Vector3(0,1,0),-.1),_h=new T3.Vector3();
const entreDos=()=>modo==='duo'&&jugando();
function mover(e){
  if(entreDos())return mueveDuo(e);
  const b=root.getBoundingClientRect(),X=(e.clientX-b.left)/AN,Y=(e.clientY-b.top)/AL;
  if(!jugando()){mira.x=clamp((X-.5)*2.4,-1,1);mira.y=clamp((Y-.32)*2,-1,1)}
  const lim=1-yo.w*.8;
  if(e.pointerType==='mouse'){                              // con ratón, el hueso va donde apuntas
    const q=e.clientX+','+e.clientY;if(!ultimo||ultimo===q){ultimo=q;return}ultimo=q;raton=true;
    _n.set(X*2-1,1-Y*2);_r.setFromCamera(_n,ojo);if(_r.ray.intersectPlane(_pl,_h)){yo.tx=clamp(_h.x/XK,-lim,lim);yo.tz=clamp((LYO-_h.z)/ZW,CERCA,LEJOS)}
  }else if(dedo&&dedo.id===e.pointerId){                    // con el dedo manda el movimiento, no el sitio: así no tapas la mesa
    raton=false;const pm=AL/(2*13*Math.tan(ojo.fov*Math.PI/360));yo.tx=clamp(yo.tx+(e.clientX-dedo.x)/pm/XK*1.25,-lim,lim);yo.tz=clamp(yo.tz-(e.clientY-dedo.y)/pm/.48/ZW*1.1,CERCA,LEJOS);dedo.x=e.clientX;dedo.y=e.clientY;
  }
}
const libre=e=>e.target.closest&&e.target.closest('button,#shop,#velo');
root.addEventListener('pointerdown',e=>{conTeclas=false;if(e.target.closest&&e.target.closest('#hud')){toquesM=toquesM.filter(t=>e.timeStamp-t<900);toquesM.push(e.timeStamp);if(toquesM.length>2){toquesM=[];medidor()}}if(libre(e))return;if(entreDos()){dedoDuo(e);try{root.setPointerCapture(e.pointerId)}catch(_){}return}if(e.pointerType!=='mouse'){dedo={id:e.pointerId,x:e.clientX,y:e.clientY};raton=false}desl={x:e.clientX,y:e.clientY};try{root.setPointerCapture(e.pointerId)}catch(_){}mover(e)});
root.addEventListener('pointermove',mover);
for(const t of['pointerup','pointercancel'])root.addEventListener(t,e=>{sueltaDuo(e);if(desl&&t==='pointerup'&&fase==='titulo'&&!abierta){const d=e.clientX-desl.x;if(Math.abs(d)>45&&Math.abs(d)>Math.abs(e.clientY-desl.y)*1.5)pasaMundo(d>0?-1:1)}desl=null;if(dedo&&dedo.id===e.pointerId)dedo=null;if(ac)audio()});
for(const t of['touchstart','touchmove','gesturestart','dblclick','contextmenu'])root.addEventListener(t,e=>{if(!libre(e))e.preventDefault()},{passive:false});
addEventListener('keydown',e=>{
  if(e.target.closest&&e.target.closest('input'))return;
  conTeclas=true;
  if(/^Arrow/.test(e.key)&&jugando()){teclas[e.key]=1;e.preventDefault()}
  if(/^Arrow(Left|Right)$/.test(e.key)&&fase==='titulo'&&!abierta)pasaMundo(e.key==='ArrowLeft'?-1:1);
  if(e.key==='Enter'&&!e.repeat&&abierta&&!(e.target.closest&&e.target.closest('button'))){e.preventDefault();$('wb').querySelector('.gr').click()}
  if((e.key==='p'||e.key==='P'||e.key==='Escape')&&!e.repeat){if(pausa)salida();else if(fase==='tienda'&&!abierta)menu(deDonde);else pausar()}
  if((e.key==='m'||e.key==='M')&&!e.repeat)$('son').click();
  if((e.key==='f'||e.key==='F')&&!e.repeat)medidor();
});
addEventListener('keyup',e=>{teclas[e.key]=0});
function medidor(){                                         // fluidez real en pantalla: tecla F o tres toques seguidos en el marcador
  if(verF){verF.remove();verF=null;return}
  verF=nodo('p');verF.style.cssText='position:absolute;left:12px;top:72px;margin:0;padding:3px 10px;border-radius:9px;background:rgba(0,0,0,.72);pointer-events:none;font-size:14px';verF.textContent='…';root.append(verF);fT=0;
}
let toquesM=[];
function teclado(dt){
  const h=(teclas.ArrowRight?1:0)-(teclas.ArrowLeft?1:0);if(h)yo.tx=clamp(yo.tx+h*dt*3.4,-1+yo.w*.8,1-yo.w*.8);
  if(teclas.ArrowUp)yo.tz=Math.min(LEJOS,yo.tz+dt*9);else if(teclas.ArrowDown)yo.tz=Math.max(CERCA,yo.tz-dt*6);
}

/* ================= Bucle ================= */
let antes=0,acum=0,lentos=0,cuadros=0,suma_=0,verF=null,fN=0,fT=0,fMx=0,previa=null,tope=false,arranque=40;
function tic(dt){
  teclado(dt);acum+=dt*lento;
  while(acum>=PASO){acum-=PASO;pr={x:disco.x,z:disco.z,yx:yo.x,yz:yo.z,ex:el.x,ez:el.z};paso(PASO);if(salto){pr.x=disco.x;pr.z=disco.z;salto=false}}
  animar(dt);
}
function bucle(ahora){
  requestAnimationFrame(bucle);
  const real=(ahora-antes)/1000,dt=clamp(real,0,.05);antes=ahora;
  if(verF){fN++;fMx=Math.max(fMx,real);if(!fT){fT=ahora;fN=0;fMx=0}else if(ahora-fT>=1000){verF.textContent=(fN*1000/(ahora-fT)).toFixed(0)+' fps · '+(fMx*1000).toFixed(0)+' ms · x'+rdr.getPixelRatio();fT=ahora;fN=0;fMx=0}}
  if(pausa){if(sucio){sucio=false;pinta(0,1)}return}
  tic(dt);sucio=true;pinta(dt,acum/PASO);grabaFoto();
  if(abre<1)mirar=true;else if(mirar&&!KC.w&&!sinImagen()){mirar=false;if(!seVe())repara()}
  if(real<.6)ajusta(real);
}
/* Si el aparato no llega a 50 imágenes por segundo, baja la nitidez antes que la fluidez. Si bajarla no
   sirve (el modo de bajo consumo del iPhone fija 30 por segundo), la devuelve y no lo intenta más */
function ajusta(real){
  if(tope||arranque>0&&arranque--)return;
  suma_+=real;if(++cuadros<45&&suma_<1.1)return;const m=suma_/cuadros;suma_=cuadros=0;
  if(previa){if(m>previa.m*.93){calidad=previa.c;foco.castShadow=previa.s;tope=true;previa=null;medir();return}previa=null}
  if(m<=.0205){lentos=0;return}
  if(++lentos<2&&m<.04)return;
  lentos=0;const p={m,c:calidad,s:foco.castShadow};
  if(calidad>1)calidad=m>.045||calidad<=1.25?1:calidad>1.5?1.5:1.25;else if(foco.castShadow)foco.castShadow=false;else if(calidad>.75)calidad=.75;else{tope=true;return}
  previa=p;medir();
}

/* ================= La imagen =================
   iOS puede quitarle al juego la tarjeta gráfica: la partida sigue, pero solo se ve el color del mundo. Entonces se pausa y se tapa con la pantalla
   de carga hasta que vuelva. Si en cinco segundos no ha vuelto, se carga todo otra vez. Y cada vez que la cámara baja a la mesa se mira, una sola vez,
   que la mesa esté de verdad en la pantalla: si no está, se reinicia la imagen y, si sigue sin salir, se carga otra vez */
const cubierta=$('carga'),sinImagen=()=>rdr.getContext().isContextLost();let mirar=true,reloj=0,arreglos=0,mia=false;
function destapa(){cubierta.classList.add('va');setTimeout(()=>{if(cubierta.classList.contains('va'))cubierta.remove()},400)}
function recarga(){                                         // en la web, dos veces como mucho; en la app lleva la cuenta Juego.swift
  if(app)return nativo('recarga');try{const n=+sessionStorage.recargas||0;if(n<2){sessionStorage.recargas=n+1;location.reload()}}catch(e){}
}
function repara(){
  const x=!arreglos++&&rdr.getContext().getExtension('WEBGL_lose_context');if(!x)return recarga();mia=true;x.loseContext();setTimeout(()=>x.restoreContext(),300);
}
view.addEventListener('webglcontextlost',()=>{
  grabaFuera();pausar();cubierta.classList.remove('va');root.append(cubierta);let n=0;clearInterval(reloj);reloj=setInterval(()=>{if(!document.hidden&&++n===10)recarga()},500);
});
view.addEventListener('webglcontextrestored',()=>{
  clearInterval(reloj);ilumina();for(const k in miniH)delete miniH[k];if(fase==='tienda')pintaTienda();sucio=mirar=true;destapa();if(mia&&pausa)salida();mia=false;
});
async function arrancar(d){
  let a=null,b=null;try{a=JSON.parse(localStorage.getItem('hueso-duro')||'null')}catch(e){}try{b=JSON.parse(window.__guardado||'null')}catch(e){}
  let n=null;try{n=JSON.parse(window.__nube||'null')}catch(e){}
  cargar(funde(funde(a,b),n)||d);
  {const c=idiomaDe();await conLetras(c);ponIdioma(c)}
  try{await Promise.all([document.fonts.load('20px Titular'),document.fonts.load('500 20px Texto'),document.fonts.load('700 20px Texto')])}catch(e){}
  $('h1').textContent=marca();
  pidePrecios();
  $('son').setAttribute('aria-pressed',!G.mudo);
  if(PUB)publica();medir();viste();calienta();menu();listo=true;if(PUB&&location.hash.length>3)porAbrir=location.hash.slice(1);if(porAbrir)abreReto(porAbrir);new ResizeObserver(medir).observe(root);setInterval(musica,50);requestAnimationFrame(t=>{antes=t;bucle(t);if(!sinImagen())destapa()});
}
if(PUB)addEventListener('hashchange',()=>{if(location.hash.length>3)window.alReto(location.hash.slice(1))});
window.alComprar=p=>{if(!G.pro){activaPro(p);if(fase==='tienda'&&!abierta)pintaTienda()}};               // la app avisa si una compra termina más tarde
window.alNube=j=>{let n=null;try{n=JSON.parse(j)}catch(e){}if(!n)return;const huella=()=>JSON.stringify([G.partidas,G.dientes,G.mundos,G.tiene,G.abre,G.record,G.racha]),x=huella();cargar(funde({...G},n));if(huella()!==x){guardar();if(fase==='titulo')menu(lugar)}};   // llega la partida de otro iPhone
window.alSalir=()=>pausar();                                // y si entra una llamada o se baja el centro de control
arrancar();
}
