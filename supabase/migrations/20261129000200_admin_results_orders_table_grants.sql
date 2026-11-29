-- Restore the narrowly scoped authenticated table privileges required by
-- the Orders admin loader and the result save RPC.
--
-- Row-level security remains enabled. Existing policies continue to determine
-- which authenticated users can read or modify each row.

GRANT SELECT ON TABLE public.course_guest_access TO authenticated;

GRANT INSERT, UPDATE ON TABLE public.results TO authenticated;

GRANT INSERT ON TABLE public.result_subjects TO authenticated;
