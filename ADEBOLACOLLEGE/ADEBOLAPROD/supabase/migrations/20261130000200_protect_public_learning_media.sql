begin;

-- Keep the featured learning video accessible through the application player,
-- but stop anonymous visitors from reading its Storage object directly.
update storage.buckets
set public = false
where id = 'elearning-public-media';

drop policy if exists elearning_public_video_read on storage.objects;
drop policy if exists elearning_private_video_main_admin_read on storage.objects;

create policy elearning_private_video_main_admin_read
  on storage.objects
  for select to authenticated
  using (bucket_id = 'elearning-public-media' and public.is_main_admin());

do $$
begin
  if not exists (
    select 1 from storage.buckets
    where id = 'elearning-public-media' and public = false
  ) then
    raise exception 'The E-Learning feature video bucket could not be made private';
  end if;
end;
$$;

commit;
