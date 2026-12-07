-- Vermont POS: keep the shopper's requested time and the staff promise separate.
alter table public.pos_orders
  add column if not exists accepted_at timestamptz,
  add column if not exists ready_at timestamptz;
