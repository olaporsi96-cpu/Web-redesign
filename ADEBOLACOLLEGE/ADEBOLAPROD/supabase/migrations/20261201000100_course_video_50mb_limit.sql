-- Align the MAIN production course-videos bucket with the current uploader limit.
-- The change only reduces the maximum accepted object size; it does not delete
-- existing videos or modify course metadata, payments, lessons, or entitlements.

begin;

update storage.buckets
set file_size_limit = 52428800
where id = 'course-videos';

do $$
begin
  if not exists (
    select 1
    from storage.buckets
    where id = 'course-videos'
      and public = false
      and file_size_limit = 52428800
      and allowed_mime_types = array['video/mp4']
  ) then
    raise exception 'The course-videos bucket is missing or incompatible. Review its privacy and MIME settings before continuing.';
  end if;
end;
$$;

commit;
