import http from 'node:http'
import net from 'node:net'

const port=Number(process.env.PORT||27010)
const gamePort=Number(process.env.GAME_PORT||8787)
const contentPort=Number(process.env.CONTENT_PORT||0)
const key=process.env.KEY||''
if(!/^[A-Za-z0-9_-]{16,}$/.test(key))throw new Error('KEY must be at least 16 URL-safe characters')
const prefix=`/s/${key}`
const local='127.0.0.1'

function fail(res,status=502){
 if(res.headersSent)return res.destroy()
 res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8'})
 res.end(status===404?'Not found':'Service temporarily unavailable')
}

const server=http.createServer((req,res)=>{
 if(req.method!=='GET'&&req.method!=='HEAD')return fail(res,405)
 const path=(req.url||'/').split('?')[0]
 if(path===prefix){
  res.writeHead(302,{Location:prefix+'/'})
  return res.end()
 }
 const isGame=path.startsWith(prefix+'/')
 if(!isGame&&!contentPort)return fail(res,404)
 const upstreamPort=isGame?gamePort:contentPort
 const upstreamPath=isGame?req.url.slice(prefix.length):req.url
 const headers={...req.headers,host:`${local}:${upstreamPort}`,connection:'close'}
 delete headers['accept-encoding']
 if(isGame)headers['x-forwarded-for']=String(req.socket.remoteAddress||'')
 const upstream=http.request({host:local,port:upstreamPort,method:req.method,path:upstreamPath,headers},reply=>{
  res.writeHead(reply.statusCode||502,reply.headers)
  reply.pipe(res)
 })
 upstream.on('error',()=>fail(res))
 res.on('close',()=>upstream.destroy())
 upstream.end()
})

server.on('upgrade',(req,socket,head)=>{
 const path=(req.url||'').split('?')[0]
 if(path!==`${prefix}/play`){
  socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n')
  return
 }
 const upstream=net.connect(gamePort,local,()=>{
  let handshake=`${req.method} ${req.url.slice(prefix.length)} HTTP/${req.httpVersion}\r\n`
  for(let i=0;i<req.rawHeaders.length;i+=2)handshake+=`${req.rawHeaders[i]}: ${req.rawHeaders[i+1]}\r\n`
  upstream.write(handshake+'\r\n')
  if(head.length)upstream.write(head)
  upstream.pipe(socket);socket.pipe(upstream)
 })
 upstream.on('error',()=>socket.destroy())
 socket.on('error',()=>upstream.destroy())
})

server.listen(port,'0.0.0.0',()=>{
 console.log(`Gateway listening on 0.0.0.0:${port}`)
 console.log(`Game path: ${prefix}/`)
 if(contentPort)console.log(`Fallback site on 127.0.0.1:${contentPort}`)
})
