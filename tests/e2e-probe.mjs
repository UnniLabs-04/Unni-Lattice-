export default async function run(page) {
  const wait = (ms) => page.waitForTimeout(ms);
  const href = await page.evaluate(() => {
    const a = [...document.querySelectorAll('a')].find((n) => (n.getAttribute('href') || '').endsWith('/settings'));
    return a ? a.getAttribute('href') : null;
  });
  await page.goto(new URL(href, page.url()).href);
  await wait(1400);

  const clicked = await page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Settings sections"]');
    const btn = nav ? [...nav.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Appearance') : null;
    if (btn) btn.click();
    return Boolean(btn);
  });
  await wait(900);

  return await page.evaluate(() => ({
    clicked,
    navLabels: [...document.querySelectorAll('nav[aria-label="Settings sections"] button')].map((b) => b.textContent.trim()),
    mainButtons: [...document.querySelectorAll('main button')].map((b) => ({
      text: (b.textContent || '').trim().slice(0, 40),
      pressed: b.getAttribute('aria-pressed'),
    })),
  }));
}