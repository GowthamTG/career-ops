// @ts-check
/** @typedef {import('./_types.js').Provider} Provider */

// enter (https://enter.careers) — a Bengaluru recruiter whose roles are for
// unnamed client companies. There is no jobs API: every record is written into
// a lazy JS chunk, reached from the page's main bundle. Checked 2026-12-11.
//
//   - name: enter
//     provider: enter

const ORIGIN = 'https://enter.careers';
// Fields come in a different order from record to record, and some are missing,
// so each record is cut at its `{id,title` start and read key by key.
const START = /\{id:`([a-z0-9-]+)`,title:`([^`]+)`/g;

/** @param {string} js */
export function parseEnterJobs(js) {
  const starts = [...js.matchAll(START)];
  return starts.map((m, i) => {
    const record = js.slice(m.index, starts[i + 1]?.index ?? m.index + 3000);
    const field = (/** @type {string} */ key) => record.match(new RegExp(`[,{]${key}:\`([^\`]*)\``))?.[1] ?? '';
    const location = field('location');
    const remote = /remote/i.test(field('mode')) && !/remote/i.test(location);
    return {
      title: m[2],
      url: `${ORIGIN}/opportunities/${m[1]}`,
      company: 'Enter client (unnamed)',
      location: [location, remote ? 'Remote' : ''].filter(Boolean).join(' / '),
      description: field('experience') ? `Experience: ${field('experience')}` : '',
    };
  });
}

/** @type {Provider} */
export default {
  id: 'enter',

  async fetch(_entry, ctx) {
    const get = (/** @type {string} */ path) => ctx.fetchText(ORIGIN + path, { redirect: 'error' });
    const main = (await get('/opportunities/')).match(/\/assets\/index-[\w-]+\.js/)?.[0];
    if (!main) throw new Error('enter: no main bundle on /opportunities/');
    const chunk = (await get(main)).match(/Opportunities-[\w-]+\.js/)?.[0];
    if (!chunk) throw new Error('enter: no Opportunities chunk in the main bundle');
    const jobs = parseEnterJobs(await get(`/assets/${chunk}`));
    if (!jobs.length) throw new Error('enter: job records changed shape');
    return jobs;
  },
};
