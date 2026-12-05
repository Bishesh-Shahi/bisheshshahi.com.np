import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validatePublications,
  visiblePublications,
  splitAuthors,
  formatDay,
  parseScholarPaste,
  mergePublications,
} from '../../src/lib/publications.ts';

const real = JSON.parse(readFileSync(new URL('../../src/data/publications.json', import.meta.url), 'utf8'));

const PASTE = `Bishesh Shahi
Data Engineer
Follow
Title	Cited by	Year
Smart IoT egg incubator system with machine learning for damaged egg detection
A Giri, SR Das, AZMJU Joy, M Khadgi, …
International Conference on WorldS4, 236–245
26	2025
Emotion Detection at Lightning Speed: Leveraging YOLOv11 for Facial Expression Analysis
M Khadgi, B Shahi, A Giri
Some other venue
	2025
Emotion Detection at Lightning Speed: Leveraging YOLOv11 for Facial Expression Analysis
B Shahi, M Khadgi
Proceedings of International Conference on Computational Technologies for …
2
2026
A brand new paper on streaming
B Shahi
2027
Show more
Help Privacy Terms`;

test('the committed publications file is valid and has no duplicate titles', () => {
  const file = validatePublications(real);
  const titles = file.publications.map((p) => p.title.toLowerCase());
  assert.equal(new Set(titles).size, titles.length);
  assert.equal(titles.filter((t) => t.startsWith('emotion detection')).length, 1);
});

test('validation explains what is wrong', () => {
  assert.throws(() => validatePublications({ ...real, citationsAsOf: 'Dec 5' }), /citationsAsOf must be YYYY-MM-DD/);
  const bad = structuredClone(real);
  bad.publications[0].url = 'javascript:alert(1)';
  assert.throws(() => validatePublications(bad), /publications\[0\]\.url must be an https URL/);
});

test('visible list hides hidden entries and sorts newest, then most cited', () => {
  const file = structuredClone(real);
  file.publications[0].hidden = true;
  const list = visiblePublications(file);
  assert.equal(list.length, real.publications.length - 1);
  for (let i = 1; i < list.length; i++) {
    const [a, b] = [list[i - 1], list[i]];
    assert.ok(a.year > b.year || (a.year === b.year && a.citations >= b.citations));
  }
});

test('my name is picked out of the author list, other names are not', () => {
  const parts = splitAuthors('J Shakya, P Dhungana, M Giri, B Shahi');
  assert.deepEqual(parts.filter((p) => p.me).map((p) => p.text.trim()), ['B Shahi']);
  assert.equal(parts.map((p) => p.text).join(''), 'J Shakya, P Dhungana, M Giri, B Shahi');
  assert.equal(splitAuthors('Bishesh Shahi').at(0).me, true);
  assert.equal(splitAuthors('R Shahi, A Giri').some((p) => p.me), false);
});

test('dates read naturally', () => {
  assert.equal(formatDay('2026-12-05'), '5 December 2026');
});

test('parses a copied Scholar profile: header, empty and split citation cells, trailing junk', () => {
  const papers = parseScholarPaste(PASTE);
  assert.equal(papers.length, 4);
  assert.deepEqual(papers[0], {
    title: 'Smart IoT egg incubator system with machine learning for damaged egg detection',
    authors: 'A Giri, SR Das, AZMJU Joy, M Khadgi, …',
    venue: 'International Conference on WorldS4, 236–245',
    year: 2025,
    citations: 26,
  });
  assert.equal(papers[1].citations, 0);
  assert.equal(papers[2].citations, 2);
  assert.equal(papers[2].year, 2026);
  assert.equal(papers[3].venue, '');
});

test('merge updates counts, keeps hand edits, drops the Scholar duplicate, adds and reports', () => {
  const existing = structuredClone(real);
  existing.publications[0].note = 'hand-written note';
  const { file, added, updated, skippedDuplicates, missing } = mergePublications(existing, parseScholarPaste(PASTE), '2027-01-02');
  assert.equal(file.citationsAsOf, '2027-01-02');
  const egg = file.publications.find((p) => p.title.startsWith('Smart IoT'));
  assert.equal(egg.citations, 26);
  assert.equal(egg.url, real.publications[0].url);
  assert.equal(egg.note, 'hand-written note');
  // the duplicate with the year that matches the existing entry wins
  const emotion = file.publications.filter((p) => p.title.startsWith('Emotion'));
  assert.equal(emotion.length, 1);
  assert.equal(emotion[0].year, 2026);
  assert.equal(emotion[0].authors, 'B Shahi, M Khadgi');
  assert.deepEqual(skippedDuplicates, [`${emotion[0].title} (2025)`]);
  assert.deepEqual(added, ['A brand new paper on streaming']);
  assert.equal(file.publications.find((p) => p.title.startsWith('A brand new')).url, real.profileUrl);
  assert.ok(updated.includes(egg.title));
  // papers not in the paste are kept, never silently deleted
  assert.equal(missing.length, real.publications.length - 2);
  assert.equal(file.publications.length, real.publications.length + 1);
  validatePublications(file);
});
