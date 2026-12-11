import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { handle } from './index';
import { PGlite } from '@electric-sql/pglite';
import schema from '../convex/schema';
import { Db, loadColumns, pgTable } from './db';
import { call, init, setConnector } from './runtime';
import { hashPin } from '../convex/posLib';
import { DELIVERY_ENABLED } from '../shared/onlineDelivery';
import { buildSlots, DEFAULT_ONLINE_CONFIG } from '../src/lib/onlineOrdering';

const snake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const STORAGE: Record<string, string> = { imageStorageId: 'image_storage_path', coverImageStorageId: 'cover_image_storage_path', slipStorageId: 'slip_storage_path' };

let failed = 0;
const check = (name: string, ok: boolean, extra?: unknown) => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` ${JSON.stringify(extra)}`}`);
};

async function main() {
  const db = new PGlite();
  const ddl = readFileSync('supabase/schema.sql', 'utf8')
    .replace('create extension if not exists pgcrypto;', 'create schema if not exists storage; create table if not exists storage.buckets (id text primary key, name text, public boolean);');
  await db.exec(ddl);

  const parsers = { 1700: (s: string) => parseFloat(s), 20: (s: string) => Number(s), 1184: (s: string) => Date.parse(s) };
  const exec = (sql: string, params?: unknown[]) => db.query(sql, params as any[], { parsers } as any) as any;
  setConnector(async () => ({ query: exec, release() {} }));
  await init();
  await loadColumns(exec);

  const cols = await db.query<{ table_name: string; column_name: string }>(`select table_name, column_name from information_schema.columns where table_schema='public'`);
  const have = new Set(cols.rows.map((r) => `${r.table_name}.${r.column_name}`));
  const missing: string[] = [];
  for (const [t, def] of Object.entries<any>((schema as any).tables)) {
    for (const f of Object.keys(def.validator.fields)) {
      const c = STORAGE[f] ?? snake(f);
      if (!have.has(`${pgTable(t)}.${c}`)) missing.push(`${t}.${f} -> ${pgTable(t)}.${c}`);
    }
  }
  check('every Convex field has a Postgres column', missing.length === 0, missing);

  const raw = new Db(exec, async () => []);
  const catId = await raw.insert('menuCategories', { name: 'Rice', sortOrder: 1 });
  const menuId = await raw.insert('menus', {
    title: 'Tom Yum Fried Rice', category: 'Rice', heat: 'Medium', available: true, sortOrder: 5,
    imageStorageId: 'abc.webp', prices: { takeaway: 20, dineIn: 21, delivery: 25 },
    tags: ['spicy'], variants: [{ label: 'Chicken', prices: { takeaway: 1, dineIn: 2, delivery: 3 } }],
  });
  const m = await raw.get('menus', menuId);
  check('doc round trip (json, array, storage id, numeric)', m?.prices?.dineIn === 21 && m.tags?.[0] === 'spicy' && m.imageStorageId === 'abc.webp' && m.sortOrder === 5 && typeof m._creationTime === 'number', m);

  await raw.patch('menus', menuId, { featured: true, description: undefined });
  const byFeatured = await raw.query('menus').withIndex('by_featured', (q: any) => q.eq('featured', true)).collect();
  check('patch + withIndex eq', byFeatured.length === 1);
  const byCat = await raw.query('menus').withIndex('by_category_and_available', (q: any) => q.eq('category', 'Rice').eq('available', true)).first();
  check('compound index', byCat?._id === menuId);
  const filtered = await raw.query('menus').filter((q: any) => q.eq(q.field('imageStorageId'), 'abc.webp')).collect();
  check('filter expression', filtered.length === 1);
  const search = await raw.query('menus').withSearchIndex('search_menu', (q: any) => q.search('title', 'tom yum').eq('available', true)).take(5);
  check('search index', search.length === 1);

  const listed = await call('menus:listAll', {}, { external: true });
  check('menus:listAll', Array.isArray(listed) && listed.length === 1 && String(listed[0].storageImageUrl).includes('abc.webp'), listed);

  await raw.insert('siteInfo', { key: 'admin_pin', value: 'secret' });
  const bad = await call('posAuth:loginAdmin', { password: 'nope' }, { external: true });
  const good = await call('posAuth:loginAdmin', { password: 'secret' }, { external: true });
  check('admin login', bad === null && good?.role === 'ADMIN' && !!good.token, good);
  const who = await call('posAuth:whoami', { token: good.token }, { external: true });
  check('session whoami', who?.role === 'ADMIN', who);

  await raw.insert('staffPins', { name: 'Kao', pinHash: await hashPin('1234'), role: 'CASHIER' });
  const staff = await call('posAuth:loginPin', { pin: '1234' }, { external: true });
  check('pin login', staff?.role === 'CASHIER' && staff.name === 'Kao', staff);
  await call('posAuth:logout', { token: staff.token }, { external: true });
  const after = await call('posAuth:whoami', { token: staff.token }, { external: true });
  check('logout deletes session', after === null, after);

  const flourId = await raw.insert('stockItems', { name: 'Rice', unit: 'g', currentStock: 1000, costPerUnit: 0.01 });
  await raw.insert('recipes', { menuId, stockItemId: flourId, quantity: 200 });
  const shiftId = await raw.insert('shifts', { startedAt: Date.now(), startingCash: 100, totalSales: 0, status: 'open' });
  const cashier = await call('posAuth:loginPin', { pin: '1234' }, { external: true });
  const orderId = crypto.randomUUID();
  const placed = await call('posOrders:processOrder', {
    token: cashier.token, orderId, subtotal: 42, tax: 4.2, total: 46.2, paymentMethod: 'cash', orderType: 'dine_in', shiftId,
    items: [{ product_id: menuId, quantity: 2 }],
  }, { external: true });
  const stockAfter = await raw.get('stockItems', flourId);
  const shiftAfter = await raw.get('shifts', shiftId);
  const items = await raw.query('posOrderItems').collect();
  check('processOrder places order', placed?.[0]?.order_id === orderId && items.length === 1 && items[0].quantity === 2, { placed, items });
  check('stock deducted atomically', stockAfter?.currentStock === 600, stockAfter);
  check('shift sales bumped', shiftAfter?.totalSales === 46.2, shiftAfter);
  const fetched = await call('posOrders:getOrder', { token: cashier.token, id: orderId }, { external: true });
  check('getOrder returns order', !!fetched, fetched);

  const webItem = { product_id: menuId, quantity: 1 };
  const expectRejected = async (name: string, args: Record<string, unknown>) => {
    try {
      await call(name, args, { external: true });
      return false;
    } catch (error) {
      return /DELIVERY_DISABLED/.test(String(error));
    }
  };
  if (!DELIVERY_ENABLED) {
    check('online checkout rejects paused delivery', await expectRejected('posOrders:placeOnlineOrder', { p: {
      order_id: crypto.randomUUID(), order_type: 'delivery', customer_name: 'Delivery test', phone: '0400000000',
      address: 'Test address', items: [webItem],
    } }));
    check('legacy storefront checkout rejects paused delivery', await expectRejected('posOrders:placeWebstoreOrder', {
      orderId: crypto.randomUUID(), orderType: 'delivery', items: [webItem],
    }));
  }
  const pickupId = crypto.randomUUID();
  const pickup = await call('posOrders:placeWebstoreOrder', { orderId: pickupId, orderType: 'takeaway', items: [webItem] }, { external: true });
  check('legacy public pickup checkout is still allowed', pickup.order_id === pickupId, pickup);
  const slot = buildSlots(DEFAULT_ONLINE_CONFIG, new Date(), { delivery: false, lunch: false })[0]?.times[0]?.iso;
  const onlinePickupId = crypto.randomUUID();
  const onlinePickup = await call('posOrders:placeOnlineOrder', { p: {
    order_id: onlinePickupId, order_type: 'takeaway', customer_name: 'Pickup test', phone: '0400000000',
    scheduled_for: slot, items: [webItem],
  } }, { external: true });
  check('online scheduled pickup is still allowed without delivery fees',
    onlinePickup.order_id === onlinePickupId && onlinePickup.delivery_fee === 0 && onlinePickup.scheduled_for === slot, onlinePickup);

  const meat = { name: 'Select meat', required: true, options: [{ name: 'Chicken', priceAdjustment: 0 }] };
  const oldExtras = { name: 'Optional extras', multiple: true, options: [{ name: 'Extra Chicken', priceAdjustment: 0 }] };
  const combo = 'Lunch Combo (+ 2-piece entrée + drink)';
  const lunchId = await raw.insert('menus', {
    title: 'Lunch test', category: 'Lunch Menu', heat: 'Mild', available: true, description: 'Choice of chicken. Add fried egg +$4.',
    variants: [
      { label: 'Lunch Menu', prices: { takeaway: 14.90, dineIn: 14.90, delivery: 14.90 } },
      { label: combo, prices: { takeaway: 19.90, dineIn: 19.90, delivery: 19.90 } },
    ],
    customizations: [meat, oldExtras],
  });
  const dinnerId = await raw.insert('menus', {
    title: 'Dinner test', category: 'Noodles', heat: 'Mild', available: true,
    prices: { takeaway: 19.90, dineIn: 19.90, delivery: 19.90 },
    customizations: [meat, { ...oldExtras, options: [{ name: 'Extra Chicken', priceAdjustment: 4 }] }],
  });
  const lunchChoices = ['Package: ' + combo, 'Select meat: Chicken', 'Choose 1 entrée (2 pieces): Chicken Satay', 'Choose 1 drink: Coconut Juice'];
  const lunchLine = (modifiers = lunchChoices) => ({ product_id: lunchId, quantity: 1, modifiers });
  const placeLunch = (modifiers = lunchChoices, scheduled_for?: string) => call('posOrders:placeOnlineOrder', { p: {
    order_id: crypto.randomUUID(), order_type: 'takeaway', customer_name: 'Lunch test', phone: '0400000000',
    scheduled_for, items: [lunchLine(modifiers)],
  } }, { external: true });
  const rejects = async (action: () => Promise<unknown>, code: string) => {
    try { await action(); return false; } catch (error) { return String(error).includes(code); }
  };
  const decNow = Date.parse('2026-12-10T07:47:00Z');
  const realNow = Date.now;
  try {
    Date.now = () => decNow;
    check('unflagged Lunch Menu cannot be ordered ASAP at 18:47 Melbourne',
      await rejects(() => placeLunch(), 'LUNCH_PREORDER_ONLY'));
    check('stale Lunch extras rejected even before catalog migration', await rejects(
      () => placeLunch([...lunchChoices, 'Optional extras: Extra Chicken'], '2026-12-11T01:00:00Z'), 'INVALID_LUNCH_OPTION'));
    check('scheduled lunch at 10:59 and 15:00 Melbourne rejected',
      await rejects(() => placeLunch(lunchChoices, '2026-12-10T23:59:00Z'), 'LUNCH_SLOT_INVALID')
      && await rejects(() => placeLunch(lunchChoices, '2026-12-11T04:00:00Z'), 'LUNCH_SLOT_INVALID'));
    check('old guest webstore cannot bypass Lunch window', await rejects(() => call('posOrders:placeWebstoreOrder', {
      orderId: crypto.randomUUID(), orderType: 'takeaway', items: [lunchLine()],
    }, { external: true }), 'LUNCH_SLOT_INVALID'));
    check('staff POS cannot place dinner-time Lunch', await rejects(() => call('posOrders:processOrder', {
      token: cashier.token, orderId: crypto.randomUUID(), subtotal: 19.90, tax: 0, total: 19.90, paymentMethod: 'cash',
      orderType: 'takeaway', items: [lunchLine()],
    }, { external: true }), 'LUNCH_SLOT_INVALID'));
    const migration = readFileSync('supabase/migrations/20261210080000_vermont_lunch_catalog.sql', 'utf8');
    await db.exec(migration);
    await db.exec(migration);
    const lunch = await raw.get('menus', lunchId);
    const dinner = await raw.get('menus', dinnerId);
    check('migration removes only lunch meat extras and adds one paid egg option',
      JSON.stringify(lunch?.customizations?.map((g: any) => g.name)) === JSON.stringify(['Select meat', 'Add fried egg']) &&
      lunch?.customizations?.[1]?.options?.[0]?.priceAdjustment === 4 &&
      dinner?.customizations?.[1]?.name === 'Optional extras', { lunch: lunch?.customizations, dinner: dinner?.customizations });
    check('unknown Lunch group and missing combo drink rejected',
      await rejects(() => placeLunch([...lunchChoices, 'Extras: Extra Chicken'], '2026-12-11T01:00:00Z'), 'INVALID_LUNCH_OPTION') &&
      await rejects(() => placeLunch(lunchChoices.slice(0, -1), '2026-12-11T01:00:00Z'), 'INVALID_LUNCH_OPTION'));
    const withEgg = await placeLunch([...lunchChoices, 'Add fried egg: Fried Egg'], '2026-12-11T01:00:00Z');
    check('valid noon Lunch Combo with egg charges $23.90 before tax', withEgg.subtotal === 23.90, withEgg);
    const lunchSlots = buildSlots(DEFAULT_ONLINE_CONFIG, new Date(decNow), { delivery: false, lunch: true });
    check('public lunch slots are available at 11:00–14:45 even when dinner opens at 16:30',
      lunchSlots[0]?.times[0]?.iso === '2026-12-11T00:00:00.000Z' &&
      lunchSlots[0]?.times.at(-1)?.iso === '2026-12-11T03:45:00.000Z');
    const dinnerOrder = await call('posOrders:placeOnlineOrder', { p: {
      order_id: crypto.randomUUID(), order_type: 'takeaway', customer_name: 'Dinner test', phone: '0400000000',
      items: [{ product_id: dinnerId, quantity: 1, modifiers: ['Select meat: Chicken', 'Optional extras: Extra Chicken'] }],
    } }, { external: true });
    check('Dinner retains the paid Extra Chicken', dinnerOrder.subtotal === 23.90, dinnerOrder);
    Date.now = () => Date.parse('2026-12-11T01:00:00Z');
    const lunchCashier = await call('posAuth:loginPin', { pin: '1234' }, { external: true });
    const staffLunchId = crypto.randomUUID();
    const staffLunch = (modifiers: string[]) => call('posOrders:processOrder', {
      token: lunchCashier.token, orderId: staffLunchId, subtotal: 18.90, tax: 0, total: 18.90, paymentMethod: 'cash',
      orderType: 'takeaway', items: [lunchLine(modifiers)],
    }, { external: true });
    check('staff Lunch supports existing modifier format and rejects unlisted extras',
      await rejects(() => staffLunch(['Lunch Menu', 'Chicken', 'Extra Chicken']), 'INVALID_LUNCH_OPTION'));
    const posLunch = await staffLunch(['Lunch Menu', 'Chicken', 'Fried Egg (+$4.00)']);
    const staffSaved = await call('posOrders:getOrder', { token: lunchCashier.token, id: staffLunchId }, { external: true });
    check('valid staff Lunch does not regress after adding server validation',
      posLunch?.[0]?.order_id === staffLunchId && staffSaved?.order_items?.[0]?.unit_price === 18.90,
      { price: staffSaved?.order_items?.[0]?.unit_price });
  } finally {
    Date.now = realNow;
  }

  const accept = (id: string, args: Record<string, unknown> = {}) =>
    call('posOrders:acceptOnlinePickup', { token: cashier.token, id, ...args }, { external: true });
  async function rejectsAccept(id: string, code: string, args: Record<string, unknown>) {
    try {
      await accept(id, args);
      return false;
    } catch (error) {
      return String(error).includes(code);
    }
  }
  check('pickup acceptance rejects requests without staff credentials',
    await rejectsAccept(onlinePickupId, 'UNAUTHORIZED', { token: undefined }));
  check('pickup acceptance cannot change a POS sale',
    await rejectsAccept(orderId, 'NOT_ONLINE_PICKUP', { readyMinutes: 20 }));
  check('pickup acceptance rejects invalid preparation time',
    await rejectsAccept(onlinePickupId, 'INVALID_PICKUP_ETA', { readyMinutes: 0 }));
  const accepted = await accept(onlinePickupId);
  check('accepting a scheduled pickup saves promised and requested times without completing or marking it paid',
    accepted.accepted_at != null && accepted.ready_at === slot && accepted.scheduled_for === slot &&
    accepted.status === 'pending' && accepted.payment_method === 'CASH', accepted);
  const retried = await accept(onlinePickupId, { readyMinutes: 30 });
  check('accepting twice cannot change the saved pickup time',
    retried.accepted_at === accepted.accepted_at && retried.ready_at === accepted.ready_at, retried);
  const persisted = await call('posOrders:getOrder', { token: cashier.token, id: onlinePickupId }, { external: true });
  check('staff order details reload with the saved pickup time and original item',
    persisted.ready_at === slot && persisted.order_items?.[0]?.product_id === menuId, persisted);

  const asapId = crypto.randomUUID();
  await raw.insert('posOrders', {
    clientId: asapId, subtotal: 20, tax: 0, total: 20, status: 'pending',
    orderSource: 'online', orderType: 'takeaway', paymentMethod: 'cash', timestamp: Date.now(),
  });
  check('ASAP acceptance requires staff to select a pickup estimate',
    await rejectsAccept(asapId, 'INVALID_PICKUP_ETA', {}));
  const asap = await accept(asapId, { readyMinutes: 25 });
  check('ASAP acceptance promises the selected number of minutes in the future',
    Date.parse(asap.ready_at) - Date.parse(asap.accepted_at) === 25 * 60_000 && asap.scheduled_for === null, asap);

  const server = createServer(handle);
  await new Promise<void>((r) => server.listen(0, r));
  const port = (server.address() as any).port;
  const http = await fetch(`http://localhost:${port}/rpc`, { method: 'POST', body: JSON.stringify({ name: 'posAuth:whoami', args: { token: cashier.token } }) }).then((r) => r.json());
  check('http /rpc works', http?.value?.role === 'CASHIER', http);
  const denied = await fetch(`http://localhost:${port}/rpc`, { method: 'POST', body: JSON.stringify({ name: 'posOrders:getOrder', args: { id: orderId } }) });
  const deniedBody: any = await denied.json();
  check('http /rpc rejects missing token', denied.status === 400 && /UNAUTHORIZED/.test(deniedBody.error), deniedBody);
  const up = await fetch(`http://localhost:${port}/upload?exp=1&sig=x`, { method: 'POST', body: 'x' });
  check('upload rejects bad signature', up.status === 403);
  server.close();

  let rolled = false;
  try {
    await call('posAuth:whoami', { token: good.token }, { external: true });
    await call('nope:nothing', {}, { external: true });
  } catch {
    rolled = true;
  }
  check('unknown function rejected', rolled);

  console.log(failed ? `\n${failed} FAILED` : '\nAll passed');
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
