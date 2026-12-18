import { test,expect,type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function drawCurve(page:Page,coordinates:number[][]=[[.25,.2],[.75,.275],[.25,.725],[.75,.875]]){
  await expect(page.locator('.manual-loading')).toHaveCount(0);
  const canvas=page.locator('.manual-workbench canvas');await canvas.scrollIntoViewIfNeeded();
  for(const [x,y] of coordinates){
    const box=(await canvas.boundingBox())!;
    const zoom=Math.min(box.width/100,box.height/200)*.88;
    await canvas.click({position:{x:box.width/2+(x-.5)*100*zoom,y:box.height/2+(y-.5)*200*zoom}});
  }
}

async function beginManual(page:Page) {
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:/Tıp Hekimi/}).click();
  const png=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=100;c.height=200;
    const ctx=c.getContext('2d')!;ctx.fillStyle='#888';ctx.fillRect(0,0,100,200);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.locator('#xray-upload').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await page.getByRole('button',{name:'Manuel Cobb ölçümü',exact:true}).click();
  await expect(page.locator('.manual-workbench canvas')).toBeVisible();
  await expect(page.locator('.manual-loading')).toHaveCount(0);
  const canvas=page.locator('.manual-workbench canvas');
  await canvas.scrollIntoViewIfNeeded();
  await drawCurve(page);
  await expect(page.getByRole('heading',{name:'Manuel ölçüm sonucu'})).toBeVisible();
  return canvas;
}

test('projects retain named curves and image controls; rejected and replaced imports preserve the correct workspace',async({page},info)=>{
  const requests:string[]=[];page.on('request',request=>{if(request.url().includes('/api/'))requests.push(request.url());});
  await beginManual(page);
  const reading=page.locator('.manual-toolbar strong'),firstAngle=await reading.innerText();
  await page.getByLabel('Ölçüm adı / vertebra seviyeleri',{exact:true}).fill('T5–T12');
  await page.getByLabel('Ölçüm adı / vertebra seviyeleri',{exact:true}).press('Tab');
  await page.getByLabel('Hasta kodu',{exact:true}).fill('P-PROJECT');
  await page.getByLabel('Çekim tarihi',{exact:true}).fill('2026-01-04');
  await page.getByRole('button',{name:'Negatif görünüm',exact:true}).click();
  await page.getByRole('button',{name:'Büyüteç 2×',exact:true}).click();
  await expect(reading).toHaveText(firstAngle);
  await page.getByRole('button',{name:'Tam ekran',exact:true}).click();
  await page.getByRole('button',{name:'Yeni Cobb ölçümü',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Manual Cobb'})).toBeVisible();
  await page.keyboard.press('Escape');
  await drawCurve(page,[[.2,.2],[.8,.2],[.2,.8],[.8,.8]]);
  await expect(reading).toHaveText('Cobb 0°');
  await page.getByLabel('Ölçüm adı / vertebra seviyeleri',{exact:true}).fill('L1–L5');
  await page.getByLabel('Ölçüm adı / vertebra seviyeleri',{exact:true}).press('Tab');
  await page.getByRole('button',{name:'Yeni Cobb ölçümü',exact:true}).click();
  await drawCurve(page,[[.25,.3],[.75,.4]]);
  const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Projeyi indir',exact:true}).click();
  const download=await pending,content=await readFile((await download.path())!);
  const saved=JSON.parse(content.toString());expect(saved.workspace.measurements).toHaveLength(3);
  expect(saved.workspace.measurements[2].points).toHaveLength(2);expect(saved.adjustments.inverted).toBe(true);
  expect(saved.patient.code).toBe('P-PROJECT');
  const archive=page.getByRole('region',{name:'Hasta bazlı ölçüm arşivi'});
  await archive.getByRole('combobox',{name:'Grafi görünümü',exact:true}).selectOption('PA');
  await archive.getByRole('button',{name:'Ölçümü kaydet',exact:true}).click();
  await expect(archive.getByRole('status')).toHaveText('Ölçüm kaydedildi.');
  await expect(archive.locator('tbody')).toContainText('T5–T12');await expect(archive.locator('tbody')).toContainText('L1–L5');
  await page.locator('#measurement-project-input').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await expect(page.getByRole('alert')).toContainText('Açık çalışma korunmuştur');
  await expect(page.getByLabel('Hasta kodu',{exact:true})).toHaveValue('P-PROJECT');
  const firstId=saved.workspace.measurements[0].id;
  await page.getByLabel('Etkin ölçüm',{exact:true}).selectOption(firstId);await expect(reading).toHaveText(firstAngle);
  const replacement=structuredClone(saved);replacement.workspace.activeId=firstId;
  replacement.workspace.measurements[0].points=[{x:20,y:30},{x:80,y:30},{x:20,y:150},{x:80,y:150}];
  replacement.workspace.measurements[0].label='Imported zero';
  page.once('dialog',dialog=>dialog.dismiss());
  await page.locator('#measurement-project-input').setInputFiles({name:'cancel.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(replacement))});
  await expect(page.getByRole('button',{name:'Proje aç',exact:true})).toBeEnabled();await expect(reading).toHaveText(firstAngle);
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#measurement-project-input').setInputFiles({name:'replacement.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(replacement))});
  await expect(page.getByLabel('Ölçüm adı / vertebra seviyeleri',{exact:true})).toHaveValue('Imported zero');
  await expect(reading).toHaveText('Cobb 0°');
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Yeni hasta',exact:true}).click();
  await page.locator('#measurement-project-input').setInputFiles({name:'resume.json',mimeType:'application/json',buffer:content});
  await expect(page.getByLabel('Etkin ölçüm',{exact:true})).toHaveValue(saved.workspace.activeId);
  await page.getByLabel('Etkin ölçüm',{exact:true}).selectOption(firstId);await expect(reading).toHaveText(firstAngle);
  await expect(page.getByRole('button',{name:'Negatif görünüm',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByLabel('Çekim tarihi',{exact:true})).toHaveValue('2026-01-04');
  await page.getByRole('button',{name:'Manuel ölçümü kapat',exact:true}).click();
  await page.getByRole('button',{name:'Manuel Cobb ölçümü',exact:true}).click();await expect(reading).toHaveText(firstAngle);
  await page.getByRole('button',{name:'Tam ekran',exact:true}).click();
  await page.screenshot({path:`test-results/project-resume-${info.project.name}.png`});
  expect(requests).toEqual([]);
});

test('manual report exports real PDF with measured image, escaped names and completed measurements only',async({page},info)=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await beginManual(page);
  await page.getByLabel('Ölçüm adı / vertebra seviyeleri',{exact:true}).fill('<img src=x onerror=alert(1)>');
  await page.getByLabel('Ölçüm adı / vertebra seviyeleri',{exact:true}).press('Tab');
  await page.getByLabel('Hasta kodu',{exact:true}).fill('PDF-001');
  await page.getByRole('button',{name:'Yeni Cobb ölçümü',exact:true}).click();await drawCurve(page,[[.25,.3]]);
  await page.getByRole('button',{name:'Manuel raporu aç',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Manuel Cobb ölçüm raporu'});await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('AI analizi kullanılmamıştır.');await expect(dialog).toContainText('PDF-001');
  await expect(dialog).toContainText('<img src=x onerror=alert(1)>');await expect(dialog).not.toContainText('Cobb 2');
  await expect(dialog.locator('img')).toHaveCount(1);await expect(dialog.getByAltText('Ölçümlü görüntü')).toBeVisible();
  for(let i=0;i<8;i++){await page.keyboard.press('Tab');expect(await dialog.evaluate(root=>root.contains(document.activeElement))).toBe(true);}
  const pending=page.waitForEvent('download');await dialog.getByRole('button',{name:'PDF İndir'}).click();
  const download=await pending,data=await readFile((await download.path())!);expect(data.subarray(0,4).toString()).toBe('%PDF');
  await page.screenshot({path:`test-results/manual-report-${info.project.name}.png`});
  await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('hidden drawings are read-only and failed or cancelled replacement retains the study',async({page})=>{
  const canvas=await beginManual(page);
  const layer=page.getByLabel('Çizimler',{exact:true});
  const original=await page.locator('.manual-toolbar strong').innerText();
  await layer.selectOption('hidden');
  await canvas.click();
  await page.keyboard.press('r');
  await expect(page.getByRole('button',{name:/Sıfırla.*\(R\)/})).toBeDisabled();
  await layer.selectOption('all');
  await expect(page.locator('.manual-toolbar strong')).toHaveText(original);
  await page.getByRole('button',{name:'Yeni Cobb ölçümü'}).click();
  await expect(layer).toHaveValue('all');
  await expect(page.locator('.manual-loading')).toHaveCount(0);
  const hasGold=()=>canvas.evaluate(c=>{
    const ctx=(c as HTMLCanvasElement).getContext('2d')!;
    const pixels=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data;
    return pixels.some((v,i)=>i%4===0&&v>230&&pixels[i+1]>160&&pixels[i+2]<120);
  });
  await expect.poll(hasGold).toBe(true);
  await layer.selectOption('hidden');
  await expect.poll(hasGold).toBe(false);
  await layer.selectOption('active');
  await page.getByRole('button',{name:'Ölçümü kaldır'}).click();
  await page.getByRole('button',{name:'Manuel ölçümü kapat'}).click();
  const chooser=page.waitForEvent('filechooser');
  await page.getByRole('button',{name:/Değiştir/}).first().click();
  await (await chooser).setFiles({name:'bad.png',mimeType:'image/png',buffer:Buffer.from('broken')});
  await expect(page.getByRole('alert')).toBeVisible();
  const png=await page.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1]);
  const dialog=page.waitForEvent('dialog');
  await page.locator('#xray-upload').setInputFiles({name:'other.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await (await dialog).dismiss();
  await expect(page.locator('.image-summary')).toContainText('synthetic.png');
  await page.getByRole('button',{name:'Manuel Cobb ölçümü',exact:true}).click();
  await expect(page.locator('.manual-toolbar strong')).toHaveText(original);
});

test('manual editing supports undo, redo, dragging, PNG and keyboard-safe full screen',async({page},info)=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  const canvas=await beginManual(page);
  const reading=page.locator('.manual-toolbar strong');
  const original=await reading.innerText();
  await page.getByRole('button',{name:'Geri al',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Manuel ölçüm sonucu'})).toHaveCount(0);
  await page.getByRole('button',{name:'İleri al',exact:true}).click();
  await expect(reading).toHaveText(original);
  await canvas.scrollIntoViewIfNeeded();
  const box=(await canvas.boundingBox())!;
  const zoom=Math.min(box.width/100,box.height/200)*.88;
  const first={x:box.x+box.width/2-25*zoom,y:box.y+box.height/2-60*zoom};
  await page.mouse.move(first.x,first.y);await page.mouse.down();await page.mouse.move(first.x,first.y-15,{steps:5});await page.mouse.up();
  await expect(reading).not.toHaveText(original);
  await page.getByRole('button',{name:'Geri al',exact:true}).click();await expect(reading).toHaveText(original);
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'Ölçümlü PNG indir'}).click();
  const download=await downloadPromise;expect(download.suggestedFilename()).toBe('cobbai-manual.png');
  const data=await readFile((await download.path())!);expect(data.subarray(1,4).toString()).toBe('PNG');
  await page.getByRole('button',{name:'Tam ekran',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Manual Cobb'});await expect(dialog).toBeVisible();
  for(let i=0;i<25;i++){
    await page.keyboard.press('Tab');expect(await dialog.evaluate(root=>root.contains(document.activeElement))).toBe(true);
  }
  await page.locator('.manual-coordinates summary').click();
  await page.getByRole('spinbutton',{name:'Üst sol X %',exact:true}).fill('25.5');
  await page.getByRole('spinbutton',{name:'Üst sol X %',exact:true}).press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Tam ekran',exact:true})).toBeFocused();
  await page.getByRole('button',{name:'Tam ekran',exact:true}).click();
  await page.screenshot({path:`test-results/manual-workbench-${info.project.name}.png`});
  expect(errors).toEqual([]);
});

test('patient archive saves, compares, backs up and restores without duplicating records',async({page},info)=>{
  await beginManual(page);
  await page.getByLabel('Hasta kodu',{exact:true}).fill('P-001');
  await page.getByLabel('Çekim tarihi',{exact:true}).fill('2026-01-01');
  const archive=page.getByRole('region',{name:'Hasta bazlı ölçüm arşivi'});
  await archive.getByRole('combobox',{name:'Grafi görünümü',exact:true}).selectOption('PA');
  await archive.getByLabel('Ölçüm etiketi / vertebra seviyeleri',{exact:true}).fill('Cobb T5–T12');
  await archive.getByLabel('İnceleme notu',{exact:true}).fill('Türkçe العربية');
  await archive.getByRole('button',{name:'Ölçümü kaydet',exact:true}).click();
  await expect(archive.getByRole('status')).toHaveText('Ölçüm kaydedildi.');
  await expect(archive.getByRole('button',{name:'Ölçümü kaydet',exact:true})).toBeDisabled();
  await page.getByLabel('Çekim tarihi',{exact:true}).fill('2026-02-01');
  await archive.getByRole('button',{name:'Ölçümü kaydet',exact:true}).click();
  await expect(archive.locator('tbody tr')).toHaveCount(2);
  await page.getByLabel('Hasta kodu',{exact:true}).fill('P-002');
  await archive.getByRole('button',{name:'Ölçümü kaydet',exact:true}).click();
  await archive.getByLabel('Hasta kodu ara',{exact:true}).fill('P-001');
  const trend=archive.getByRole('region',{name:'Takip grafiği'});
  await archive.getByRole('button',{name:'Takip grafiği'}).first().click();
  await expect(trend.locator('circle')).toHaveCount(2);
  await expect(trend).toContainText('İlk ve son ölçüm farkı');
  await trend.getByRole('checkbox').check();
  const seriesFile=page.waitForEvent('download');
  await trend.getByRole('button',{name:'Seçili seri CSV'}).click();
  const seriesText=await readFile((await(await seriesFile).path())!,'utf8');
  expect(seriesText).not.toContain('P-002');
  expect(seriesText).not.toContain('Türkçe');
  expect(seriesText.split('\r\n')).toHaveLength(3);
  await trend.getByRole('button',{name:'Kapat'}).click();
  await archive.locator('.archive-comparison summary').click();
  await archive.getByRole('combobox',{name:'Başlangıç kaydı',exact:true}).selectOption({label:'P-001 · 2026-01-01 · PA'});
  await archive.getByRole('combobox',{name:'Karşılaştırılacak kayıt',exact:true}).selectOption({label:'P-001 · 2026-02-01 · PA'});
  await expect(archive.locator('.archive-delta')).toContainText('Ölçüm farkı: 0°');
  await page.screenshot({path:`test-results/patient-archive-${info.project.name}.png`,fullPage:true});
  await archive.getByLabel('Hasta kodu ara',{exact:true}).fill('P-002');
  await expect(archive.locator('.archive-delta')).toHaveCount(0);
  const csvPromise=page.waitForEvent('download');await archive.getByRole('button',{name:'CSV indir',exact:true}).click();
  const csv=await readFile((await(await csvPromise).path())!,'utf8');expect(csv).toContain('P-001');expect(csv).toContain('Türkçe العربية');
  const backupPromise=page.waitForEvent('download');await archive.getByRole('button',{name:'Yedek indir',exact:true}).click();
  const backup=await readFile((await(await backupPromise).path())!);
  expect(JSON.parse(backup.toString()).studies).toHaveLength(3);
  await archive.locator('input[type="file"]').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:backup});
  await expect(archive.getByRole('status')).toContainText('Yedek birleştirildi');
  await archive.locator('input[type="file"]').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"version":99,"studies":[]}')});
  await expect(archive.getByRole('alert')).toContainText('Hiçbir kayıt değiştirilmedi');
  await page.reload();await expect(archive.getByText('3 / 500 kayıt',{exact:true})).toBeVisible();
});

test('archive storage failure is visible and does not report a false save',async({page})=>{
  await page.addInitScript(()=>{
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){if(key==='cobbai_studies_v1')throw new DOMException('quota','QuotaExceededError');return original.call(this,key,value);};
  });
  await beginManual(page);
  await page.getByLabel('Hasta kodu',{exact:true}).fill('P-003');
  const archive=page.getByRole('region',{name:'Hasta bazlı ölçüm arşivi'});
  await archive.getByRole('button',{name:'Ölçümü kaydet',exact:true}).click();
  await expect(archive.getByRole('alert')).toContainText('kaydedilemedi');
  await expect(archive.getByRole('status')).toHaveCount(0);
  await expect(archive.locator('tbody tr')).toHaveCount(0);
});
