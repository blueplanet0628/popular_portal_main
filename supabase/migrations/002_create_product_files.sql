create table if not exists public.product_files (
  id uuid not null default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  file_type text not null check (file_type in ('formula', 'mmr')),
  file_path text not null,
  file_url text not null,
  file_size integer,
  created_at timestamp with time zone null default now(),
  updated_at timestamp with time zone null default now(),
  constraint product_files_pkey primary key (id),
  constraint product_files_product_id_file_type_key unique (product_id, file_type)
) tablespace pg_default;

create index if not exists idx_product_files_product_id on public.product_files using btree (product_id) tablespace pg_default;
create index if not exists idx_product_files_file_type on public.product_files using btree (file_type) tablespace pg_default;

create trigger on_product_files_updated before update on product_files for each row execute function handle_updated_at ();
