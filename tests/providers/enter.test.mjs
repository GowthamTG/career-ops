import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEnterJobs } from '../../providers/enter.mjs';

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
