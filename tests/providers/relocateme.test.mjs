import { test } from 'node:test';
import assert from 'node:assert/strict';
import relocate, { parseRelocatePage } from '../../providers/relocateme.mjs';

const base = 'https://relocate.me/international-jobs';
const path = (id) => `/germany/berlin/acme/engineer-${id}`;
const card = (href, title = 'R&amp;D Engineer') =>
  `<p>Acme &amp; Co</p><div class="job__title"><a href="${href}"><b>${title}</b> in Berlin </a></div>`;

test('relocateme: rejects incomplete cards, promotions, non-job paths and foreign hosts', () => {
  assert.deepEqual(parseRelocatePage([
    card('', 'No link'), card(path(1), '  '), card('/about'),
    card('/germany/berlin/the-global-move/newsletter-123'),
    card(`//elsewhere.example${path(3)}`),
  ].join('')), []);
});

test('relocateme: normalizes cards, deduplicates overlapping pages and stops on repeats', async () => {
  assert.equal(relocate.id, 'relocateme');
  const calls = [];
  const pages = [card(path(1)), card(path(1)) + card(path(2)), card(path(2))];
  const jobs = await relocate.fetch({}, {
    async fetchText(url, opts) {
      calls.push(url);
      assert.equal(opts.redirect, 'error');
      return pages.shift();
    },
  });
  assert.deepEqual(calls, [base, base + '?page=2', base + '?page=3']);
  assert.deepEqual(jobs, [1, 2].map((id) => ({
    title: 'R&D Engineer', company: 'Acme & Co', location: 'Berlin',
    url: 'https://relocate.me' + path(id),
  })));
});

test('relocateme: stops at empty results and propagates a failed second request', async () => {
  let calls = 0;
  assert.deepEqual(await relocate.fetch({}, {
    async fetchText() { calls++; return '<main>No openings</main>'; },
  }), []);
  assert.equal(calls, 1);
  const error = new Error('request budget exhausted');
  await assert.rejects(relocate.fetch({}, {
    async fetchText(url) {
      if (url === base) return card(path(1));
      throw error;
    },
  }), (e) => e === error);
});

test('relocateme: respects configured, default and absolute page limits', async () => {
  for (const [entry, limit] of [[{ max_pages: 2 }, 2], [{}, 8], [{ max_pages: 999 }, 40]]) {
    let calls = 0;
    const jobs = await relocate.fetch(entry, {
      async fetchText() {
        assert.ok(++calls <= limit);
        return card(path(calls));
      },
    });
    assert.equal(jobs.length, limit);
  }
});

test('relocateme: a one-page probe never fetches a second page', async () => {
  const calls = [];
  await relocate.fetch({ max_pages: 4 }, {
    maxPages: 1,
    async fetchText(url) { calls.push(url); return card(path(1)); },
  });
  assert.deepEqual(calls, [base]);
});

test('relocateme: a blank response or a changed selector cannot masquerade as an empty board', async () => {
  for (const html of ['  ', `<article><a href="${path(1)}">Engineer</a></article>`]) {
    await assert.rejects(relocate.fetch({}, { fetchText: async () => html }), /relocateme: /);
  }
  const promo = card('/germany/berlin/the-global-move/newsletter-123');
  assert.deepEqual(await relocate.fetch({}, { fetchText: async () => promo }), []);
});
