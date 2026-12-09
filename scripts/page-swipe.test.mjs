import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({ entryPoints: ['src/lib/pageSwipe.ts'], bundle: true, format: 'esm', write: false });
const { adjacentPage, lockSwipeAxis, swipeStep } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const start = { x: 150, y: 200, time: 0 };
const release = (dx, dy, time) => ({ x: start.x + dx, y: start.y + dy, time });

test('short deliberate swipes and flicks reveal the neighbor on the correct side', () => {
  const tabs = ['today', 'birthdays', 'calendar'];
  const flickLeft = swipeStep(null, start, release(-18, 2, 40));
  const dragRight = swipeStep('horizontal', start, release(30, 5, 450));
  assert.equal(tabs[adjacentPage(1, tabs.length, flickLeft)], 'calendar');
  assert.equal(tabs[adjacentPage(1, tabs.length, dragRight)], 'today');
  assert.equal(adjacentPage(0, tabs.length, dragRight), 0);
  assert.equal(adjacentPage(2, tabs.length, flickLeft), 2);
});

test('vertical scroll stays locked and shorter accidental motion does not turn the page', () => {
  const axis = lockSwipeAxis(null, start, release(4, 18, 30));
  assert.equal(axis, 'vertical');
  assert.equal(swipeStep(axis, start, release(-70, 24, 95)), 0);
  assert.equal(swipeStep(null, start, release(22, 6, 220)), 0);
  assert.equal(swipeStep(null, start, release(-13, 1, 30)), 0);
  assert.equal(swipeStep(null, start, release(34, 33, 80)), 0);
});
