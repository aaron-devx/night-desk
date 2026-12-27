// Clicks, taps and swipes through the whole desk, on a computer and on a phone.
// The page sees window.__hold and leaves the clock to us: run(seconds) moves time forward without drawing.
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const { server, url } = await serve(); let bad = 0;
const ok = (name, pass) => { console.log(pass ? '  ok  ' : '  FAIL', name); if (!pass) bad++; };
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });

const visit = async (name, options, steps) => {
  const context = await browser.newContext(options), p = await context.newPage(), lines = [];
  p.on('pageerror', e => ok(`${name}: ${e.message}`, false));
  await p.addInitScript(() => { window.__hold = true; }); await p.goto(url); await p.waitForFunction('window.ready', null, { timeout: 60000 });
  const run = s => p.evaluate(s => { for (let i = 0; i < s * 30; i++) desk.step(1 / 30); }, s);
  const state = () => p.evaluate(() => ({ title: document.getElementById('title').textContent, open: !document.getElementById('panel').hidden, lit: desk.lit, tall: document.getElementById('panel').classList.contains('tall') }));
  const at = id => p.evaluate(id => { // where a thing is on the screen
    const v = new desk.cam.position.constructor(), d = desk.desk;
    if (id === 'cat') desk.cat.toWorld(desk.cat.S.headAt, v); else if (id === 'yarn') v.copy(desk.yarn.ball.position); else if (id === 'lamp') d.lamp.spot.getWorldPosition(v); else if (id === 'laptop') { d.laptop.screen.getWorldPosition(v); v.y += .5; } else d.hot.find(h => h.id === id).obj.getWorldPosition(v);
    if (id === 'about') v.x += .7; v.project(desk.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
  }, id);
  await steps({ p, run, state, at, context });
  ok(`${name}: no text under 13px`, await p.evaluate(() => ![...document.querySelectorAll('body *')].some(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13)));
  ok(`${name}: every link and button is at least 44px high`, await p.evaluate(() => ![...document.querySelectorAll('a, button')].some(e => e.offsetParent && e.getBoundingClientRect().height < 44)));
  ok(`${name}: nothing scrolls sideways`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await context.close(); return lines;
};

await Promise.all([
  visit('computer', { viewport: { width: 1280, height: 760 } }, async ({ p, run, state, at }) => {
    await p.mouse.click(800, 260); await run(2.5); ok('computer: a click in the dark turns the lamp on', (await state()).lit);
    for (const [id, title] of [['hexfront', 'HexFront'], ['pawshrine', 'Paw Shrine'], ['kursoko', 'KursoKo'], ['more', '19 more projects'], ['about', 'Aaron Mecate'], ['contact', 'Say hello']]) {
      await p.mouse.click(...await at(id)); await run(1.6); ok(`computer: click ${id}`, (await state()).title === title && (await state()).open); await p.keyboard.press('Escape'); await run(1.5); ok('computer: Escape puts it back', !(await state()).open);
    }
    await p.mouse.move(...await at('horizons')); await run(.3); ok('computer: the name shows on hover', await p.evaluate(() => document.getElementById('label').classList.contains('on')));
    await p.mouse.click(...await at('cat')); await run(.4); ok('computer: the cat can be petted', ['pet', 'stretch'].includes(await p.evaluate(() => desk.brain.state)));
    await p.click('#nav a[href="#tools"]'); await run(1); ok('computer: Tools opens Gate-MCP', (await state()).title === 'Gate-MCP'); await p.click('#next'); ok('computer: Next', (await state()).title === 'KursoKo'); await p.goBack(); await run(.3); ok('computer: the back button works', (await state()).title === 'Gate-MCP');
    await p.keyboard.press('Escape'); await run(1.5); await p.mouse.click(...await at('lamp')); await run(1); ok('computer: a click on the lamp turns it off', !(await state()).lit);
  }),
  visit('phone', { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async ({ p, run, state, at, context }) => {
    const cdp = await context.newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const swipe = async (x0, y0, x1, y1) => { await touch('touchStart', x0, y0); for (let i = 1; i <= 8; i++) { await touch('touchMove', x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8); await p.waitForTimeout(16); } await touch('touchEnd'); await p.waitForTimeout(450); };
    const pan = () => p.evaluate(() => desk.cam.position.x);
    await p.tap('#light'); await run(8); const x = await pan(); await swipe(300, 420, 120, 420); await run(1.5); ok('phone: a swipe looks along the desk', await pan() > x + 1);
    await p.touchscreen.tap(...await at('hexfront')); await run(1.6); ok('phone: tap a game case', (await state()).title === 'HexFront');
    await swipe(300, 560, 120, 566); ok('phone: swipe the sheet for the next one', (await state()).title === 'Horizons'); await swipe(100, 560, 290, 566); ok('phone: and back', (await state()).title === 'HexFront');
    await p.evaluate(() => { location.hash = 'about'; }); await run(1.5); await swipe(200, 640, 200, 520); ok('phone: pull the sheet up', (await state()).tall);
    await swipe(200, 180, 200, 420); ok('phone: flick it down to half', (await state()).open && !(await state()).tall); await swipe(200, 470, 200, 640); await run(1); ok('phone: flick again to put it back', !(await state()).open);
  }),
]);
await browser.close(); server.close(); console.log(bad ? `${bad} failed` : 'all good'); process.exit(bad ? 1 : 0);
