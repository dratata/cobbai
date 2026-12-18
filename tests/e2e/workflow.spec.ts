import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';


test('local model retries without cloud fallback and abstains on noise',async({page})=>{
  const uploads:string[]=[];
  page.on('request',r=>{if(r.method()==='POST'||r.url().includes('/api/'))uploads.push(r.url());});
  const model='**/models/*.onnx';
  await page.route(model,route=>route.fulfill({status:503}));
  const data=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=300;canvas.height=600;
    const ctx=canvas.getContext('2d')!,pixels=ctx.createImageData(300,600);
    let seed=42;
    for(let i=0;i<pixels.data.length;i+=4){
      seed=Math.imul(seed,1664525)+1013904223|0;
      const v=seed>>>24;
      pixels.data.set([v,v,v,255],i);
    }
    ctx.putImageData(pixels,0,0);
    return canvas.toDataURL().split(',')[1];
  });
  await page.locator('#xray-upload').setInputFiles({name:'noise.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
  const panel=page.locator('.local-cobb');
  await expect(panel).toHaveAttribute('data-state','error',{timeout:10000});
  await page.unroute(model);
  const response=page.waitForResponse(r=>r.url().endsWith('.onnx')&&r.ok());
  await panel.getByRole('button',{name:'Yerel ölçümü yeniden dene'}).click();
  await response;
  await expect(panel).toHaveAttribute('data-state','weak',{timeout:20000});
  await expect(panel.locator('output')).toHaveCount(0);
  await panel.getByRole('button',{name:'Elle ölç'}).click();
  await expect(page.locator('.manual-workbench canvas')).toBeVisible();
  expect(uploads).toEqual([]);
});
const fixture = JSON.parse(readFileSync(new URL('../fixtures/spine-response-single-curve.json', import.meta.url), 'utf8'));

// Synthetic pixels only; no patient images or live AI requests.
async function uploadImage(page: Page, scale=1) {
  const data = await page.evaluate(scale => {
    const canvas = document.createElement('canvas');
    canvas.width = 100*scale; canvas.height = 200*scale;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#888'; context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png').split(',')[1];
  },scale);
  await page.locator('#xray-upload').setInputFiles({ name:'synthetic.png', mimeType:'image/png', buffer:Buffer.from(data, 'base64') });
  await expect(page.getByText(/Görüntü hazır/)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analyze-*', route => route.fulfill({ status:200, json:fixture }));
  await page.goto('/', { waitUntil:'domcontentloaded' });
  await page.getByRole('button', { name:/Tıp Hekimi/ }).click();
});

test('guided upload, consent, analysis, overlay and report', async ({ page }) => {
  const patientCode='P-001 <img src=x>';
  await page.getByLabel('Hasta kodu',{exact:true}).fill(patientCode);
  await expect(page.getByRole('heading', { name:'Üç adımda ölçüm' })).toBeVisible();
  await uploadImage(page);
  const analyze = page.getByRole('button', { name:'Gemini ile çevrimiçi analiz →' });
  await expect(analyze).toBeDisabled();
  await page.getByRole('checkbox', { name:'Veri işleme onamı' }).check();
  await analyze.click();
  await expect(page.getByRole('button', { name:'Raporu aç' })).toBeVisible();
  await expect(page.locator('#overlay-canvas')).toBeVisible();
  await page.getByRole('button', { name:'Raporu aç' }).click();
  await expect(page.getByText(/Otomatik Klinik Rapor|Klinik Rapor|CLINICAL REPORT/i).first()).toBeVisible();
  await expect(page.getByRole('cell',{name:patientCode,exact:true})).toBeVisible();
});

test('privacy notice and a previous patient never authorize another online upload',async({page})=>{
  await uploadImage(page);
  const permission=page.getByRole('checkbox',{name:'Veri işleme onamı'});
  await page.getByRole('button',{name:'Kişisel Verilerin Korunması Bildirimi'}).first().click();
  await page.keyboard.press('Escape');
  await expect(permission).not.toBeChecked();
  await permission.check();
  await page.locator('#patient-age').fill('15');
  await expect(permission).not.toBeChecked();
  await permission.check();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Yeni hasta'}).click();
  await uploadImage(page);
  await expect(permission).not.toBeChecked();
});

test('manual measurement works without consent or an API call and reset clears the result', async ({ page }) => {
  let requests = 0;
  page.on('request', r => { if (r.url().includes('/api/')) requests++; });
  await uploadImage(page);
  await page.getByRole('button', { name:'Manuel Cobb ölçümü', exact:true }).click();
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  await expect(page.locator('.manual-loading')).toHaveCount(0);
  const measure = async () => {
    for (const [x,y] of [[.25,.2],[.75,.275],[.25,.725],[.75,.875]]) {
      const box = (await canvas.boundingBox())!;
      const zoom=Math.min(box.width/100,box.height/200)*.88;
      await canvas.click({ position:{ x:box.width/2+(x-.5)*100*zoom, y:box.height/2+(y-.5)*200*zoom } });
    }
  };
  await measure();
  await expect(page.getByRole('heading', { name:'Manuel ölçüm sonucu' })).toBeVisible();
  await page.getByRole('button', { name:'Manuel ölçümü kapat' }).click();
  await expect(page.getByRole('heading', { name:'Otomatik Cobb ölçümü' })).toBeVisible();
  await page.getByRole('button', { name:'Manuel Cobb ölçümü', exact:true }).click();
  await expect(page.getByRole('heading', { name:'Manuel ölçüm sonucu' })).toBeVisible();
  await page.getByRole('button', { name:/Sıfırla.*\(R\)/ }).click();
  await expect(page.getByRole('heading', { name:'Manuel ölçüm sonucu' })).toHaveCount(0);
  await page.getByRole('button', { name:'Manuel ölçümü kapat' }).click();
  await expect(page.getByRole('heading', { name:'Otomatik Cobb ölçümü' })).toBeVisible();
  expect(requests).toBe(0);
});

test('local measurement preserves a tall image, handles fine adjustments and returns 45 degrees without API calls',async({page})=>{
  const requests:string[]=[];
  page.on('request',r=>{if(r.url().includes('/api/'))requests.push(r.url());});
  await uploadImage(page,10);
  await expect(page.locator('.image-summary')).toContainText('1000 × 2000 px');
  await page.getByRole('button',{name:'Manuel Cobb ölçümü',exact:true}).click();
  const canvas=page.locator('.manual-workbench canvas');
  await expect(canvas).toBeVisible();
  await expect(page.locator('.manual-loading')).toHaveCount(0);
  for(const [x,y] of [[.25,.2],[.75,.2],[.25,.55],[.75,.8]]){
    const box=(await canvas.boundingBox())!;
    const zoom=Math.min(box.width/1000,box.height/2000)*.88;
    await canvas.click({position:{x:box.width/2+(x-.5)*1000*zoom,y:box.height/2+(y-.5)*2000*zoom}});
  }
  await page.locator('.manual-coordinates summary').click();
  const fields=page.locator('.manual-coordinates input');
  for(const [i,value] of [25,20,75,20,25,55,75,80].entries()){
    await fields.nth(i).fill(String(value));
    await fields.nth(i).press('Enter');
  }
  await expect(page.locator('.manual-toolbar strong')).toHaveText('Cobb 45°');
  await expect(page.getByText(/Bir uç 1 piksel/)).toContainText('0.2°');
  await page.getByRole('button',{name:'Çizgi açısını ayarla'}).click();
  await page.getByRole('button',{name:'Üst çizgi +0.1°',exact:true}).click();
  await expect(page.locator('.manual-toolbar strong')).toHaveText('Cobb 44.9°');
  await page.getByRole('button',{name:'Geri al',exact:true}).click();
  await expect(page.locator('.manual-toolbar strong')).toHaveText('Cobb 45°');
  await page.getByRole('button',{name:'Çizgi açısını ayarla'}).click();
  await page.locator('.manual-point-tabs button').last().click();
  await page.getByRole('button',{name:'Noktaya odaklan'}).click();
  await canvas.press('Alt+ArrowRight');
  await expect(fields.nth(6)).toHaveValue('75.01');
  await canvas.press('Control+z');
  await expect(fields.nth(6)).toHaveValue('75');
  await expect(page.locator('.manual-toolbar strong')).toHaveText('Cobb 45°');
  expect(requests).toEqual([]);
});

test('geometry discrepancy on a 1:2 image can be reviewed, saved and reported',async({page})=>{
  await uploadImage(page);
  await page.getByRole('checkbox',{name:'Veri işleme onamı'}).check();
  await page.getByRole('button',{name:'Gemini ile çevrimiçi analiz →'}).click();
  await expect(page.getByRole('alert').filter({hasText:'Ölçümü doğrulayın'})).toContainText('AI 28° · Çizgiler 48.3°');
  await page.getByRole('button',{name:'Çizgileri kontrol et'}).click();
  const reading=page.getByRole('status',{name:'Canlı Cobb'});
  await expect(reading).toHaveText('48.3°');
  const canvas=page.locator('canvas[aria-label="Endplate Çizgilerini Düzenle"]');
  await canvas.scrollIntoViewIfNeeded();
  const bounds=(await canvas.boundingBox())!;
  const x=bounds.x+bounds.width*.30+5,y=bounds.y+bounds.height*.24+5;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x,y+12,{steps:3});
  await page.mouse.up();
  await expect(reading).not.toHaveText('48.3°');
  const edited=await reading.innerText();
  expect(parseFloat(edited)).toBeCloseTo((Math.atan2(.06*bounds.width+12,.22*bounds.width)+Math.atan2(.156,.24))*180/Math.PI,0);
  await page.getByRole('button',{name:/Değişiklikleri geri al/}).click();
  await expect(reading).toHaveText('48.3°');
  await page.getByRole('button',{name:/💾 Kaydet/}).click();
  await expect(page.getByText('Hekim tarafından düzeltildi',{exact:false})).toBeVisible();
  await expect(page.getByRole('button',{name:'Çizgileri kontrol et'})).toHaveCount(0);
  await page.getByRole('button',{name:'Raporu aç'}).click();
  await expect(page.getByRole('cell',{name:/48.3°.*Manuel düzeltme/})).toBeVisible();
});

test('entering the local tool cancels pending automatic retries',async({page})=>{
  let calls=0;
  await page.clock.install();
  await page.route('**/api/analyze-spine',route=>{
    calls++;
    return route.fulfill({status:429,json:{retryAfter:30}});
  });
  await uploadImage(page);
  await page.getByRole('checkbox',{name:'Veri işleme onamı'}).check();
  await page.getByRole('button',{name:'Gemini ile çevrimiçi analiz →'}).click();
  await expect(page.getByText(/otomatik tekrar deneniyor/)).toBeVisible();
  await page.getByRole('button',{name:'Manuel Cobb ölçümü',exact:true}).click();
  await expect(page.locator('.manual-workbench canvas')).toBeVisible();
  await page.clock.fastForward(31_000);
  await expect(page.locator('.manual-loading')).toHaveCount(0);
  expect(calls).toBe(1);
});

test('image paste respects form fields and only fills an empty viewer',async({page})=>{
  const paste=async()=>page.evaluate(async()=>{
    const blob=await new Promise<Blob>(resolve=>document.createElement('canvas').toBlob(b=>resolve(b!)));
    const clipboardData=new DataTransfer();
    clipboardData.items.add(new File([blob],'paste.png',{type:'image/png'}));
    return document.activeElement!.dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}));
  });
  await page.getByLabel('Hasta kodu',{exact:true}).focus();
  expect(await paste()).toBe(true);
  await page.locator('.upload-target').focus();
  expect(await paste()).toBe(false);
  await expect(page.locator('.image-summary')).toContainText('paste.png');
  expect(await paste()).toBe(true);
});

test('unsupported upload gives an actionable error without an analysis retry', async ({ page }) => {
  await page.locator('#xray-upload').setInputFiles({ name:'scan.dcm', mimeType:'application/dicom', buffer:Buffer.from('invalid') });
  await expect(page.getByRole('alert')).toContainText('JPEG veya PNG');
  await expect(page.getByRole('button', { name:'Tekrar dene', exact:true })).toHaveCount(0);
});

test('new patient cancels an outstanding result and clears demographics', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let completed!: () => void;
  const done = new Promise<void>(resolve => { completed = resolve; });
  await page.route('**/api/analyze-spine', async route => {
    await gate;
    await route.fulfill({ status:200, json:fixture }).catch(() => {});
    completed();
  });
  await page.getByLabel(/^Yaş$/i).fill('15');
  await uploadImage(page);
  await page.getByRole('checkbox', { name:'Veri işleme onamı' }).check();
  const started = page.waitForRequest('**/api/analyze-spine');
  await page.getByRole('button', { name:'Gemini ile çevrimiçi analiz →' }).click();
  await started;
  await expect(page.getByRole('button', { name:'Analizi durdur' })).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name:'Yeni hasta' }).click();
  release(); await done;
  await expect(page.getByLabel(/^Yaş$/i)).toHaveValue('');
  await expect(page.getByRole('button', { name:'Raporu aç' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name:'Ölçüme buradan başlayın' })).toBeVisible();
});

test('layout fits the viewport and the upload target is keyboard accessible', async ({ page }, testInfo) => {
  const upload = page.getByRole('button', { name:'Görüntü seç', exact:true }).first();
  await upload.focus();
  await expect(upload).toBeFocused();
  const columns = await page.locator('.measurement-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  expect(columns).toBe(testInfo.project.name === 'mobile' ? 1 : 2);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  await page.screenshot({ path:`test-results/workflow-${testInfo.project.name}.png`, fullPage:true });
});

test('stop analysis prevents a late response from showing a result', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let completed!: () => void;
  const done = new Promise<void>(resolve => { completed = resolve; });
  await page.route('**/api/analyze-spine', async route => {
    await gate;
    await route.fulfill({ status:200, json:fixture }).catch(() => {});
    completed();
  });
  await uploadImage(page);
  await page.getByRole('checkbox', { name:'Veri işleme onamı' }).check();
  const started = page.waitForRequest('**/api/analyze-spine');
  await page.getByRole('button', { name:'Gemini ile çevrimiçi analiz →' }).click();
  await started;
  await page.getByRole('button', { name:'Analizi durdur' }).click();
  release(); await done;
  await expect(page.getByRole('button', { name:'Gemini ile çevrimiçi analiz →' })).toBeEnabled();
  await expect(page.getByRole('button', { name:'Raporu aç' })).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
