begin;

create table if not exists public.curriculum_edits (
    page_key text not null check (page_key ~ '^(library|(page|post):[0-9]+)$'),
    field_key text not null check (field_key ~ '^(text|link):[a-z0-9-]{1,80}:[a-f0-9]{16}$'),
    value text not null check (char_length(value) <= 10000),
    updated_at timestamptz not null default now(),
    primary key (page_key, field_key)
);

alter table public.curriculum_edits enable row level security;
revoke all on public.curriculum_edits from public, anon, authenticated;
grant select, insert, update on public.curriculum_edits to service_role;

commit;
