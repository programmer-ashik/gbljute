import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { once } from 'node:events';
import express from 'express';

// Serve the built dashboard and the fixture API on one disposable loopback origin.
export async function verifyAdminBrowser({api, token, stage, request, id}) {
  const root=process.env.PHASE1_ADMIN_DIST;
  const origin=express();
  const trace = [];
  origin.use((req,res,next)=>{ res.on('finish',()=>{if(trace.length<60)trace.push(req.method+' '+req.path+' '+res.statusCode);});next(); });
  origin.post('/fixture-progress',express.text(),(req,res)=>{last=String(req.body).slice(0,350);res.sendStatus(204);});
  let last = 'No browser progress';
  origin.use('/api/v1',api);
  origin.use('/assets',express.static(join(root,'assets')));
  const html=await readFile(join(root,'index.html'),'utf8');
  let complete;
  const finished=new Promise(resolve=>{complete=resolve;});
  origin.post('/fixture-complete',(_req,res)=>{res.sendStatus(204);complete();});
  origin.get('/products',(_req,res)=>{
    res.set('Content-Security-Policy',"connect-src 'self'; img-src 'self' data:; font-src 'self' data:");
    const drive = `localStorage.setItem('gbljute_admin_access_token',${JSON.stringify(token)});
      let step=0, ticks=0;
      window.addEventListener('error',e=>fetch('/fixture-progress',{method:'POST',body:'error '+e.message}));

      setInterval(async()=>{
        const row=[...document.querySelectorAll('tbody tr')].find(r=>r.textContent.includes('CASE-1'));
        if(++ticks%20===0) await fetch('/fixture-progress',{method:'POST',body:step+' '+location.pathname+' '+document.body.innerText.slice(-260)});
        if(!row)return;
        if(step===0){const actions=row.querySelector('[aria-haspopup=menu]');if(actions){step++;actions.click();}}
        else if(step===1){const item=[...document.querySelectorAll('[role=menu] button')].find(b=>b.textContent.trim()==='Deactivate');
          if(item){step++;item.click();}}
        else if(step===2 && row.innerText.includes('Inactive')){step++;await fetch('/fixture-complete',{method:'POST'});}
      },150);`;
    res.send(html.replace('<head>','<head><script>'+drive+'</script>'));
  });
  const server=origin.listen(0,'127.0.0.1'); await once(server,'listening');
  const browser=spawn(process.env.PHASE1_CHROME,['--headless','--disable-gpu','--disable-background-networking','--no-first-run',
    '--user-data-dir='+join(stage,'browser'),'--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    'http://127.0.0.1:'+server.address().port+'/products'],{stdio:'ignore'});
  const closed=once(browser,'exit');
  let timeout;
  try {
    await Promise.race([finished,closed.then(([code,signal])=>{throw new Error('Chrome exited before the workflow completed: '+(signal ?? code));}),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(new Error('Dashboard did not confirm the status change: '+last+'; '+trace.join(', '))),25000);})]);
    assert.equal((await request('/catalogue/variants/CASE-1')).status,404);
    assert.equal((await request('/products/'+id,'PATCH',{isActive:true},token)).status,200);
    assert.equal((await request('/catalogue/variants/CASE-1')).status,200);
  } finally {
    clearTimeout(timeout);browser.kill('SIGTERM');await closed;await new Promise(r=>server.close(r));
  }
}
