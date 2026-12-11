import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import axe from 'axe-core';
import { JSDOM } from 'jsdom';

const site = resolve(process.argv[2] ?? '.local/site');
const httpOrigin = process.env.STATUS_ORIGIN;
const resources = httpOrigin
  ? async (file) => {
      const response = await fetch(new URL(file, httpOrigin));
      assert.equal(response.status, 200, file);
      return response.text();
    }
  : (file) => readFile(resolve(site, file), 'utf8');

const css = await resources('status.css');
const pages = [
  ['index.html', '/', 4, 'All programs'],
  ['product-registration/index.html', '/product-registration/', 2, 'Product Registration'],
  ['use-reporting/index.html', '/use-reporting/', 2, 'Use Reporting'],
];
let minimumContrast = Infinity;

for (const [file, route, rowCount, program] of pages) {
  const url = new URL(route, httpOrigin ?? 'http://localhost');
  const dom = new JSDOM(await resources(httpOrigin ? route : file), { url, runScripts: 'outside-only' });
  try {
    const { window } = dom;
    const { document } = window;
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    assert.equal(document.title, `Regulatory change requests | ${program}`);
    assert.equal(document.querySelector('nav a[aria-current="page"]')?.getAttribute('href'), route);
    assert.equal(document.querySelectorAll('tbody tr').length, rowCount);
    assert.equal(document.querySelector('main').id, 'main');
    assert.equal(document.querySelector('.skip').getAttribute('href'), '#main');

    window.eval(axe.source);
    const result = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      rules: { 'color-contrast': { enabled: false } },
    });
    assert.equal(result.violations.length, 0, result.violations
      .map(({ id, nodes }) => `${id}: ${nodes.map(node => node.target.join(' ')).join(', ')}`)
      .join('\n'));

    for (const selector of ['.skip', 'h1', 'header p', 'dt', 'dd', 'nav a', '.actions > a', 'caption', 'thead th', 'tbody th', 'td', '.release', '.sla']) {
      for (const element of document.querySelectorAll(selector)) {
        const foreground = window.getComputedStyle(element).color;
        const background = opaqueBackground(window, element);
        const ratio = contrast(foreground, background);
        minimumContrast = Math.min(minimumContrast, ratio);
        assert(ratio >= 4.5, `${selector}: ${foreground} on ${background}`);
      }
    }
  } finally {
    dom.window.close();
  }
}

const csv = await resources('status.csv');
assert.match(csv, /^RequestId,Title,ProgramArea,/);
assert.equal(csv.trimEnd().split('\r\n').length, 5);
const mode = httpOrigin ? 'HTTP' : 'generated files';
console.log(`Status report (${mode}): PASS (page titles, program filters, and CSV)`);
console.log(`axe-core ${axe.version} via jsdom: PASS (no structural violations; minimum static text contrast ${minimumContrast.toFixed(2)}:1)`);

function opaqueBackground(window, element) {
  for (let node = element; node; node = node.parentElement) {
    const color = window.getComputedStyle(node).backgroundColor;
    if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent' && color !== '') return color;
  }
  return 'rgb(255, 255, 255)';
}

function contrast(first, second) {
  const levels = [luminance(first), luminance(second)];
  return (Math.max(...levels) + 0.05) / (Math.min(...levels) + 0.05);
}

function luminance(color) {
  const channels = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(color);
  assert(channels, `Expected an opaque color, got ${color}`);
  const [red, green, blue] = channels.slice(1).map((channel) => {
    const level = Number(channel) / 255;
    return level <= 0.04045 ? level / 12.92 : ((level + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
