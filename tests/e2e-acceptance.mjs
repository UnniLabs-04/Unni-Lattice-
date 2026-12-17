/**
 * End-to-end acceptance run against a fresh LATTICE profile (the harness gives
 * every run a clean IndexedDB, so this also exercises first-launch seeding).
 *
 * Covers the acceptance list: create/edit a document, create a database and add
 * a record, create a project and a task, global search, and persistence across a
 * full page reload.
 *
 * Clicks go through the DOM (`ui`/`locator` pointer clicks are intercepted by
 * the harness overlay), then we assert on what actually rendered.
 */
export default async function run(page) {
  const out = {};
  const step = async (name, fn) => {
    try {
      out[name] = await fn();
    } catch (error) {
      out[name] = `FAILED: ${error.message}`;
    }
  };

  const text = () => page.locator('body').innerText();
  const wait = (ms) => page.waitForTimeout(ms);

  /** Click the first <button>/<a> whose text (or accessible name) matches. */
  const clickMatch = async (pattern, selector = 'button, a') => {
    const ok = await page.evaluate(
      ({ source, flags, sel }) => {
        const re = new RegExp(source, flags);
        const el = [...document.querySelectorAll(sel)].find(
          (node) =>
            re.test((node.textContent || '').trim()) ||
            re.test(node.getAttribute('aria-label') || '') ||
            re.test(node.getAttribute('title') || ''),
        );
        if (!el) return false;
        el.click();
        return true;
      },
      { source: pattern.source, flags: pattern.flags, sel: selector },
    );
    if (!ok) throw new Error(`no element matching ${pattern}`);
    await wait(500);
  };

  /** Fill the first input/textarea matching a label, placeholder or name. */
  const fill = async (pattern, value) => {
    const ok = await page.evaluate(
      ({ source, flags, val }) => {
        const re = new RegExp(source, flags);
        const fields = [...document.querySelectorAll('input, textarea')];
        const el = fields.find((node) => {
          const id = node.getAttribute('id');
          const label = id ? document.querySelector(`label[for="${CSS.escape(id)}"]`) : null;
          return (
            re.test(node.getAttribute('placeholder') || '') ||
            re.test(node.getAttribute('name') || '') ||
            re.test(node.getAttribute('aria-label') || '') ||
            (label ? re.test(label.textContent || '') : false)
          );
        });
        if (!el) return false;
        const setter = Object.getOwnPropertyDescriptor(
          el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
          'value',
        ).set;
        setter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      },
      { source: pattern.source, flags: pattern.flags, val: value },
    );
    if (!ok) throw new Error(`no field matching ${pattern}`);
    await wait(300);
  };

  const base = () => {
    const u = new URL(page.url());
    return u.origin + u.pathname.split('/').slice(0, 3).join('/');
  };

  // ---- 0. First launch ----------------------------------------------------
  await step('firstLaunch', async () => {
    await wait(800);
    const body = await text();
    return {
      branded: body.includes('LATTICE'),
      seededWorkspace: body.includes('Studio'),
      hasNav: ['Overview', 'Documents', 'Databases', 'Projects', 'Settings'].every((k) => body.includes(k)),
    };
  });

  // ---- 1. Documents -------------------------------------------------------
  await step('createDocument', async () => {
    await page.goto(`${base()}/documents`);
    await wait(900);
    await clickMatch(/^New document$/);
    await wait(700);
    await fill(/title/i, 'QA Document');
    await clickMatch(/^(Create document|Create)$/);
    await wait(1200);

    const editor = page.locator('[contenteditable="true"]').first();
    await editor.waitFor({ timeout: 8000 });
    await editor.click();
    await page.keyboard.type('Acceptance text typed by the QA run.');
    await wait(1800);
    return {
      urlOpened: /\/documents\/[^/]+$/.test(page.url()),
      showsSaved: /saved/i.test(await text()),
    };
  });

  const documentUrl = page.url();

  // ---- 2. Databases -------------------------------------------------------
  await step('createDatabase', async () => {
    await page.goto(`${base()}/databases`);
    await wait(900);
    await clickMatch(/^New database$/);
    await wait(700);
    await fill(/name/i, 'QA Tracker');
    await clickMatch(/^(Create database|Create)$/);
    await wait(1200);
    return { openedDetail: /\/databases\/[^/]+$/.test(page.url()) };
  });

  await step('addRecord', async () => {
    const rows = () => page.locator('tbody tr').count();
    const before = await rows();
    await clickMatch(/Add record|New record/);
    await wait(1000);
    const after = await rows();
    return { before, after, grew: after > before };
  });

  // ---- 3. Projects --------------------------------------------------------
  await step('createProject', async () => {
    await page.goto(`${base()}/projects`);
    await wait(900);
    await clickMatch(/^New project$/);
    await wait(700);
    await page.getByLabel('Name').first().fill('QA Project');
    await clickMatch(/^(Create project|Create)$/);
    await wait(1300);
    return {
      openedBoard: /\/projects\/[^/]+$/.test(page.url()),
      // An empty board shows an empty state rather than empty columns.
      emptyState: /board is empty/i.test(await text()),
    };
  });

  await step('addTask', async () => {
    const dialog = page.locator('[role="dialog"]');
    await clickMatch(/Add task|Add first task/);
    await wait(800);
    await dialog.getByLabel('Title').fill('QA task one');
    await dialog.getByRole('button', { name: 'Add task' }).click();
    await wait(1300);
    const body = await text();
    return {
      taskVisible: /QA task one/.test(body),
      hasColumns: /to do/i.test(body) && /in progress/i.test(body) && /done/i.test(body),
      progressShown: /1\/1 tasks/.test(body),
    };
  });

  // ---- 4. Global search ---------------------------------------------------
  await step('globalSearch', async () => {
    await page.keyboard.press('Control+K');
    await wait(800);
    await fill(/search/i, 'QA Tracker');
    await wait(1200);
    const body = await text();
    return { foundDatabase: /QA Tracker/.test(body) };
  });
  await page.keyboard.press('Escape');
  await wait(400);

  // ---- 5. Persistence across a reload ------------------------------------
  await step('persistenceAfterReload', async () => {
    await page.goto(documentUrl);
    await wait(1800);
    return { contentSurvived: (await text()).includes('Acceptance text typed by the QA run') };
  });

  return out;
}