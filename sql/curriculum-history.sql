-- Run after curriculum-edits.sql.
begin;

create table if not exists public.curriculum_versions (
    id bigint generated always as identity primary key,
    page_key text not null,
    snapshot jsonb not null,
    kind text not null check (kind in ('baseline', 'publish', 'restore')),
    author_name text,
    restored_from bigint references public.curriculum_versions(id),
    created_at timestamptz not null default now()
);
create index if not exists curriculum_versions_page_id_idx
    on public.curriculum_versions (page_key, id desc);
alter table public.curriculum_versions enable row level security;
revoke all on public.curriculum_versions from public, anon, authenticated;
grant select, insert on public.curriculum_versions to service_role;

-- Capture all currently published overrides before initializing history.
insert into public.curriculum_versions (page_key, snapshot, kind)
select e.page_key, jsonb_object_agg(e.field_key, e.value), 'baseline'
from public.curriculum_edits e
where not exists (select 1 from public.curriculum_versions v where v.page_key = e.page_key)
group by e.page_key;

grant delete on public.curriculum_edits to service_role;

create or replace function public.record_curriculum_version(
    target_page text,
    author text,
    changes jsonb default null,
    restore_version bigint default null
) returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
    current_snapshot jsonb;
    next_snapshot jsonb;
    new_version bigint;
begin
    if target_page is null or target_page !~ '^(library|(page|post):[0-9]+)$'
        or ((changes is null) = (restore_version is null)) then
        raise exception 'Invalid curriculum version request';
    end if;

    perform pg_advisory_xact_lock(hashtextextended('curriculum:' || target_page, 0));

    select coalesce(jsonb_object_agg(field_key, value), '{}'::jsonb)
    into current_snapshot
    from public.curriculum_edits where page_key = target_page;

    if changes is not null then
        next_snapshot := current_snapshot || changes;
    elsif restore_version = 0 then
        next_snapshot := '{}'::jsonb;
    else
        select snapshot into strict next_snapshot
        from public.curriculum_versions
        where id = restore_version and page_key = target_page;
    end if;

    if next_snapshot = current_snapshot then
        return null;
    end if;

    if current_snapshot <> '{}'::jsonb and not exists (
        select 1 from public.curriculum_versions where page_key = target_page
    ) then
        insert into public.curriculum_versions (page_key, snapshot, kind)
        values (target_page, current_snapshot, 'baseline');
    end if;

    delete from public.curriculum_edits
    where page_key = target_page and not (next_snapshot ? field_key);

    insert into public.curriculum_edits (page_key, field_key, value)
    select target_page, field.key, field.value
    from jsonb_each_text(next_snapshot) field
    on conflict (page_key, field_key) do update
    set value = excluded.value, updated_at = now()
    where curriculum_edits.value is distinct from excluded.value;

    insert into public.curriculum_versions (page_key, snapshot, kind, author_name, restored_from)
    values (target_page, next_snapshot, case when changes is null then 'restore' else 'publish' end,
        author, nullif(restore_version, 0))
    returning id into new_version;

    return new_version;
end;
$$;

revoke all on function public.record_curriculum_version(text, text, jsonb, bigint) from public, anon, authenticated;
grant execute on function public.record_curriculum_version(text, text, jsonb, bigint) to service_role;

commit;
