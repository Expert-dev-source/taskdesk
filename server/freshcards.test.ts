// Fresh runs' open question cards (freshcards.ts): two jobs' cards waiting at once keep separate routing,
// so an answer goes to the session that asked it, in either order. Old saved state (one run) still reads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshCardRuns, takeFreshCard, withFreshCard } from './freshcards.ts';
import type { FreshRun } from './store.ts';

const run = (jobId: string, sessionId: string): FreshRun => ({ jobId, sessionId, lastUuid: null, startedAt: 100 });
const a = run('job-a', 'session-a');
const b = run('job-b', 'session-b');

test('a second fresh job ending with a card does not discard the first job\'s entry', () => {
  let cards = withFreshCard(null, a, new Set(['session-a']));
  assert.deepEqual(cards, [a]);
  // Job B fires while A's card is still open and also ends with a card.
  cards = withFreshCard(cards, b, new Set(['session-a', 'session-b']));
  assert.deepEqual(cards, [a, b]);
});

test('answers route to the session that asked, in either order', () => {
  const both = [a, b];
  // Answer the older card (A) first: A resumes, B keeps waiting.
  const firstA = takeFreshCard(both, 'session-a', new Set(['session-b']));
  assert.equal(firstA.run, a);
  assert.deepEqual(firstA.rest, [b]);
  const thenB = takeFreshCard(firstA.rest, 'session-b', new Set());
  assert.equal(thenB.run, b);
  assert.equal(thenB.rest, null);
  // Answer B first, then A: same routing.
  const firstB = takeFreshCard(both, 'session-b', new Set(['session-a']));
  assert.equal(firstB.run, b);
  assert.deepEqual(firstB.rest, [a]);
  assert.equal(takeFreshCard(firstB.rest, 'session-a', new Set()).run, a);
});

test('a single fresh run still works, and a run ending without a card leaves nothing', () => {
  const cards = withFreshCard(null, a, new Set(['session-a']));
  assert.equal(takeFreshCard(cards, 'session-a', new Set()).run, a);
  assert.equal(withFreshCard(null, a, new Set()), null);
  // A card from the task's own session (no freshSession) never resumes a fresh run.
  assert.equal(takeFreshCard(cards, undefined, new Set(['session-a'])).run, null);
});

test('old saved state with one run object reads as a one-entry list', () => {
  assert.deepEqual(freshCardRuns(a), [a]);
  assert.deepEqual(freshCardRuns(null), []);
  assert.deepEqual(freshCardRuns(undefined), []);
  // And it upgrades in place when the next fresh run ends.
  assert.deepEqual(withFreshCard(a, b, new Set(['session-a', 'session-b'])), [a, b]);
  assert.equal(takeFreshCard(a, 'session-a', new Set()).run, a);
});

test('entries whose card closed drop out instead of leaking', () => {
  // A's card was answered or closed before B ended: only B remains.
  assert.deepEqual(withFreshCard([a], b, new Set(['session-b'])), [b]);
  // Answering B after A's card closed leaves nothing behind.
  assert.equal(takeFreshCard([a, b], 'session-b', new Set()).rest, null);
  // The same session ending again refreshes its entry, never duplicates it.
  const a2 = { ...a, startedAt: 200 };
  assert.deepEqual(withFreshCard([a, b], a2, new Set(['session-a', 'session-b'])), [b, a2]);
});
