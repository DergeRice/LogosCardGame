import {test, expect} from './fixtures.js';

test.use({viewport: {width: 402, height: 874}, isMobile: true, hasTouch: true});

test('phone cutout clears the game header and score panel', async ({page}) => {
  await page.goto('/');
  const identity = page.locator('.hub-identity').first();
  await expect(identity).toBeVisible();
  await page.addStyleTag({content: ':root{--game-safe-top:62px;--game-safe-bottom:34px}'});
  await expect.poll(async () => (await identity.boundingBox())?.y ?? 0).toBeGreaterThanOrEqual(62);
  const tabs = await page.locator('.hub-tabs').boundingBox();
  expect(tabs!.y + tabs!.height).toBeLessThanOrEqual(840);
  await page.getByRole('button', {name:'AI 연습'}).tap({timeout: 15000});
  const scores = page.locator('.battle .table-scoreboard');
  await expect(scores).toBeVisible({timeout: 20000});
  expect((await scores.boundingBox())!.y).toBeGreaterThanOrEqual(62);
  await page.addStyleTag({content: ':root{--game-safe-top:0px}'});
  await expect.poll(async () => (await scores.boundingBox())?.y).toBe(8);
});
