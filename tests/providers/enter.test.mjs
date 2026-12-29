import { test } from 'node:test';
import assert from 'node:assert/strict';
import enter, { parseEnterJobs } from '../../providers/enter.mjs';

test('enter: reads job records out of the bundle', () => {
  const js = 'x=[{id:`founding-backend-engineer`,title:`Founding Backend Engineer`,experience:`4+ years`,location:`Bengaluru`,mode:`Work from office / Remote`,salary:`x`}]';
  assert.deepEqual(parseEnterJobs(js), [{
    title: 'Founding Backend Engineer',
    url: 'https://enter.careers/opportunities/founding-backend-engineer',
    company: 'Enter client (unnamed)',
    location: 'Bengaluru / Remote',
    description: 'Experience: 4+ years',
  }]);
  const reordered = parseEnterJobs('{id:`a`,title:`A`,location:`Mumbai`,experience:`5 years`},{id:`b`,title:`B`,mode:`Remote`}');
  assert.deepEqual(reordered.map((j) => [j.location, j.description]), [['Mumbai', 'Experience: 5 years'], ['Remote', '']]);
  assert.deepEqual(parseEnterJobs('nothing'), []);
});

const landing = '<script src="/assets/index-a_B2.js"></script>';
const main = 'import("./Opportunities-2_ab.js")';

test('enter: fetches only same-origin assets, filters incomplete records and refuses redirects', async () => {
  assert.equal(enter.id, 'enter');
  const assets = new Map([
    ['https://enter.careers/opportunities/', landing],
    ['https://enter.careers/assets/index-a_B2.js', main],
    ['https://enter.careers/assets/Opportunities-2_ab.js',
      '[{title:`No ID`},{id:`empty`,title:``},{id:`eng-2`,title:`Engineer`,location:`Remote`,mode:`Remote`}]'],
  ]);
  const calls = [];
  const jobs = await enter.fetch({}, {
    async fetchText(url, opts) {
      calls.push(url);
      assert.equal(opts.redirect, 'error');
      return assets.get(url);
    },
  });
  assert.deepEqual(calls, [...assets.keys()]);
  assert.deepEqual(jobs, [{
    title: 'Engineer', company: 'Enter client (unnamed)', location: 'Remote',
    url: 'https://enter.careers/opportunities/eng-2', description: '',
  }]);
});

test('enter: reports which asset changed shape and propagates request failures', async () => {
  for (const [responses, message] of [
    [['<html></html>'], /main bundle/i],
    [[landing, 'import("./Home.js")'], /Opportunities chunk/i],
    [[landing, main, 'const records = [{newId:1}]'], /records changed shape/i],
  ]) {
    await assert.rejects(enter.fetch({}, { fetchText: async () => responses.shift() }), message);
  }
  const error = new Error('request budget exhausted');
  await assert.rejects(enter.fetch({}, { fetchText: async () => { throw error; } }), (e) => e === error);
});
