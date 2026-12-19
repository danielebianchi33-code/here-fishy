// Server GBIF simulato per il test di scripts/build-insetti.js (0.26.0). Porta dalla variabile PORT.
const http=require("http");
const rec=(sp,o,lic,extra={})=>Object.assign({species:sp,family:"Baetidae",decimalLatitude:46.336065,decimalLongitude:8.769911,coordinateUncertaintyInMeters:3535,year:2024,month:6,lifeStage:"Juvenile",datasetKey:"ds1",license:lic},extra);
const BY="http://creativecommons.org/licenses/by/4.0/legalcode";
http.createServer((q,r)=>{const u=new URL(q.url,"http://x");let b;
 if(u.pathname==="/occurrence/search"){const t=u.searchParams.get("taxonKey"),off=+u.searchParams.get("offset");
  if(t==="1225")b=off===0?{endOfRecords:false,results:[rec("Baetis rhodani","E",BY),rec("Baetis rhodani","E",BY),rec(null,"E",BY)]}:{endOfRecords:true,results:[rec("Ecdyonurus helveticus","E",BY,{lifeStage:"Adult",coordinateUncertaintyInMeters:null})]};
  else if(t==="787")b={endOfRecords:true,results:[rec("Perla grandis","P","http://creativecommons.org/licenses/by-nd/4.0/legalcode",{datasetKey:"ds2"}),rec("Perla marginata","P","http://creativecommons.org/licenses/by-nc/4.0/legalcode",{datasetKey:"ds4"})]};
  else b={endOfRecords:true,results:[rec("Rhyacophila sp","T","",{datasetKey:"ds3",decimalLatitude:undefined}),rec("Rhyacophila dorsalis","T","http://creativecommons.org/publicdomain/zero/1.0/legalcode",{datasetKey:"ds5",family:"Rhyacophilidae"})]};}
 else if(u.pathname.startsWith("/dataset/")){const k=u.pathname.split("/")[2];b={title:"Titolo "+k,license:k==="ds5"?"http://creativecommons.org/licenses/by-nc/4.0/legalcode":BY,doi:"10.x/"+k};}
 r.setHeader("content-type","application/json");r.end(JSON.stringify(b||{}));}).listen(+process.env.PORT || 4199,()=>console.log("ok"));
