import assert from 'node:assert/strict';
import { unitPriceFor } from '../convex/posOrders';
import { COMBO_DRINK_GROUP, COMBO_ENTREE_GROUP, isComboOnlyPlaceholder, lunchComboGroups } from '../src/storefront/lunchCombo';

const lunch = { name: 'Lunch Menu', priceAdjustment: 0 };
const combo = { name: 'Lunch Combo (+ 2-piece entrée + drink)', priceAdjustment: 5 };
const groups = [{ name: 'Package', required: true, multiple: false, options: [lunch, combo] }];

assert.deepEqual(lunchComboGroups(groups, {}), []);
assert.deepEqual(lunchComboGroups(groups, { Package: [lunch] }), []);
const comboGroups = lunchComboGroups(groups, { Package: [combo] });
assert.deepEqual(comboGroups.map(({ name, options }) => [name, options.map((o) => o.name)]), [
  [COMBO_ENTREE_GROUP, ['Chicken Spring Roll', 'Veg Spring Roll', 'Chicken Curry Puff', 'Veg Curry Puff', 'Chicken Satay']],
  [COMBO_DRINK_GROUP, ['Thai Milk Tea', 'Coconut Juice']],
]);
assert.ok(comboGroups.every((group) => group.required && !group.multiple));
assert.ok(comboGroups.flatMap((group) => group.options).every((option) => option.priceAdjustment === 0));
assert.equal(isComboOnlyPlaceholder({ price: 0, price_takeaway: 0, description: 'Choose 1 (2 pieces) with the Lunch Combo ($19.90).' }), true);
assert.equal(isComboOnlyPlaceholder({ price: 0, price_takeaway: 8, description: 'Choose 1 with the Lunch Combo.' }), false);
assert.equal(isComboOnlyPlaceholder({ price: 9.90, description: 'Also available with Lunch Combo.' }), false);
assert.equal(isComboOnlyPlaceholder({ price: 0, description: 'Unrelated free item.' }), false);
const existingMain = { price: 14.90, price_takeaway: 14.90, customizations: groups } as Parameters<typeof unitPriceFor>[0];
const checkoutModifiers = [
  `Package: ${combo.name}`,
  `${COMBO_ENTREE_GROUP}: Chicken Satay`,
  `${COMBO_DRINK_GROUP}: Thai Milk Tea`,
];
assert.equal(unitPriceFor(existingMain, 'takeaway', checkoutModifiers), 19.90);
assert.equal(unitPriceFor(existingMain, 'takeaway', [`Package: ${lunch.name}`]), 14.90);
console.log('Vermont lunch combo checks passed');
