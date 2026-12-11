import { isComboPackage, lunchComboGroups } from '../src/storefront/lunchCombo'
import type { CustomizationGroupRaw } from '../src/storefront/types'

export function validateLunchModifiers(name: string, rawGroups: unknown[], modifiers: string[], requireComboChoices: boolean, allowUnqualified: boolean) {
  const groups = rawGroups.filter((group): group is CustomizationGroupRaw =>
    !!group && typeof group === 'object' && 'name' in group && typeof group.name === 'string'
    && 'options' in group && Array.isArray(group.options)
    && !/^(optional extras|add extra meat)$/i.test(group.name.trim()))
  const selections = Object.create(null) as Record<string, { name: string }[]>
  const invalid = () => new Error('INVALID_LUNCH_OPTION: Please reselect options for ' + name + '.')
  for (const modifier of modifiers) {
    const sep = modifier.indexOf(': ')
    if (sep < 1 && !allowUnqualified) throw invalid()
    const option = (sep < 1 ? modifier : modifier.slice(sep + 2)).replace(/\s*\(\+\$[0-9.]+\)\s*$/, '').trim()
    const matching = sep < 1 ? groups.filter((g) => g.options.some((o) => o.name === option)) : []
    const group = sep < 1 ? (matching.length === 1 ? matching[0].name : '') : modifier.slice(0, sep).trim()
    if (!group) throw invalid()
    ;(selections[group] ??= []).push({ name: option })
  }
  const comboGroups = lunchComboGroups(groups, selections)
  const allowed = [...groups, ...comboGroups]
  for (const [key, opts] of Object.entries(selections)) {
    const group = allowed.find((g) => g.name === key)
    if (!group || (group.multiple !== true && opts.length !== 1) ||
        new Set(opts.map((o) => o.name)).size !== opts.length ||
        opts.some((opt) => !group.options.some((o) => o.name === opt.name))) throw invalid()
  }
  for (const group of groups) {
    if (group.required && !selections[group.name]?.length) throw invalid()
  }
  if (requireComboChoices && groups.some((group) => isComboPackage(group, selections[group.name]?.[0]))) {
    if (comboGroups.some((group) => selections[group.name]?.length !== 1)) throw invalid()
  }
}
