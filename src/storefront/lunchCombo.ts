import type { CustomizationGroupRaw } from './types';

const COMBO = /^lunch combo(?:\b|$)/i;
const PACKAGE = /^package$/i;

export const COMBO_ENTREE_GROUP = 'Choose 1 entrée (2 pieces)';
export const COMBO_DRINK_GROUP = 'Choose 1 drink';

const choices = [
  { name: COMBO_ENTREE_GROUP, options: ['Chicken Spring Roll', 'Veg Spring Roll', 'Chicken Curry Puff', 'Veg Curry Puff', 'Chicken Satay'] },
  { name: COMBO_DRINK_GROUP, options: ['Thai Milk Tea', 'Coconut Juice'] },
];

export function isComboPackage(group: CustomizationGroupRaw, selection: { name?: string } | undefined) {
  return PACKAGE.test(group.name.trim()) && COMBO.test(selection?.name?.trim() || '');
}

export function lunchComboGroups(groups: CustomizationGroupRaw[], selected: Record<string, { name?: string }[]>) {
  if (!groups.some((g) => isComboPackage(g, selected[g.name]?.[0]))) return [];
  return choices.map(({ name, options }): CustomizationGroupRaw => ({
    name,
    required: true,
    multiple: false,
    options: options.map((name) => ({ name, priceAdjustment: 0 })),
  }));
}

export function isComboOnlyPlaceholder(p: {
  price?: number | null;
  price_takeaway?: number | null;
  price_delivery?: number | null;
  description?: string | null;
}) {
  return ![p.price, p.price_takeaway, p.price_delivery].some((price) => Number(price) > 0)
    && /\blunch combo\b/i.test(p.description || '');
}
