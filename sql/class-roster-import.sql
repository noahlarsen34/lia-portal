create or replace function public.import_class_roster(
    actor_id uuid, target_class_id uuid, class_details jsonb, roster jsonb, preview boolean
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
    school public.schools%rowtype;
    target public.lia_classes%rowtype;
    draft public.lia_classes%rowtype;
    entry record;
    student public.students%rowtype;
    match_count integer;
    existing_status text;
    outcome text;
    elsewhere boolean;
    saved_name text;
    results jsonb := '[]'::jsonb;
begin
    if jsonb_typeof(roster) is distinct from 'array' or jsonb_array_length(roster) not between 1 and 200
        or preview is null then raise exception 'Invalid roster'; end if;
    if not exists (select 1 from public.profiles where id = actor_id and role = 'teacher') then
        raise exception 'Only teachers can import rosters';
    end if;

    select s.* into strict school from public.schools s
        join public.teachers t on t.school_id = s.id where t.profile_id = actor_id;
    if not preview then
        perform pg_advisory_xact_lock(hashtextextended('class-roster-import:' || school.id::text, 0));
    end if;
    if target_class_id is not null then
        select * into strict target from public.lia_classes
            where id = target_class_id and teacher_profile_id = actor_id and school_id = school.id;
        if not preview then
            perform id from public.lia_classes
                where id = target.id and teacher_profile_id = actor_id and school_id = school.id for update;
            if not found then raise exception 'Class assignment changed'; end if;
        end if;
    elsif not preview then
        draft := jsonb_populate_record(null::public.lia_classes, class_details);
        insert into public.lia_classes (
            teacher_profile_id, school_id, name, school_year, period, grade_level, status, notes,
            schedule_type, timezone, meeting_days, start_time, end_time, start_date, end_date, block_designation
        ) values (
            actor_id, school.id, draft.name, draft.school_year, draft.period, draft.grade_level, draft.status, draft.notes,
            draft.schedule_type, draft.timezone, draft.meeting_days, draft.start_time, draft.end_time,
            draft.start_date, draft.end_date, draft.block_designation
        ) returning * into target;
    end if;

    for entry in select * from jsonb_to_recordset(roster) as row_data(
        first_name text, last_name text, email text, grade_level text
    ) loop
        select count(*) into match_count from public.students s
        where s.school_id = school.id and (
            (entry.email <> '' and lower(btrim(s.email)) = entry.email)
            or (entry.email = '' and lower(btrim(s.first_name)) = lower(entry.first_name)
                and lower(btrim(s.last_name)) = lower(entry.last_name))
        );

        student := null;
        elsewhere := false;
        saved_name := null;
        if match_count > 1 or (entry.email = '' and match_count > 0) then
            outcome := 'ambiguous';
        elsif match_count = 0 then
            outcome := 'new';
            if not preview then
                insert into public.students (school_id, first_name, last_name, email, grade_level)
                values (school.id, entry.first_name, entry.last_name, nullif(entry.email, ''), nullif(entry.grade_level, ''))
                returning * into student;
            end if;
        else
            select * into strict student from public.students s where s.school_id = school.id
                and lower(btrim(s.email)) = entry.email;
            if preview and (
                lower(btrim(student.first_name)) is distinct from lower(entry.first_name) or
                lower(btrim(student.last_name)) is distinct from lower(entry.last_name)
            ) then
                saved_name := concat_ws(' ', btrim(student.first_name), btrim(student.last_name));
            end if;
            select exists (
                select 1 from public.lia_class_students e join public.lia_classes c on c.id = e.lia_class_id
                where e.student_id = student.id and e.status is distinct from 'removed'
                    and c.school_id = school.id and c.id is distinct from target.id
                    and c.status = 'active'
            ) into elsewhere;
            select e.status::text into existing_status from public.lia_class_students e
                where e.student_id = student.id and e.lia_class_id = target.id;
            if found then
                outcome := case when existing_status = 'removed' then 'removed' else 'enrolled' end;
            else
                outcome := 'match';
            end if;
        end if;

        if not preview then
            if outcome in ('ambiguous', 'removed') then raise exception 'Roster conflict' using errcode = 'P0002'; end if;
            if outcome <> 'enrolled' then
                insert into public.lia_class_students (lia_class_id, student_id, status, officer_role, tier)
                values (target.id, student.id, 'active', 'member', 'tier_1');
            end if;
        end if;
        results := results || jsonb_build_array(jsonb_build_object(
            'outcome', outcome, 'elsewhere', elsewhere, 'savedName', saved_name
        ));
    end loop;
    return jsonb_build_object('classId', target.id, 'rows', results);
end;
$$;

revoke all on function public.import_class_roster(uuid, uuid, jsonb, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.import_class_roster(uuid, uuid, jsonb, jsonb, boolean) to service_role;
