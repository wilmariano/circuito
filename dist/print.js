/* 3MF Core, com uma montagem e materiais básicos. Sem perfil de impressora. */
(function(root){
function make3MF(parts,baseColor,detailColor){
  const enc=root.fflate.strToU8;
  const header='<?xml version="1.0" encoding="UTF-8"?>';
  const types=header+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
    '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>';
  const rels=header+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
    '<Relationship Id="rel0" Target="/3D/3dmodel.model" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
  let model=header+'<model unit="millimeter" xml:lang="pt-BR" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">'+
    '<metadata name="Application">CircuITO</metadata><resources><basematerials id="1">'+
    '<base name="Base" displaycolor="'+baseColor.toUpperCase()+'"/><base name="Detalhes" displaycolor="'+detailColor.toUpperCase()+'"/></basematerials>';
  let assembly='';
  parts.forEach(({name,detail,tris},i)=>{
    const index=new Map(),vertices=[],triangles=[];
    function id(p){
      const xyz=p.map(n=>Math.round(n*1000)/1000),key=xyz.join(',');
      if(index.has(key))return index.get(key);
      index.set(key,index.size);
      vertices.push('<vertex x="'+xyz[0]+'" y="'+xyz[1]+'" z="'+xyz[2]+'"/>');
      return index.get(key);
    }
    for(const t of tris){
      const [a,b,c]=t.map(id);
      triangles.push('<triangle v1="'+a+'" v2="'+b+'" v3="'+c+'"/>');
    }
    model+='<object id="'+(i+2)+'" name="'+name+'" type="model" pid="1" pindex="'+(detail?1:0)+'"><mesh><vertices>'+
      vertices.join('')+'</vertices><triangles>'+triangles.join('')+'</triangles></mesh></object>';
    assembly+='<component objectid="'+(i+2)+'"/>';
  });
  model+='<object id="9" name="CircuITO" type="model"><components>'+assembly+'</components></object></resources><build><item objectid="9"/></build></model>';
  return root.fflate.zipSync({'[Content_Types].xml':enc(types),'_rels/.rels':enc(rels),'3D/3dmodel.model':enc(model)},{level:5});
}
root.make3MF=make3MF;
})(globalThis);
