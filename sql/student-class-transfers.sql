create table if not exists public.student_class_transfers (
    id uuid primary key default gen_random_uuid(),
    source_class_id uuid not null references public.lia_classes(id),
    destination_class_id uuid not null references public.lia_classes(id),
    enrollment_ids uuid[] not null,
    requested_by uuid not null references public.profiles(id),
    requested_at timestamptz not null default now(),
    status text not null default 'pending' check (status in ('pending', 'completed', 'declined')),
    resolved_by uuid references public.profiles(id),
    resolved_at timestamptz
);

alter table public.student_class_transfers enable row level security;
revoke all on public.student_class_transfers from public, anon, authenticated;
grant select on public.student_class_transfers to service_role;
create index if not exists student_transfers_source_idx
    on public.student_class_transfers (source_class_id, requested_at desc);
create index if not exists student_transfers_destination_idx
    on public.student_class_transfers (destination_class_id, requested_at desc);

create or replace function public.transfer_class_students(
    actor_id uuid, roster_id uuid, target_id uuid, selected_ids uuid[],
    request_id uuid, approve boolean
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
    transfer public.student_class_transfers%rowtype;
    source_class public.lia_classes%rowtype;
    destination public.lia_classes%rowtype;
    matching_count integer;
begin
    if request_id is null then
        transfer.source_class_id := roster_id;
        transfer.destination_class_id := target_id;
        transfer.enrollment_ids := selected_ids;
        transfer.requested_by := actor_id;
    else
        select * into transfer from public.student_class_transfers
        where id = request_id and destination_class_id = roster_id for update;
        if not found or transfer.status <> 'pending' then return 'stale'; end if;
    end if;

    -- Serialize transfers involving either class, including opposite-direction moves.
    perform id from public.lia_classes
    where id in (transfer.source_class_id, transfer.destination_class_id)
    order by id for update;
    select * into source_class from public.lia_classes where id = transfer.source_class_id;
    select * into destination from public.lia_classes where id = transfer.destination_class_id;

    if (request_id is null and source_class.teacher_profile_id is distinct from actor_id)
        or (request_id is not null and destination.teacher_profile_id is distinct from actor_id)
    then return 'forbidden'; end if;

    if request_id is not null and approve is false then
        update public.student_class_transfers set status = 'declined',
            resolved_by = actor_id, resolved_at = now() where id = transfer.id;
        return 'declined';
    end if;

    if source_class.id is null or destination.id is null or source_class.id = destination.id
        or source_class.school_id is null or source_class.school_id is distinct from destination.school_id
        or destination.status is distinct from 'active'
        or source_class.teacher_profile_id is distinct from transfer.requested_by
        or coalesce(cardinality(transfer.enrollment_ids), 0) = 0
    then return 'invalid'; end if;

    -- A class's school ID alone does not establish its primary teacher's affiliation.
    perform teacher.profile_id from public.teachers teacher
    where teacher.school_id = source_class.school_id
        and teacher.profile_id = source_class.teacher_profile_id
    for share;
    if not found then return 'invalid'; end if;

    perform teacher.profile_id from public.teachers teacher
    where teacher.school_id = destination.school_id
        and teacher.profile_id = destination.teacher_profile_id
    for share;
    if not found then return 'invalid'; end if;

    perform enrollment.id from public.lia_class_students enrollment
    join public.students student on student.id = enrollment.student_id
    where enrollment.id = any(transfer.enrollment_ids)
    order by enrollment.id for update of enrollment for share of student;

    select count(distinct enrollment.student_id) into matching_count
    from public.lia_class_students enrollment
    join public.students student on student.id = enrollment.student_id
    where enrollment.id = any(transfer.enrollment_ids)
        and enrollment.lia_class_id = source_class.id
        and enrollment.status is distinct from 'removed'
        and student.school_id = source_class.school_id;
    if matching_count <> cardinality(transfer.enrollment_ids) then return 'stale'; end if;

    if exists (
        select 1 from public.lia_class_students existing
        join public.lia_class_students original on original.student_id = existing.student_id
        where existing.lia_class_id = destination.id
            and existing.status is distinct from 'removed'
            and original.id = any(transfer.enrollment_ids)
    ) then return 'duplicate'; end if;

    if request_id is null then
        if exists (
            select 1 from public.student_class_transfers pending
            where pending.source_class_id = source_class.id and pending.status = 'pending'
                and pending.enrollment_ids && transfer.enrollment_ids
        ) then return 'pending'; end if;

        insert into public.student_class_transfers (
            source_class_id, destination_class_id, enrollment_ids, requested_by
        ) values (source_class.id, destination.id, transfer.enrollment_ids, actor_id)
        returning id into transfer.id;
        if destination.teacher_profile_id is distinct from actor_id then
            return 'requested:' || transfer.id::text;
        end if;
    end if;

    -- Reuse the destination enrollment on a return so its earlier logs stay linked.
    with reactivated as (
        update public.lia_class_students existing
        set status = 'active', removed_at = null, tier = original.tier,
            committee = null, officer_role = 'member'
        from public.lia_class_students original
        where existing.lia_class_id = destination.id and existing.student_id = original.student_id
            and existing.status = 'removed' and original.id = any(transfer.enrollment_ids)
        returning existing.student_id
    )
    insert into public.lia_class_students (lia_class_id, student_id, status, tier, officer_role)
    select destination.id, original.student_id, 'active', original.tier, 'member'
    from public.lia_class_students original
    where original.id = any(transfer.enrollment_ids)
        and not exists (
            select 1 from reactivated where reactivated.student_id = original.student_id
        );

    update public.lia_class_students set status = 'removed', removed_at = now()
    where id = any(transfer.enrollment_ids);

    update public.student_class_transfers set status = 'completed',
        resolved_by = actor_id, resolved_at = now() where id = transfer.id;
    return 'completed';
exception when unique_violation then
    return 'duplicate';
end;
$$;

revoke all on function public.transfer_class_students(uuid, uuid, uuid, uuid[], uuid, boolean)
    from public, anon, authenticated;
grant execute on function public.transfer_class_students(uuid, uuid, uuid, uuid[], uuid, boolean)
    to service_role;
