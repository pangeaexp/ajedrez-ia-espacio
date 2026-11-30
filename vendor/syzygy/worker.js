/* Runs after fathom.js in an isolated classic worker. No network requests. */
let modulePromise=null;
const initialize=async ({tables,manifest})=>{
  const module=await createSyzygyModule();
  module.FS.mkdir('/tables');
  const files=JSON.parse(tables);
  if(Object.keys(files).length!==70 || Object.keys(manifest).length!==70)throw Error('Paquete Syzygy incompleto.');
  for(const [name,entry] of Object.entries(manifest)){
    if(!/^[KQRBNPv]+\.rtb[wz]$/.test(name)||typeof files[name]!=='string')throw Error('Tabla Syzygy inválida.');
    const bytes=Uint8Array.from(atob(files[name]),c=>c.charCodeAt(0));
    if(bytes.length!==entry.bytes)throw Error('Tamaño incorrecto: '+name);
    if(globalThis.crypto?.subtle){
      const digest=await crypto.subtle.digest('SHA-256',bytes);
      const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
      if(hash!==entry.sha256)throw Error('SHA-256 incorrecto: '+name);
    }
    module.FS.writeFile('/tables/'+name,bytes);
  }
  if(!module.ccall('syzygy_init','number',[],[]))throw Error('No se pudieron abrir las tablas de cuatro piezas.');
  return module;
};
self.onmessage=async ({data})=>{
  const {id,type}=data;
  try{
    if(type==='init'){
      modulePromise=initialize(data);
      await modulePromise;
      self.postMessage({id,ready:true});
    }else if(type==='probe'){
      if(!modulePromise)throw Error('Lector sin iniciar.');
      const module=await modulePromise;
      const result=JSON.parse(module.ccall('syzygy_probe','string',['string'],[data.fen]));
      if(!result)throw Error('No se pudo consultar WDL + DTZ para esta posición.');
      self.postMessage({id,result});
    }
  }catch(error){self.postMessage({id,error:String(error?.message||error)});}
};
