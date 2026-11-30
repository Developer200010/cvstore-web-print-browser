create table if not exists pricing_settings (
  id integer primary key default 1 check (id = 1),
  currency text not null default 'INR' check (currency = 'INR'),
  vat_rate numeric(8,6) not null default 0.18,
  volume_tiers jsonb not null default '[{"minQty":100,"pct":0.05},{"minQty":250,"pct":0.10},{"minQty":500,"pct":0.15},{"minQty":1000,"pct":0.22}]'::jsonb,
  updated_at timestamptz not null default now()
);

insert into pricing_settings (id) values (1) on conflict (id) do nothing;

-- Existing product base prices were stored as GBP pence. The one-time seed
-- keeps their approximate value while moving the unit to INR paise; admins can
-- then set the exact commercial price from the Pricing workspace.
update products
set base_price = round(base_price * 110),
    definition = jsonb_set(definition, '{basePrice}', to_jsonb(round(base_price * 110)), true);
