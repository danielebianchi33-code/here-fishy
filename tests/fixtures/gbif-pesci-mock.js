// Server GBIF simulato per il test di scripts/build-pesci.js (0.63.0). Porta dalla variabile PORT.
// NOMI=sbagliati simula una chiave d'ordine che non corrisponde più al nome atteso.
const http=require("http");
const ORD={1153:"Cypriniformes",1313:"Salmoniformes",587:"Perciformes",590:"Scorpaeniformes",495:"Anguilliformes",708:"Siluriformes",549:"Gadiformes",538:"Clupeiformes",771:"Petromyzontiformes",548:"Esociformes",1103:"Acipenseriformes",550:"Gasterosteiformes"};
const rec=(sp,lic,extra={})=>Object.assign({species:sp,family:"Salmonidae",decimalLatitude:46.336065,decimalLongitude:8.769911,coordinateUncertaintyInMeters:3535,year:2024,month:6,datasetKey:"ds1",license:lic},extra);
const BY="http://creativecommons.org/licenses/by/4.0/legalcode";
http.createServer((q,r)=>{const u=new URL(q.url,"http://x");let b;
 if(u.pathname==="/occurrence/search"){const t=u.searchParams.get("orderKey"),off=+u.searchParams.get("offset");
  if(t==="1313")b=off===0?{count:4,endOfRecords:false,results:[rec("Salmo trutta",BY),rec("Salmo trutta",BY),rec(null,BY)]}:{count:4,endOfRecords:true,results:[rec("Thymallus thymallus",BY,{coordinateUncertaintyInMeters:null,family:"Salmonidae"})]};
  else if(t==="548")b={count:2,endOfRecords:true,results:[rec("Esox cisalpinus","http://creativecommons.org/licenses/by-nd/4.0/legalcode",{datasetKey:"ds2",family:"Esocidae"}),rec("Esox lucius","http://creativecommons.org/licenses/by-nc/4.0/legalcode",{datasetKey:"ds4",family:"Esocidae"})]};
  else if(t==="587")b={count:2,endOfRecords:true,results:[rec("Perca fluviatilis","",{datasetKey:"ds3",decimalLatitude:undefined}),rec("Perca fluviatilis","http://creativecommons.org/publicdomain/zero/1.0/legalcode",{datasetKey:"ds5",family:"Percidae"})]};
  else b={count:0,endOfRecords:true,results:[]};}
 else if(u.pathname.startsWith("/species/")){const k=u.pathname.split("/")[2];b={key:+k,canonicalName:process.env.NOMI==="sbagliati"&&k==="590"?"Gaviiformes":ORD[k]};}
 else if(u.pathname.startsWith("/dataset/")){const k=u.pathname.split("/")[2];b={title:"Titolo "+k,license:k==="ds5"?"http://creativecommons.org/licenses/by-nc/4.0/legalcode":BY,doi:"10.x/"+k};}
 r.setHeader("content-type","application/json");r.end(JSON.stringify(b||{}));}).listen(+process.env.PORT || 4198,()=>console.log("ok"));
