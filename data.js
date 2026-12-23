/* Разбор прайса: из диапазонов таблицы цен — список юнитов по объектам и справочник условий.
   Логика разбора совпадает с основным расчётом цен, чтобы цены и доли сходились один в один. */
(function(){
const NAME={aqua:"Aqua",fc:"Family Club",villas:"Villas",riviera:"Riviera",sky:"Sky Castle",gl:"Grand Life"};
const toNum=v=>{const n=parseFloat(String(v??"").replace(/[^\d,.-]/g,"").replace(",","."));return isFinite(n)?n:0};
const pad2=v=>String(v).padStart(2,"0");
const LAT2CYR={c:"с",o:"о",e:"е",p:"р",a:"а",x:"х",C:"С",O:"О",E:"Е",P:"Р",A:"А",X:"Х",B:"В",M:"М",H:"Н",K:"К",T:"Т"};
const norm=s=>String(s||"").replace(/[coepaxCOEPAXBMHKT]/g,c=>LAT2CYR[c]).trim().toLowerCase();
const isFree=s=>{const n=norm(s);return n.startsWith("свободно")||n.startsWith("бесплатная бронь")};
const isRes=s=>norm(s).startsWith("резерв");
const natural=(x,y)=>x.id.localeCompare(y.id,"ru",{numeric:true});
const firstBlock=rows=>{const out=[];for(const r of rows){if(!String(r[0]||"").trim()){if(out.length)break;continue}out.push(r)}return out};

function ranges(month){return{q2:"'Справочник'!Q2",prices:"'Цены'!A2:BO3000",aqua:`'src_Aqua ${month}'!C2:AE1500`,fc:`'src_Family_Club ${month}'!C2:AE1500`,
 villas:"'src_Villas'!A4:D300",sky:"'src_Sky_Castle'!B4:D400",riv:"'src_Riviera'!A4:G300",gl:`'src_GL ${month}'!A6:AE800`,dir:"'Справочник'!B2:H60"}}
function monthOf(q2rows){const m=String(((q2rows||[])[0]||[])[0]||"").match(/(\d{2})\.(\d{4})$/);return m?`${m[1]}.${m[2]}`:""}

/* R — объект {ключ: строки} по ключам из ranges() */
function parse(R){
 const P={},S={},CNT={},KEY=/^[^|]+\|[^|]+\|\d+$/;
 (R.prices||[]).forEach(r=>{for(let c=0;c<r.length;c++){const k=String(r[c]||"").trim();if(!KEY.test(k))continue;
  CNT[c+"#"+k]=(CNT[c+"#"+k]||0)+1;const[o,u,sh]=k.split("|"),id=o+"|"+u,nx=r[c+1];
  if(/[а-яa-z]/i.test(String(nx||""))&&!/\d{3}/.test(String(nx))){if(!S[id])S[id]=nx;continue}
  const pr=toNum(nx);if(pr>0){P[id]=P[id]||{};if(!P[id][sh])P[id][sh]={price:pr,final:toNum(r[c+2]),count:0}}}});
 Object.entries(CNT).forEach(([ck,n])=>{const k=ck.slice(ck.indexOf("#")+1),[o,u,sh]=k.split("|"),id=o+"|"+u;if(P[id]&&P[id][sh])P[id][sh].count=Math.max(P[id][sh].count||0,n)});
 const M8={"125":1,"250":2,"500":4};
 Object.values(P).forEach(v=>{const base=["125","250","500"].map(k=>v[k]&&{p:v[k].price/M8[k],f:(v[k].final||0)/M8[k]}).find(Boolean);if(!base)return;
  const free8=["125","250","500"].reduce((a,k)=>a+(v[k]?(v[k].count||1)*M8[k]:0),0),min8=Math.min(...["125","250","500"].filter(k=>v[k]).map(k=>M8[k]));
  ["125","250","500"].forEach(k=>{if(!v[k]&&M8[k]>min8&&free8>=M8[k])v[k]={price:Math.round(base.p)*M8[k],final:base.f?Math.round(base.f)*M8[k]:0,count:0,derived:true}})});
 const DIR={};(R.dir||[]).forEach(r=>{const prod=String(r[0]||"").trim(),sh={"100":"1000","50":"500","25":"250","12.5":"125"}[String(parseFloat(String(r[1]||"").replace(",",".")))];
  if(prod&&sh)DIR[prod.toLowerCase()+"|"+sh]={gd:toNum(r[2]),rci:String(r[3]||"").trim()===""?0:toNum(r[3]),itc:String(r[4]||"").trim()===""?0:toNum(r[4]),months:toNum(r[5])}});
 const mk=(obj,id,o)=>{const pk=NAME[obj]+"|"+id,pp=P[pk]||{},full=pp["1000"]||{},st=o.status||S[pk]||"";
  return Object.assign({id,final:full.final||0,shares:pp},o,{price:full.price||o.price||0,status:st,free:isFree(st),res:isRes(st)})};
 const has=u=>u.price>0||Object.keys(u.shares||{}).some(k=>k!=="1000"&&u.shares[k].price>0);
 const src=(rows,obj,idOf)=>(rows||[]).filter(r=>r[0]).map(r=>mk(obj,idOf(r),{cat:r[5]||"",area:toNum(r[11]),price:toNum(r[15]),status:r[19]||""})).filter(has);
 const U={
  aqua:src(R.aqua,"aqua",r=>String(r[1])+pad2(r[0])),
  fc:src(R.fc,"fc",r=>String(r[0])+String(r[2]||"")),
  villas:firstBlock(R.villas||[]).filter(r=>/^\d+$/.test(String(r[0]||"").trim())).map(r=>mk("villas",String(r[0]).trim(),{cat:"Вилла",area:toNum(r[2]),status:r[1]||""})).filter(has),
  riviera:(R.riv||[]).filter(r=>/^\d+$/.test(String(r[0]||"").trim())).map(r=>mk("riviera",String(r[0]).trim(),{cat:"Таунхаус",area:toNum(r[3]),status:r[1]||""})).filter(has),
  sky:(R.sky||[]).filter(r=>/^\d+$/.test(String(r[0]||"").trim())).map(r=>mk("sky",String(r[0]).trim(),{cat:r[1]||"",area:toNum(r[2])})).filter(has)
 };
 if(!U.sky.some(u=>u.status))U.sky.forEach(u=>{u.free=true});
 const LAT=v=>String(v||"").trim().toUpperCase().replace(/А/g,"A").replace(/[БВ]/g,"B");
 U.gl=(R.gl||[]).filter(r=>/^\d+$/.test(String(r[2]||"").trim())).map(r=>{const id=String(r[2]).trim()+LAT(r[4]);
  return mk("gl",id,{cat:r[7]||"",area:toNum(r[13]),block:LAT(r[4]),room:String(r[2]||"").trim(),floor:String(r[3]||"").trim(),price:toNum(r[16]),status:r[21]||""})}).filter(has);
 for(const[obj,name]of Object.entries(NAME)){
  Object.keys(P).filter(k=>k.startsWith(name+"|")&&Object.keys(P[k]).some(sh=>sh!=="1000")).forEach(k=>{const id=k.slice(name.length+1);
   if(!U[obj].some(u=>u.id===id))U[obj].push({id,cat:"",area:0,price:(P[k]["1000"]||{}).price||0,final:(P[k]["1000"]||{}).final||0,shares:P[k],status:"только части",free:true,res:false,partsOnly:true})});
  const seen=new Set();U[obj]=U[obj].filter(u=>!seen.has(u.id)&&seen.add(u.id)).sort(natural);
 }
 // свободные части: у юнита, проданного целиком не полностью, свободны доли
 for(const obj in U)U[obj].forEach(u=>{u.sharesFree=Object.keys(u.shares||{}).filter(k=>k!=="1000"&&u.shares[k].price>0);if(u.sharesFree.length)u.free=true});
 return{UNITS:U,DIR};
}
window.PRICE={ranges,monthOf,parse,NAME};
})();
