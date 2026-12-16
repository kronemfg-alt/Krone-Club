-- Benefício de membro (cupom da loja Krone), editável no Painel admin › Season
alter table public.seasons add column if not exists perk_label text not null default '';
alter table public.seasons add column if not exists perk_code text not null default '';
alter table public.seasons add column if not exists perk_url text not null default 'https://kronemgf.com';
