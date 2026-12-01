// TEST BACKEND ONLY. Uses fake data and resets when restarted.
// Run with: node test1.cjs
const http = require('node:http');
const { randomUUID } = require('node:crypto');
const users = [{id:1,name:'Manager',username:'manager',password:'Manager123!',role:'manager'},{id:2,name:'Alex',username:'alex',password:'Driver123!',role:'driver'},{id:3,name:'Jordan',username:'jordan',password:'Driver123!',role:'driver'}];
const customers = [{id:1,name:'Sample Store',address:'100 Main Street'}];
const date = new Date().toLocaleDateString('en-CA');
const stops = [{id:1,customer:1,customerName:'Sample Store',address:'100 Main Street',description:'Office supplies',date,driver:2,driverName:'Alex',token:'TEST-001',status:'Pending'}];
const returns = [];
const sessions = new Map();
const nextId = list => Math.max(0,...list.map(x=>x.id))+1;
const server = http.createServer(async (req,res)=>{
  // Send an answer back to the frontend in JSON format.
  function send(data,status=200){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));}
  try {
    const path = new URL(req.url,'http://localhost').pathname;
    const method = req.method;
    let raw='';
    for await(const chunk of req){raw+=chunk;if(raw.length>8*1024*1024)return send({error:'Request too large'},413);}
    const body=raw?JSON.parse(raw):{};
    if(path==='/api/health')return send({message:'Test backend is running'});
    // Check the fake login accounts.
    if(path==='/api/login'&&method==='POST'){
      const user=users.find(u=>u.username===body.username&&u.password===body.password);
      if(!user)return send({error:'Invalid login'},401);
      const token=randomUUID();sessions.set(token,user);
      return send({token,name:user.name,role:user.role});
    }
    const user=sessions.get((req.headers.authorization||'').replace(/^Bearer /,''));
    if(!user)return send({error:'Please log in'},401);
    const manager=user.role==='manager';
    const visible=stops.filter(s=>manager||s.driver===user.id);
    // Give the frontend lists to display.
    if(method==='GET'){
      if(path==='/api/stops')return send(visible.map(({photo,...s})=>s));
      if(path==='/api/returns')return send(returns.filter(r=>visible.some(s=>s.id===r.stop)));
      if(manager&&path==='/api/users')return send(users.map(({password,...u})=>u));
      if(manager&&path==='/api/customers')return send(customers);
      const match=path.match(/^\/api\/stops\/(\d+)\/photo$/);
      if(manager&&match)return send({photo:stops.find(s=>s.id===Number(match[1]))?.photo||null});
    }
    // Add sample information to the lists. Nothing is saved to a database.
    if(manager&&method==='POST'){
      if(path==='/api/customers'&&body.name&&body.address){customers.push({id:nextId(customers),name:body.name,address:body.address});return send({ok:true});}
      if(path==='/api/users'&&body.name&&body.username&&body.password&&['manager','driver'].includes(body.role)){
        if(users.some(u=>u.username===body.username))return send({error:'Username already exists'},409);
        users.push({id:nextId(users),name:body.name,username:body.username,password:body.password,role:body.role});return send({ok:true});}
      if(path==='/api/stops'){
        const c=customers.find(c=>c.id===Number(body.customer));const d=users.find(u=>u.id===Number(body.driver)&&u.role==='driver');
        if(!c||!d||!body.description||!body.date)return send({error:'Complete all delivery fields'},400);
        stops.push({id:nextId(stops),customer:c.id,customerName:c.name,address:c.address,driver:d.id,driverName:d.name,description:body.description,date:body.date,token:randomUUID(),status:'Pending'});return send({ok:true});}
    }
    // Let drivers update their own sample deliveries.
    const match=path.match(/^\/api\/stops\/(\d+)\/status$/);
    if(!manager&&method==='POST'&&match){
      const s=visible.find(s=>s.id===Number(match[1]));if(!s)return send({error:'Stop not found'},404);
      if(s.status==='Delivered'||!['Delivered','Partial','Missed'].includes(body.status))return send({error:'Invalid status'},400);
      if(body.status==='Delivered'&&(body.token!==s.token||!body.photo||!body.signature))return send({error:'Correct token, photo and signature required'},400);
      if(body.status!=='Delivered'&&!body.reason)return send({error:'Reason required'},400);
      Object.assign(s,{status:body.status,reason:body.reason||null,photo:body.photo||null,signature:body.signature||null,completed:body.status==='Delivered'?new Date().toISOString():null});return send({ok:true});
    }
    if(!manager&&method==='POST'&&path==='/api/returns'){
      const s=visible.find(s=>s.id===Number(body.stop));const quantity=Number(body.quantity);
      if(!s||!body.item||!body.reason||!Number.isInteger(quantity)||quantity<1)return send({error:'Invalid return'},400);
      returns.push({id:nextId(returns),stop:s.id,customerName:s.customerName,item:body.item,quantity,reason:body.reason,status:'Pending'});return send({ok:true});
    }
    const review=path.match(/^\/api\/returns\/(\d+)$/);
    if(manager&&method==='PATCH'&&review){const r=returns.find(r=>r.id===Number(review[1]));if(!r||r.status!=='Pending'||!['Approved','Rejected'].includes(body.status))return send({error:'Invalid return decision'},400);r.status=body.status;return send({ok:true});}
    return send({error:'Test route unavailable or access denied'},400);
  }catch(e){return send({error:'Test request could not be processed'},400);}
});
// Only allow connections from this computer.
server.listen(3001,'localhost',()=>console.log('TEST backend running at http://localhost:3001'));
