import {test,expect} from '@playwright/test';

test('Risser and confirmed roadmap remain on device and reset with the patient',async({page})=>{
  const posts:string[]=[];
  page.on('request',req=>{if(req.method()!=='GET'||req.url().includes('/api/'))posts.push(req.url())});
  await page.goto('/');
  await page.getByRole('button',{name:/Tıp Hekimi/}).click();
  await page.locator('#patient-age').fill('13');
  await page.locator('#patient-gender').selectOption('female');
  await page.locator('.clinical>summary').click();
  await page.getByLabel('Kemikleşme ve kaynaşma').selectOption('open');
  await page.getByLabel(/Önden arkaya/).fill('40');
  await expect(page.getByText('Risser 2',{exact:true})).toBeVisible();
  await page.getByLabel('Uyarı bulguları').selectOption('clear');
  await page.getByLabel('Ana Cobb açısı').fill('27');
  await page.getByLabel('Klinik büyüme değerlendirmesi').selectOption('growing');
  await page.getByLabel(/Adölesan idiyopatik/).check();
  await page.getByLabel(/Hekim olarak/).check();
  await expect(page.getByRole('heading',{name:/Korse açısından/})).toBeVisible();
  await page.getByLabel('Uyarı bulguları').selectOption('urgent');
  await expect(page.getByRole('heading',{name:/Acil değerlendirme/})).toBeVisible();
  page.on('dialog',d=>d.accept());
  await page.getByRole('button',{name:'Yeni hasta'}).click();
  await expect(page.getByLabel('Ana Cobb açısı')).toHaveValue('');
  await expect(page.getByLabel('Kemikleşme ve kaynaşma')).toHaveValue('');
  expect(posts).toEqual([]);
});

test('patient checklist and breathing timer work at phone width',async({page})=>{
  await page.setViewportSize({width:360,height:740});
  await page.goto('/patients.html');
  await page.locator('a[href="/?care=patient"]').click();
  await page.getByRole('checkbox').first().check();
  await expect(page.getByText(/1 \/ 5 konu/)).toBeVisible();
  await page.getByText(/Nefes molasını aç/).click();
  await page.getByRole('button',{name:'Başlat',exact:true}).click();
  await page.getByRole('button',{name:'Duraklat'}).click();
  await page.getByRole('button',{name:/Yönlü nefes/}).click();
  await expect(page.getByRole('button',{name:'Devam et'})).toHaveCount(0);
  await expect(page.getByRole('combobox')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.goto('/exercises/scoliosis-exercises.html');
  await expect(page.getByRole('heading',{name:'Nefes ve duruş'})).toBeVisible();
});
