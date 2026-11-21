import worker from '../worker/index.js';
export default async function handler(req,res){
 try{
  const origin='https://'+req.headers.host;
  const response=await worker.fetch(new Request(new URL(req.url,origin),{method:req.method,headers:req.headers}),process.env);
  res.writeHead(response.status,Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.statusCode=500;res.end('Internal server error');}
}
