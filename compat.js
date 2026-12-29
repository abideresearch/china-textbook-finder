// Shared by PDF.js and its worker on mobile WebViews predating ES2024.
if (!Promise.withResolvers) Object.defineProperty(Promise,'withResolvers',{configurable:true,writable:true,value:function(){
  let resolve,reject;
  const promise=new this((ok,err)=>{resolve=ok;reject=err});
  return {promise,resolve,reject};
}});
