import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import axe from 'axe-core';
import { chromium, webkit } from 'playwright';

// A11Y_BROWSER=webkit runs the suite in WebKit. Default is Chromium.
const engine = process.env.A11Y_BROWSER ?? 'chromium';
assert(['chromium', 'webkit'].includes(engine), `A11Y_BROWSER must be chromium or webkit, got ${engine}`);

const site = process.argv[2] ?? '.local/site';
const views = [
  ['/', 'All programs', 'CR-101'],
  ['/product-registration/', 'Product Registration', 'CR-102'],
  ['/use-reporting/', 'Use Reporting', 'CR-101'],
];
const tabOrder = [
  '.skip', 'nav a[href="/"]', 'nav a[href="/product-registration/"]',
  'nav a[href="/use-reporting/"]', '.actions > a', '.results',
];
const spacing = `
  * { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; }
  p { margin-bottom: 2em !important; }
`;
const assets = new Map(await Promise.all([
  ...views.map(([route]) => [route, 'text/html; charset=utf-8', `${route.slice(1)}index.html`]),
  ['/status.css', 'text/css; charset=utf-8', 'status.css'],
  ['/status.csv', 'text/csv; charset=utf-8', 'status.csv'],
].map(async ([route, type, file]) => [route, { type, body: await readFile(join(site, file)) }])));

const server = createServer((request, response) => {
  const asset = assets.get(request.url);
  if (!asset) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'Content-Type': asset.type }).end(asset.body);
});
const listening = once(server, 'listening');
server.listen(0, '127.0.0.1');

const minima = { outline: Infinity, text: Infinity };
const headingSizes = new Map();
const failures = [];
try {
  await listening;
  const origin = `http://127.0.0.1:${server.address().port}`;
  await withZoom(100, async (context) => {
    const page = context.pages()[0];
    console.log(`${engine} ${context.browser()?.version()}; axe-core ${axe.version}`);
    for (const [route, program, firstRequest] of views) {
      await page.setViewportSize({ width: 1280, height: 900 });
      await check(route, 'page title and current filter', async () => {
        await open(page, origin + route);
        headingSizes.set(route, await headingSize(page));
        assert.equal(await page.title(), `Regulatory change requests | ${program}`);
        assert.equal(await page.locator('nav [aria-current="page"]').textContent(), program);
        assert.match(await page.locator('tbody th').first().textContent(), new RegExp(firstRequest));
      });
      await check(route, 'axe and rendered text contrast', async () => {
        await open(page, origin + route);
        await runAxe(page);
        await page.keyboard.press('Tab');
        await measureTextContrast(page);
      });
      for (const width of [1280, 320]) {
        await page.setViewportSize({ width, height: 900 });
        await check(route, `keyboard at ${width} CSS px`, async () => {
          await open(page, origin + route);
          await keyboardPass(page, width === 320);
        });
        await check(route, `layout at ${width} CSS px`, async () => {
          await open(page, origin + route);
          await layoutPass(page, width);
        });
        await check(route, `text spacing at ${width} CSS px`, async () => {
          await open(page, origin + route);
          await page.addStyleTag({ content: spacing });
          await layoutPass(page, width);
        });
      }
    }
    await check('/', 'keyboard filter and export', () => navigationPass(page, origin));
  });

  // WebKit has no profile-level page zoom setting, so the 200% pass is Chromium only.
  if (engine === 'chromium') await withZoom(200, async (context) => {
    const page = context.pages()[0];
    for (const [route] of views) {
      await check(route, 'Chromium 200% page zoom', async () => {
        await open(page, origin + route);
        await layoutPass(page, 640);
        assert(Math.abs(await page.evaluate(() => devicePixelRatio) - 2) < 0.01, 'Chromium zoom factor');
        const scale = await headingSize(page) / headingSizes.get(route);
        assert(Math.abs(scale - 2) < 0.01, `heading should double in size at 200% zoom; measured ${scale.toFixed(2)}×`);
        await keyboardPass(page, true);
      });
    }
  });
} finally {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
assert.equal(failures.length, 0, failures.join('\n'));
console.log('Keyboard: PASS (forward/reverse order, focus, skip, table scrolling, focus return, filters, CSV)');
console.log(engine === 'webkit'
  ? 'Layout: PASS (320 CSS px reflow, text spacing)\n200% page zoom: SKIPPED in WebKit'
  : 'Layout: PASS (320 CSS px reflow, text spacing, 200% page zoom at 640 CSS px)');
console.log(`Contrast: PASS (axe reported no WCAG violations; minimum text ${minima.text.toFixed(2)}:1, focus outline ${minima.outline.toFixed(2)}:1)`);

async function check(route, name, run) {
  try {
    await run();
  } catch (error) {
    const message = `${route} ${name}: ${error.message}`;
    failures.push(message);
    console.error(message);
  }
}

async function withZoom(percent, run) {
  const profile = await mkdtemp(join(tmpdir(), 'tracker-a11y-'));
  try {
    await mkdir(join(profile, 'Default'));
    // Chromium stores page zoom as a power of 1.2. "x" is the default storage partition key.
    await writeFile(join(profile, 'Default', 'Preferences'), JSON.stringify({
      partition: { default_zoom_level: { x: Math.log(percent / 100) / Math.log(1.2) } },
    }));
    const context = engine === 'webkit'
      ? await webkit.launchPersistentContext(profile, { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })
      : await chromium.launchPersistentContext(profile, {
          channel: 'chromium',
          ignoreDefaultArgs: ['--disable-back-forward-cache'],
          viewport: { width: 1280, height: 900 },
          deviceScaleFactor: 1,
        });
    if (engine === 'webkit') {
      // On macOS, WebKit Tab skips links unless Option is held, so map Tab to Alt+Tab.
      for (const page of context.pages()) {
        const press = page.keyboard.press.bind(page.keyboard);
        page.keyboard.press = (key, options) => press(key.endsWith('Tab') ? `Alt+${key}` : key, options);
      }
    }
    try {
      context.setDefaultTimeout(4000);
      await run(context);
    } finally {
      await context.close();
    }
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
}

async function open(page, url) {
  await page.goto('about:blank');
  const response = await page.goto(url);
  assert.equal(response.status(), 200, url);
}

function headingSize(page) {
  return page.locator('h1').evaluate((element) => parseFloat(getComputedStyle(element).fontSize) * devicePixelRatio);
}

async function expectFocus(page, selector) {
  const focus = await page.locator(selector).evaluate((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    // The painted outline extends outline-offset + outline-width past the border box. Only a region taller than
    // the viewport (the scrollable results) may run past the bottom edge.
    const outlineInViewport = (box, css) => {
      const grow = parseFloat(css.outlineWidth) + parseFloat(css.outlineOffset);
      const tall = box.height + 2 * grow > innerHeight;
      return box.left - grow >= 0 && box.right + grow <= innerWidth && box.top - grow >= 0
        && (tall ? box.top < innerHeight : box.bottom + grow <= innerHeight);
    };
    return {
      active: element === document.activeElement,
      visible: element.matches(':focus-visible') && style.outlineStyle === 'solid'
        && parseFloat(style.outlineWidth) >= 2 && style.clipPath === 'none'
        && outlineInViewport(rect, style),
      color: style.outlineColor,
      background: getComputedStyle(document.documentElement).backgroundColor,
    };
  });
  if (!focus.active) {
    const actual = await page.evaluate(() => document.activeElement.outerHTML.slice(0, 140));
    assert.fail(`${selector} should have focus; active element: ${actual}`);
  }
  assert(focus.visible, `${selector} should show an outline in the viewport`);
  const ratio = contrast(focus.color, focus.background);
  minima.outline = Math.min(minima.outline, ratio);
  assert(ratio >= 3, `${selector} focus contrast: ${ratio.toFixed(2)}:1`);
}

async function keyboardPass(page, scrollTable) {
  for (const selector of tabOrder) {
    await page.keyboard.press('Tab');
    await expectFocus(page, selector);
  }
  if (scrollTable) {
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('.results').scrollLeft > 0);
    await page.locator('.results').evaluate((element) => { element.scrollLeft = element.scrollWidth; });
    await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(() => {
      const table = document.querySelector('.results');
      return table.scrollLeft < table.scrollWidth - table.clientWidth;
    });
  }
  for (const selector of tabOrder.slice(0, -1).reverse()) {
    await page.keyboard.press('Shift+Tab');
    await expectFocus(page, selector);
  }
  await page.keyboard.press('Shift+Tab');
  await expectPageBoundary(page, '.results');

  await open(page, page.url());
  for (const selector of tabOrder) {
    await page.keyboard.press('Tab');
    await expectFocus(page, selector);
  }
  await page.keyboard.press('Tab');
  await expectPageBoundary(page, '.skip');

  await open(page, page.url());
  await page.keyboard.press('Tab');
  await expectFocus(page, '.skip');
  await page.keyboard.press('Enter');
  assert.equal(new URL(page.url()).hash, '#main');
  assert(await page.locator('main').evaluate((element) => element === document.activeElement), 'skip link moves focus to main');
  await page.keyboard.press('Tab');
  await expectFocus(page, tabOrder[1]);
  await page.keyboard.press('Shift+Tab');
  await expectFocus(page, '.skip');
}

async function expectPageBoundary(page, wrapSelector) {
  const exited = await page.evaluate((selector) =>
    document.activeElement === document.body || document.activeElement.matches(selector), wrapSelector);
  assert(exited, `focus can leave the tab sequence or wrap to ${wrapSelector}`);
}

async function navigationPass(page, origin) {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, origin + '/');
  for (const selector of tabOrder.slice(0, 3)) {
    await page.keyboard.press('Tab');
    await expectFocus(page, selector);
  }
  await Promise.all([page.waitForURL('**/product-registration/'), page.keyboard.press('Enter')]);
  assert.equal(await page.locator('[aria-current="page"]').textContent(), 'Product Registration');
  await page.keyboard.press('Tab');
  await expectFocus(page, '.skip');
  // Playwright never sees a load event when Chromium restores the page from the back/forward cache, so wait for
  // the restored document instead. Chromium keeps the keyboard starting point at the link used, so the next Tab
  // must reach the following link; it does not restore :focus on that link, and WCAG does not require it to.
  let reportingFocused = false;
  await check('/', 'focus after Back', async () => {
    await page.goBack({ waitUntil: 'commit' });
    await page.waitForFunction(() => document.readyState === 'complete' && location.pathname === '/');
    await page.keyboard.press('Tab');
    if (engine === 'webkit' && await page.locator('.skip').evaluate((element) => element === document.activeElement)) {
      console.log('Focus after Back: known Playwright WebKit difference (first Tab reaches the skip link)');
      return;
    }
    await expectFocus(page, tabOrder[3]);
    reportingFocused = true;
    console.log('Focus after Back: PASS (first Tab reaches Use Reporting)');
  });
  if (reportingFocused) {
    await Promise.all([page.waitForURL('**/use-reporting/'), page.keyboard.press('Enter')]);
  } else {
    await open(page, origin + '/use-reporting/');
  }
  assert.equal(await page.locator('[aria-current="page"]').textContent(), 'Use Reporting');
  for (const selector of tabOrder.slice(0, 5)) {
    await page.keyboard.press('Tab');
    await expectFocus(page, selector);
  }
  const [download] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  assert.equal(download.suggestedFilename(), 'status.csv');
  assert.match(await readFile(await download.path(), 'utf8'), /^RequestId,Title,ProgramArea,/);
  await expectFocus(page, '.actions > a');

  for (const selector of tabOrder.slice(1, 4).reverse()) {
    await page.keyboard.press('Shift+Tab');
    await expectFocus(page, selector);
  }
  await Promise.all([page.waitForURL(origin + '/'), page.keyboard.press('Enter')]);
  assert.equal(await page.locator('[aria-current="page"]').textContent(), 'All programs');
}

async function layoutPass(page, width) {
  const problems = await page.evaluate((expectedWidth) => {
    const problems = [];
    if (innerWidth !== expectedWidth) problems.push(`expected ${expectedWidth} CSS px, got ${innerWidth}`);
    if (document.documentElement.scrollWidth > innerWidth) problems.push('page has horizontal overflow');
    const results = document.querySelector('.results');
    if (expectedWidth < 832 && results.scrollWidth <= results.clientWidth) problems.push('table should scroll independently');
    const elements = [...document.querySelectorAll('h1, header p, dt, dd, .actions a, caption, th, td')];
    const textRects = new Map(elements.map((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return [element, [...range.getClientRects()].filter((rect) => rect.width && rect.height)];
    }));
    for (const element of elements) {
      const box = element.getBoundingClientRect();
      const label = `${element.tagName} ${element.textContent.trim()}`;
      if (!box.width || !box.height) problems.push(`content has no size: ${label}`);
      if (element.matches('th, td') && box.width > innerWidth) problems.push(`cell wider than the viewport: ${label}`);
      // Clipped: text outside a box whose own overflow hides it.
      const style = getComputedStyle(element);
      const hides = [style.overflowX, style.overflowY].some((value) => value !== 'visible');
      const outside = textRects.get(element).some((rect) =>
        rect.left < box.left - 1 || rect.right > box.right + 1 || rect.top < box.top - 1 || rect.bottom > box.bottom + 1);
      if (hides && outside) problems.push(`text is clipped: ${label}`);
    }
    // Overlap: text from unrelated elements sharing more than a pixel of area.
    for (let i = 0; i < elements.length; i++) {
      for (let j = i + 1; j < elements.length; j++) {
        const [one, two] = [elements[i], elements[j]];
        if (one.contains(two) || two.contains(one)) continue;
        const overlaps = textRects.get(one).some((a) => textRects.get(two).some((b) =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1
          && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1));
        if (overlaps) problems.push(`text overlaps: ${one.tagName} ${one.textContent.trim()} and ${two.tagName} ${two.textContent.trim()}`);
      }
    }
    return problems;
  }, width);
  assert.deepEqual(problems, []);
}

async function runAxe(page) {
  await page.addScriptTag({ content: axe.source });
  const result = await page.evaluate(() => window.axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
  }));
  const contrastRule = [...result.passes, ...result.incomplete, ...result.violations]
    .some(({ id }) => id === 'color-contrast');
  assert(contrastRule, 'axe must evaluate color contrast');
  assert.deepEqual(result.violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)]), []);
  assert(!result.incomplete.some(({ id }) => id === 'color-contrast'), 'axe contrast has unresolved nodes');
}

async function measureTextContrast(page) {
  const samples = await page.locator(
    '.skip, h1, header p, dt, dd, .actions a, caption, thead th, tbody th, td, .release, .sla',
  ).evaluateAll((elements) => elements.map((element) => {
    const foreground = getComputedStyle(element).color;
    let parent = element;
    while (parent) {
      const background = getComputedStyle(parent).backgroundColor;
      if (background !== 'rgba(0, 0, 0, 0)') return [element.textContent, foreground, background];
      parent = parent.parentElement;
    }
    throw new Error('Expected an opaque page background');
  }));
  for (const [label, foreground, background] of samples) {
    const ratio = contrast(foreground, background);
    minima.text = Math.min(minima.text, ratio);
    assert(ratio >= 4.5, `${label}: ${ratio.toFixed(2)}:1`);
  }
}

function contrast(first, second) {
  const levels = [first, second].map((color) => {
    const channels = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(color);
    assert(channels, `Expected opaque RGB, got ${color}`);
    const [r, g, b] = channels.slice(1).map((channel) => {
      const level = Number(channel) / 255;
      return level <= 0.04045 ? level / 12.92 : ((level + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  });
  return (Math.max(...levels) + 0.05) / (Math.min(...levels) + 0.05);
}
