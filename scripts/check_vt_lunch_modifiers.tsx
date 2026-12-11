import React from "react";
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { getOrderCustomizationGroups } from '../src/lib/meatOptions';
import ProductModal from '../src/storefront/ProductModal';
import { StorefrontProvider } from '../src/storefront/StorefrontContext';
import { COMBO_DRINK_GROUP, COMBO_ENTREE_GROUP, lunchComboGroups } from '../src/storefront/lunchCombo';
import type { Product } from '../src/lib/supabase';

const single = { name: 'Lunch Menu', priceAdjustment: 0 };
const combo = { name: 'Lunch Combo (+ 2-piece entrée + drink)', priceAdjustment: 5 };
const packageGroup = { name: 'Package', required: true, multiple: false, options: [single, combo] };
const meat = { name: 'Select meat', required: true, multiple: false, options: [{ name: 'Chicken' }, { name: 'Beef' }] };
const extras = { name: 'Optional extras', required: false, multiple: true, options: [{ name: 'Extra Chicken' }] };
const legacyExtras = { ...extras, name: ' Add extra meat ' };
const egg = { name: 'Add fried egg', required: false, multiple: true, options: [{ name: 'Fried Egg', priceAdjustment: 4 }] };
const padThai: Product = { id: 'pad-thai', name: 'Pad Thai', category: 'Lunch Menu', color_label: '', price: 14.90, customizations: [packageGroup, meat, extras, legacyExtras, egg] };
const lunchGroups = getOrderCustomizationGroups(padThai);
assert.deepEqual(lunchGroups, [packageGroup, meat, egg]);
assert.deepEqual(getOrderCustomizationGroups({ ...padThai, category: 'Curries', is_lunch_special: true }), lunchGroups);
assert.deepEqual(getOrderCustomizationGroups({ ...padThai, customizations: [meat] }), [meat]);
assert.deepEqual(getOrderCustomizationGroups({ ...padThai, category: 'Dinner' }), padThai.customizations);
assert.deepEqual(lunchComboGroups(lunchGroups, { Package: [single] }), []);
assert.deepEqual(lunchComboGroups(lunchGroups, { Package: [combo] }).map(({ name, required }) => [name, required]), [
  [COMBO_ENTREE_GROUP, true],
  [COMBO_DRINK_GROUP, true],
]);

const render = (product: Product) => renderToStaticMarkup(
  <StorefrontProvider><ProductModal product={product} variantAvailability={{}} onClose={() => {}} /></StorefrontProvider>
);
const lunchMarkup = render(padThai);
assert.doesNotMatch(lunchMarkup, /optional extras|add extra meat|extra chicken/i);
assert.match(lunchMarkup, /select meat.*required/i);
assert.match(lunchMarkup, /Fried Egg.*\$4\.00/i);
assert.match(lunchMarkup, /Lunch Combo/);
assert.match(lunchMarkup, /Select required options/);
assert.match(render({ ...padThai, category: 'Dinner', customizations: [meat, extras] }), /Optional extras.*Extra Chicken/);
console.log('Vermont lunch modifier UI checks passed');
