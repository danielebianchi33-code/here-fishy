// Server GBIF simulato (ds2 ha licenza generale CC BY-NC, ma i record usati sono CC BY) per il test di scripts/build-insetti-ch.js (0.86.0): conteggi per specie e mese. Porta dalla variabile PORT.
const http=require("http");const Q=[];
http.createServer((q,r)=>{const u=new URL(q.url,"http://x");let b={};Q.push(q.url);
 if(u.pathname==="/occurrence/search"){const t=u.searchParams.get("taxonKey"),m=+u.searchParams.get("month"),lic=u.searchParams.getAll("license").join(",");
  if(lic!=="CC_BY_4_0"||u.searchParams.get("lifeStage")!=="Adult"||u.searchParams.get("country")!=="CH")b={count:0,facets:[]}; // i dati simulati sono tutti CC BY: con CC0 nessun record
  else if(t==="1225"&&m===5)b={count:5,facets:[{field:"SPECIES_KEY",counts:[{name:"101",count:4},{name:"102",count:1}]},{field:"DATASET_KEY",counts:[{name:"ds1",count:5}]}]};
  else if(t==="1225"&&m===6)b={count:2,facets:[{field:"SPECIES_KEY",counts:[{name:"101",count:2}]},{field:"DATASET_KEY",counts:[{name:"ds1",count:2}]}]};
  else if(t==="1003"&&m===7)b={count:3,facets:[{field:"SPECIES_KEY",counts:[{name:"301",count:3}]},{field:"DATASET_KEY",counts:[{name:"ds2",count:3}]}]};
  else b={count:0,facets:[{field:"SPECIES_KEY",counts:[]},{field:"DATASET_KEY",counts:[]}]};}
 else if(u.pathname.startsWith("/species/")){const k=u.pathname.split("/")[2];b={"101":{species:"Baetis rhodani"},"102":{species:"Ephemera <b>danica</b>"},"301":{species:"Rhyacophila dorsalis"}}[k]||{};}
 else if(u.pathname.startsWith("/dataset/")){const k=u.pathname.split("/")[2];b={title:"Titolo "+k,license:k==="ds2"?"http://creativecommons.org/licenses/by-nc/4.0/legalcode":"http://creativecommons.org/licenses/by/4.0/legalcode",doi:"10.x/"+k};}
 r.setHeader("content-type","application/json");r.end(JSON.stringify(b));}).listen(+process.env.PORT || 4197,()=>console.log("ok"));
