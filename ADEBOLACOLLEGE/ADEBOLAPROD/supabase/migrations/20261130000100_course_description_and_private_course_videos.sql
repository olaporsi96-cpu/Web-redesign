-- Adebola College MAIN / production forward migration.
-- Preserves existing course, lesson, curriculum, payment, and entitlement records.
-- Course descriptions are PostgreSQL text with no application-defined character cap.
-- Each course can own one private MP4 video (maximum 250 MiB).

begin;

-- 1. Remove the legacy 500-character course description CHECK constraint.
do $$
declare constraint_row record;
begin
  for constraint_row in
    select conname
    from pg_constraint
    where conrelid = 'public.courses'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ~* 'description'
      and pg_get_constraintdef(oid) ~ '<=\s*500'
  loop
    execute format('alter table public.courses drop constraint %I', constraint_row.conname);
  end loop;
end;
$$;

comment on column public.courses.description is
  'Course description stored as PostgreSQL text without an application-defined word or character limit.';

-- Keep the existing save_course contract and permission checks, but remove the
-- old 500-character validation. PostgreSQL text remains bounded by PostgreSQL's
-- own maximum field size, not a product-specific word limit.
create or replace function public.save_course(
  target_id uuid,
  course_title text,
  course_category text,
  course_description text,
  course_price numeric,
  requested_status text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  existing_status text;
  saved_id uuid;
begin
  if auth.uid() is null or not public.has_admin_permission('manage_courses') then
    raise exception 'Course management permission required';
  end if;

  if course_category not in ('JSS', 'SSS Commercial', 'SSS Science', 'SSS Arts', 'Standardized Tests')
     or requested_status not in ('draft', 'published')
     or course_title is null or length(btrim(course_title)) not between 1 and 100
     or course_description is null
     or course_price is null or course_price < 0 then
    raise exception 'Course fields are invalid';
  end if;

  if target_id is not null then
    select status into existing_status
    from public.courses
    where id = target_id
    for update;

    if not found or existing_status = 'archived' then
      raise exception 'Course not found';
    end if;
  end if;

  if requested_status is distinct from coalesce(existing_status, 'draft')
     and not public.has_admin_permission('publish_unpublish_lessons') then
    raise exception 'Publishing permission required';
  end if;

  if target_id is null then
    insert into public.courses(title, category, description, price, status, created_by)
    values (
      btrim(course_title),
      course_category,
      btrim(course_description),
      course_price,
      requested_status,
      auth.uid()
    )
    returning id into saved_id;
  else
    update public.courses
    set title = btrim(course_title),
        category = course_category,
        description = btrim(course_description),
        price = course_price,
        status = requested_status,
        updated_at = now()
    where id = target_id
    returning id into saved_id;
  end if;

  return saved_id;
end;
$$;

revoke all on function public.save_course(uuid, text, text, text, numeric, text)
  from public, anon;
grant execute on function public.save_course(uuid, text, text, text, numeric, text)
  to authenticated;

-- 2. Add per-course private video metadata. Existing E-Learning feature-video
-- settings remain unchanged in elearning_feature_settings.
alter table public.courses
  add column if not exists video_path text,
  add column if not exists video_file_name text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.courses'::regclass
      and conname = 'courses_video_metadata_check'
  ) then
    alter table public.courses
      add constraint courses_video_metadata_check
      check (
        (video_path is null and video_file_name is null)
        or (
          video_path is not null
          and length(btrim(video_path)) between 1 and 500
          and video_file_name is not null
          and length(btrim(video_file_name)) between 1 and 255
          and lower(video_file_name) like '%.mp4'
        )
      );
  end if;
end;
$$;

-- 3. A separate private bucket for each course's protected video.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('course-videos', 'course-videos', false, 262144000, array['video/mp4'])
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1
    from storage.buckets
    where id = 'course-videos'
      and public = false
      and file_size_limit = 262144000
      and allowed_mime_types = array['video/mp4']
  ) then
    raise exception 'The course-videos bucket already exists with incompatible settings. Review it before applying this migration.';
  end if;
end;
$$;

alter table storage.objects enable row level security;

drop policy if exists course_videos_admin_insert on storage.objects;
create policy course_videos_admin_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'course-videos'
    and public.has_admin_permission('manage_courses')
    and exists (
      select 1
      from public.courses c
      where c.id::text = split_part(storage.objects.name, '/', 1)
    )
    and split_part(storage.objects.name, '/', 2) <> ''
  );

drop policy if exists course_videos_authorized_read on storage.objects;
create policy course_videos_authorized_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'course-videos'
    and (
      public.has_admin_permission('manage_courses')
      or exists (
        select 1
        from public.courses c
        where c.video_path = storage.objects.name
          and c.status = 'published'
          and public.has_course_access(c.id)
      )
    )
  );

drop policy if exists course_videos_admin_update on storage.objects;
create policy course_videos_admin_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'course-videos'
    and public.has_admin_permission('manage_courses')
  )
  with check (
    bucket_id = 'course-videos'
    and public.has_admin_permission('manage_courses')
  );

drop policy if exists course_videos_admin_delete on storage.objects;
create policy course_videos_admin_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'course-videos'
    and public.has_admin_permission('manage_courses')
  );

-- 4. Store/clear course video metadata through a permission-checked RPC.
-- The server action separately downloads and validates the stored MP4 before
-- calling this function.
create or replace function public.save_course_video(
  target_course_id uuid,
  requested_video_path text,
  requested_video_file_name text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, storage, pg_temp
as $$
begin
  if auth.uid() is null or not public.has_admin_permission('manage_courses') then
    raise exception 'Course management permission required';
  end if;

  if (requested_video_path is null) <> (requested_video_file_name is null) then
    raise exception 'Course video path and filename must be supplied together';
  end if;

  if requested_video_path is not null then
    if length(requested_video_path) > 500
       or requested_video_path !~ ('^' || target_course_id::text || '/[A-Za-z0-9._-]{1,180}$')
       or requested_video_file_name is null
       or length(btrim(requested_video_file_name)) not between 1 and 255
       or lower(requested_video_file_name) not like '%.mp4' then
      raise exception 'Course video metadata is invalid';
    end if;

    if not exists (
      select 1
      from storage.objects o
      where o.bucket_id = 'course-videos'
        and o.name = requested_video_path
    ) then
      raise exception 'The uploaded course video was not found in private Storage';
    end if;
  end if;

  update public.courses
  set video_path = requested_video_path,
      video_file_name = requested_video_file_name,
      updated_at = now()
  where id = target_course_id
    and status <> 'archived';

  if not found then
    raise exception 'Active course not found';
  end if;
end;
$$;

revoke all on function public.save_course_video(uuid, text, text) from public, anon;
grant execute on function public.save_course_video(uuid, text, text) to authenticated;

commit;
