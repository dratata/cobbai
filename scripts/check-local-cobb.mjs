/** Offline benchmark. Reads a local Spinal-AI2024 directory and its reference text. */
import {chromium} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const [directory,reference,first='16101',count='60',previous,offset='0']=process.argv.slice(2);
if(!directory||!reference)throw new Error('Expected image directory and reference text file');
assert.ok((Number.isSafeInteger(+first)||first==='list')&&Number.isSafeInteger(+count)&&+count>0);
const baseline=new Map();
if(previous){
  for(const line of readFileSync(previous,'utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/)){
    const row=JSON.parse(line);
    if(row.file)baseline.set(row.file,row);
  }
}
assert.ok(Number.isSafeInteger(+offset)&&+offset>=0&&(first==='list'||+offset===0));
const files=first==='list'?[...baseline.keys()].slice(+offset,+offset + +count):
  Array.from({length:+count},(_,i)=>String(+first+i).padStart(6,'0')+'.jpg');
assert.equal(files.length,+count);
assert.ok(files.every(file=>/^\d{6}\.jpg$/.test(file)));
function stats(errors){
  const sorted=errors.map(Math.abs).sort((a,b)=>a-b);
  const n=sorted.length;
  return {measured:n,mae:n?sorted.reduce((a,b)=>a+b,0)/n:null,
    bias:n?errors.reduce((a,b)=>a+b,0)/n:null,
    over:errors.filter(e=>e>0).length,under:errors.filter(e=>e<0).length,
    within2:sorted.filter(e=>e<=2+1e-9).length,
    within5:sorted.filter(e=>e<=5+1e-9).length,p95:sorted[Math.ceil(n*.95)-1]??null,
    worst:sorted.at(-1)??null};
}
const refs=new Map(readFileSync(reference,'utf8').trim().split(/\r?\n/).map(line=>{
  const [name,...angles]=line.split(',');
  return [name,Math.max(...angles.map(Number))];
}));
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage();
  const origin='http://127.0.0.1:5175';
  const blocked=[];
  await page.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin===origin&&req.method()==='GET'&&!url.pathname.startsWith('/api/'))return route.continue();
    blocked.push(url.pathname);
    return route.abort();
  });
  await page.goto(origin);
  await page.getByRole('button',{name:/Tıp Hekimi/}).click();
  page.on('dialog',d=>d.accept());
  const errors=[],old=[],pairedOld=[],pairedNew=[],states={};
  let crossings=0,previousCrossings=0;
  for(const [i,file] of files.entries()){
    const target=refs.get(file);
    if(!Number.isFinite(target))throw new Error('No reference for '+file);
    if(i)await page.getByRole('button',{name:'Yeni hasta'}).click();
    const start=Date.now();
    await page.locator('#xray-upload').setInputFiles(join(directory,file));
    const panel=page.locator('.local-cobb:not([data-state="running"])');
    await panel.waitFor({timeout:70000});
    const state=await panel.getAttribute('data-state');
    assert.ok(['ready','weak','quality','geometry','unstable'].includes(state),'Unexpected model status '+state);
    states[state]=(states[state]??0)+1;
    const angle=state==='ready'?parseFloat(await panel.locator('output').innerText()):null;
    if(angle!==null){
      assert.ok(Number.isFinite(angle)&&angle>=0&&angle<=90);
      errors.push(angle-target);
      if((angle<=25)!==(target<=25))crossings++;
    }else{
      assert.equal(await panel.locator('output').count(),0);
      assert.equal(await page.locator('#overlay-canvas').count(),0);
    }
    if(previous){
      const row=baseline.get(file);
      assert.equal(row?.target,target,'Mismatched reference '+file);
      if(row.angle!==null){
        assert.ok(Number.isFinite(row.angle));
        old.push(row.angle-target);
        if((row.angle<=25)!==(target<=25))previousCrossings++;
        if(angle!==null){
          pairedOld.push(row.angle-target);
          pairedNew.push(angle-target);
        }
      }
    }
    console.log(JSON.stringify({file,target,state,angle,ms:Date.now()-start}));
    if(angle!==null&&errors.length===1){
      const alert=panel.getByRole('alert');
      const warning=await alert.count()?await alert.textContent():null;
      assert.equal(await panel.locator('figure svg line').count(),4);
      await panel.getByRole('button',{name:'Çizgileri gizle'}).click();
      assert.equal(await panel.locator('figure svg line').count(),0);
      await panel.getByRole('button',{name:'Çizgileri göster'}).click();
      assert.equal(parseFloat(await panel.locator('output').innerText()),angle);
      const upper=panel.locator('select').first();
      const original=await upper.inputValue();
      const nearby=panel.locator('.level-check');
      if(await nearby.count()){
        await nearby.locator('summary').click();
        const option=nearby.locator('button').first();
        const expected=await option.locator('bdi').first().innerText();
        await option.click();
        assert.equal(await panel.locator('output').innerText(),expected);
        await panel.getByRole('button',{name:'Otomatik seçime dön'}).click();
        assert.equal(parseFloat(await panel.locator('output').innerText()),angle);
      }
      const next=String(Number(original)+1);
      await upper.selectOption(next);
      assert.equal(await upper.inputValue(),next);
      assert.equal(await panel.locator('dd').count(),1);
      await panel.getByRole('button',{name:'Otomatik seçime dön'}).click();
      assert.equal(await upper.inputValue(),original);
      assert.equal(parseFloat(await panel.locator('output').innerText()),angle);
      await panel.getByRole('button',{name:'Noktaları kontrol et ve düzenle'}).click();
      const reading=await page.locator('.manual-toolbar strong').innerText();
      assert.ok(reading.includes(angle+'°'));
      await page.getByRole('button',{name:'Manuel raporu aç'}).click();
      const report=page.getByRole('dialog');
      assert.match(await report.innerText(),/Yerel model destekli/);
      if(warning)assert.ok((await report.innerText()).includes(warning),'Missing local warning in report');
      await report.getByRole('button',{name:'✕'}).click();
      await page.getByRole('button',{name:'Manuel ölçümü kapat'}).click();
    }
  }
  console.log(JSON.stringify({count:Number(count),...stats(errors),crossings25:crossings,states,blocked:blocked.length,
    ...(previous?{baseline:{...stats(old),crossings25:previousCrossings},paired:{baseline:stats(pairedOld),current:stats(pairedNew)}}:{})}));
  if(blocked.length||!errors.length)process.exitCode=1;
}finally{
  await browser.close();
}
