/**
 * Settings: tab navigation, theme switching, and a real export payload.
 * Navigates via the app's own controls so it works in a live session.
 */
export default async function run(page) {
  const out = {};
  const wait = (ms) => page.waitForTimeout(ms);
  const bodyText = () => page.locator('body').innerText();

  /** Click a tab inside the settings section nav specifically. */
  const clickSection = async (label) => {
    const ok = await page.evaluate((wanted) => {
      const nav = document.querySelector('nav[aria-label="Settings sections"]');
      if (!nav) return false;
      const el = [...nav.querySelectorAll('button')].find(
        (n) => (n.textContent || '').trim() === wanted,
      );
      if (!el) return false;
      el.click();
      return true;
    }, label);
    await wait(800);
    return ok;
  };

  // Go to Settings via the sidebar link.
  const href = await page.evaluate(() => {
    const a = [...document.querySelectorAll('a')].find((n) => (n.getAttribute('href') || '').endsWith('/settings'));
    return a ? a.getAttribute('href') : null;
  });
  if (!href) return { error: 'no settings link' };
  await page.goto(new URL(href, page.url()).href);
  await wait(1400);

  const initial = await bodyText();
  out.sections = {
    workspaceTab: /Workspace/.test(initial),
    appearanceTab: /Appearance/.test(initial),
    dataTab: /Data/.test(initial),
    aboutTab: /About/.test(initial),
  };

  // ---- Appearance: switch theme and confirm the root class changes --------
  out.appearance = await (async () => {
    await clickSection('Appearance');
    const before = await page.evaluate(() => document.documentElement.className);
    const clicked = await page.evaluate(() => {
      // The control renders an icon + "Dark"/"Light" label, plus a short caption
      // (e.g. "Low-light friendly"), so match the label without picking up the
      // toast's dismiss button (which only carries an icon and aria-label).
      const btn = [...document.querySelectorAll('main button')].find((b) =>
        /\b(light|dark)\b/i.test(b.textContent || ''),
      );
      if (!btn) return null;
      const label = btn.textContent.trim();
      btn.click();
      return label;
    });
    await wait(700);
    const after = await page.evaluate(() => document.documentElement.className);
    // Restore.
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('main button')].find((b) =>
        /\b(light|dark)\b/i.test(b.textContent || ''),
      );
      if (btn) btn.click();
    });
    await wait(700);
    const restored = await page.evaluate(() => document.documentElement.className);
    return { clicked, before, after, restored, toggled: before !== after };
  })();

  // ---- Data: export payload ----------------------------------------------
  out.exportPayload = await (async () => {
    const opened = await clickSection('Data');
    if (!opened) return { error: 'no Data tab' };
    try {
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 8000 }),
        page.getByRole('button', { name: /export/i }).first().click(),
      ]);
      const stream = await download.createReadStream();
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const json = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      return {
        fileName: download.suggestedFilename(),
        format: json.format,
        version: json.version,
        workspace: json.workspace ? json.workspace.name : null,
        documents: (json.documents || []).length,
        databases: (json.databases || []).length,
        records: (json.records || []).length,
        projects: (json.projects || []).length,
        tasks: (json.tasks || []).length,
      };
    } catch (error) {
      return { error: error.message };
    }
  })();

  // ---- About: version surfaced -------------------------------------------
  await clickSection('About');
  const aboutText = await bodyText();
  out.about = { versionShown: /0\.9\.0/.test(aboutText) };

  return out;
}