alter table public.orders add column if not exists deleted_at timestamptz;
alter table public.orders add column if not exists deleted_by text;
alter table public.orders add column if not exists deletion_reason text;
alter table public.orders add column if not exists previous_status text;
create index if not exists idx_orders_deleted_at on public.orders(deleted_at);
grant all privileges on all tables in schema public to service_role;
