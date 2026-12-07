import { isExtraGroup, isMeatGroup } from '../src/lib/meatOptions'

/** Guard both public checkout entry points without imposing web choices on staff POS orders. */
export function validateOrderProtein(product: string, groups: unknown[], modifiers: string[]) {
  const choices = modifiers.map((modifier) => {
    const split = modifier.indexOf(': ')
    return {
      group: split >= 0 ? modifier.slice(0, split) : '',
      option: (split >= 0 ? modifier.slice(split + 2) : modifier).replace(/\s*\(\+\$[0-9.]+\)\s*$/, '').trim(),
    }
  })
  for (const entry of groups) {
    if (!entry || typeof entry !== 'object' || !('name' in entry) || typeof entry.name !== 'string') continue
    const group = entry as { name: string; required?: boolean; options?: Array<{ name: string }> }
    const meat = isMeatGroup(group)
    if (!meat && !isExtraGroup(group)) continue
    const selected = choices.filter((choice) => choice.group === group.name).map((choice) => choice.option)
    const distinct = new Set(selected)
    if (meat && group.required && selected.length !== 1)
      throw new Error('SELECT_PROTEIN: Please select one main protein for ' + product + '.')
    if (selected.length > (meat ? 1 : 2) || distinct.size !== selected.length)
      throw new Error('EXTRA_LIMIT: Choose at most ' + (meat ? 'one main protein' : 'two extras') + ' for ' + product + '.')
    if (selected.some((choice) => !group.options?.some((option) => option?.name === choice)))
      throw new Error('INVALID_PROTEIN_OPTION: Please reselect options for ' + product + '.')
  }
}
