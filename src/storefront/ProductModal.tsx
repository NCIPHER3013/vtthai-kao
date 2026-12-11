import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, X, Minus, Plus } from 'lucide-react';
import type { Product } from '../lib/supabase';
import { useStorefront } from './StorefrontContext';
import { getOrderCustomizationGroups, isExtraGroup, isMeatGroup } from '../lib/meatOptions';
import { productImageUrl } from './productMedia';
import { COMBO_DRINK_GROUP, COMBO_ENTREE_GROUP, isComboPackage, lunchComboGroups } from './lunchCombo';
import { CustomizationGroupRaw, formatAUD, optionPrice, productPrice } from './types';

export default function ProductModal({
  product,
  variantAvailability,
  onClose,
}: {
  product: Product;
  variantAvailability: Record<string, boolean>;
  onClose: () => void;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prevOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, []);

  const { mode, addToCart } = useStorefront();
  const imageUrl = productImageUrl(product);
  const baseGroups = useMemo(() => getOrderCustomizationGroups<CustomizationGroupRaw>(product), [product]);

  const maxChoices = (g: CustomizationGroupRaw) => isExtraGroup(g) ? 2 : g.max;
  const isOptionSoldOut = (o: any) => variantAvailability[`${product.id}::${o.name}`] === false;

  const [selected, setSelected] = useState<Record<string, any[]>>(() => {
    const init: Record<string, any[]> = {};
    baseGroups.forEach((g) => {
      if (g.required && !isMeatGroup(g) && g.options.length === 1 && !isOptionSoldOut(g.options[0])) {
        const first = g.options.find((o) => variantAvailability[`${product.id}::${o.name}`] !== false) || g.options[0];
        init[g.name] = [first];
      } else {
        init[g.name] = [];
      }
    });
    return init;
  });
  const [qty, setQty] = useState(1);
  const groups = useMemo(() => {
    const comboGroups = lunchComboGroups(baseGroups, selected);
    return baseGroups.flatMap((group) =>
      isComboPackage(group, selected[group.name]?.[0]) ? [group, ...comboGroups] : [group]
    );
  }, [baseGroups, selected]);

  const unitPrice = useMemo(() => {
    let price = productPrice(product, mode);
    groups.forEach((g) => {
      (selected[g.name] || []).forEach((o) => {
        price += optionPrice(o, mode);
      });
    });
    return price;
  }, [product, mode, selected, groups]);

  const toggle = (g: CustomizationGroupRaw, option: any) => {
    if (isOptionSoldOut(option)) return;
    if (isLockedGroup(g)) return;
    setSelected((prev) => {
      const current = prev[g.name] || [];
      if (g.multiple && !isMeatGroup(g)) {
        const exists = current.find((o) => o.name === option.name);
        const max = maxChoices(g);
        if (!exists && max != null && current.length >= max) return prev;
        return {
          ...prev,
          [g.name]: exists ? current.filter((o) => o.name !== option.name) : [...current, option],
        };
      }
      const next = { ...prev, [g.name]: [option] };
      if (isComboPackage(g, current[0]) && !isComboPackage(g, option)) {
        delete next[COMBO_ENTREE_GROUP];
        delete next[COMBO_DRINK_GROUP];
      }
      return next;
    });
  };

  const missingRequired = groups
    .filter((g) => g.required && !(selected[g.name] || []).some((o) => !isOptionSoldOut(o)))
    .map((g) => g.name);
  const canAdd = missingRequired.length === 0;
  const meatGroup = groups.find(isMeatGroup);
  const meatMissing = !!meatGroup?.required && !(selected[meatGroup.name] || []).some((o) => !isOptionSoldOut(o));
  const isLockedGroup = (g: CustomizationGroupRaw) => meatMissing && !isMeatGroup(g);
  const orderedGroups = [...groups].sort((a, b) => Number(isMeatGroup(b)) - Number(isMeatGroup(a)));

  const handleAdd = () => {
    if (!canAdd) return;
    const options = groups.flatMap((g) =>
      (selected[g.name] || []).map((o) => ({ group: g.name, name: o.name, price: optionPrice(o, mode) }))
    );
    addToCart(product, options, qty, unitPrice);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}
        onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
        className="relative flex w-full flex-col overflow-hidden outline-none md:max-w-lg max-h-[88dvh] rounded-t-3xl md:rounded-3xl border border-[color:var(--vt-border)] bg-[color:var(--vt-card)] shadow-2xl">
        <div className="min-h-0 overflow-y-auto overscroll-contain [overflow-anchor:none]">
        <div className="relative aspect-[16/10] overflow-hidden bg-[color:rgba(255,255,255,0.03)]">
          {imageUrl ? (
            <img src={imageUrl} alt={product.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-4xl font-bold text-[color:var(--vt-accent)]">
              {product.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white hover:bg-black/80"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          <div className="flex items-start justify-between gap-3">
            <h3 id={titleId} className="text-xl font-semibold">{product.name}</h3>
            <div className="text-lg text-[color:var(--vt-accent)] whitespace-nowrap">{formatAUD(productPrice(product, mode))}</div>
          </div>
          {product.middle_name && <p className="text-sm text-[color:var(--vt-muted)]">{product.middle_name}</p>}
          {product.description && <p className="mt-2 text-sm text-[color:var(--vt-muted)] leading-relaxed">{product.description}</p>}

          <div className="mt-4 flex flex-wrap gap-2">
            {product.is_vegan && (
              <span className="rounded-full bg-[color:rgba(34,197,94,0.12)] text-[color:var(--vt-leaf)] text-xs px-3 py-1">Vegan</span>
            )}
            {product.is_gluten_free && (
              <span className="rounded-full bg-[color:var(--vt-accent-soft)] text-[color:var(--vt-accent)] text-xs px-3 py-1">Gluten free</span>
            )}
            {product.is_healthy && (
              <span className="rounded-full bg-[color:rgba(255,255,255,0.06)] text-[color:var(--vt-muted)] text-xs px-3 py-1">Healthy choice</span>
            )}
          </div>

          {orderedGroups.map((g) => (
            <div key={g.name} className="mt-6">
              <div className="text-[13px] font-semibold uppercase tracking-wider text-[color:var(--vt-muted)]">
                {g.name}
                {g.required ? ' · required' : ''}
                {g.multiple && maxChoices(g) != null ? ' · up to ' + maxChoices(g) : ''}
                {isLockedGroup(g) && <span className="ml-2 normal-case tracking-normal text-[color:var(--vt-chili)]">Choose your meat first</span>}
              </div>
              <div className="mt-2 grid gap-2">
                {g.options.map((o) => {
                  const isSelected = (selected[g.name] || []).some((s) => s.name === o.name);
                  const extra = optionPrice(o, mode);
                  const soldOutOption = isOptionSoldOut(o);
                  const locked = isLockedGroup(g);
                  const max = maxChoices(g);
                  const full = !isSelected && g.multiple && max != null && (selected[g.name] || []).length >= max;
                  return (
                    <button
                      key={o.name}
                      type="button"
                      disabled={soldOutOption || locked || full}
                      aria-pressed={isSelected}
                      onClick={() => toggle(g, o)}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
                        locked || full
                          ? 'border-[color:var(--vt-border)] opacity-40 cursor-not-allowed'
                          : soldOutOption
                          ? 'border-[color:var(--vt-border)] opacity-40 line-through cursor-not-allowed'
                          : isSelected
                            ? 'border-[#ff898f] bg-[color:var(--vt-accent-soft)] text-[color:var(--vt-ivory)]'
                            : 'border-[color:var(--vt-border)] hover:border-[color:rgba(255,255,255,0.2)]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2 text-left">
                        <span aria-hidden="true" className="inline-flex size-4 shrink-0 items-center justify-center">
                          {isSelected && <Check className="size-4 text-[#ff898f]" />}
                        </span>
                        <span>{o.name}{soldOutOption && <span className="ml-2 text-[color:var(--vt-chili)] no-underline text-xs">sold out</span>}</span>
                      </span>
                      {extra !== 0 && <span className="text-[color:var(--vt-muted)]">+{formatAUD(extra)}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

        </div>
        </div>
        <div className="flex shrink-0 items-center gap-3 border-t border-[color:var(--vt-border)] bg-[color:var(--vt-card)] px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center gap-3 rounded-xl border border-[color:var(--vt-border)] px-3 py-3">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease">
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-6 text-center font-medium">{qty}</span>
              <button type="button" onClick={() => setQty((q) => q + 1)} aria-label="Increase">
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleAdd}
              disabled={!canAdd}
              className={`vt-glow flex-1 rounded-full py-3.5 text-sm font-bold transition-all ${
                canAdd
                  ? 'bg-gradient-to-r from-[#ff7a52] to-[color:var(--vt-accent)] text-white hover:bg-[color:var(--vt-accent-deep)]'
                  : 'border border-[color:var(--vt-border)] text-[color:var(--vt-muted)] cursor-not-allowed'
              }`}
            >
              {canAdd ? `Add to cart · ${formatAUD(unitPrice * qty)}` : 'Select required options'}
            </button>
        </div>
      </div>
    </div>
  );
}
