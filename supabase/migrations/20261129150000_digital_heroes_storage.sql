-- All uploaded artwork and generated production files use this private bucket.
insert into storage.buckets (id, name, public)
values ('digital-heroes', 'digital-heroes', false)
on conflict (id) do update set public = excluded.public;

-- The application uses the server-only service role for Storage operations.
-- No public or client-side policy is intentionally granted.
