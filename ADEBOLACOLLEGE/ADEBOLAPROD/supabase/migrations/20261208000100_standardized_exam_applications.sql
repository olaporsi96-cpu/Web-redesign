-- Stores standardized-examination applications for the protected Admin workspace.
-- Candidate data includes NIN and other personal information. No anon/authenticated
-- table access or client-side RLS policies are granted. Server actions verify the
-- signed-in Main Admin, then use the server-only Supabase service key.

create table if not exists public.standardized_exam_applications (
  id uuid primary key,
  applicant_name text not null check (length(btrim(applicant_name)) > 0),
  applicant_email text not null check (length(btrim(applicant_email)) > 3),
  exam_key text not null check (exam_key in (
    'jamb',
    'waec_neco_internal',
    'waec_neco_external',
    'kwara_bece'
  )),
  exam_title text not null check (length(btrim(exam_title)) > 0),
  registration_fee text not null,
  application_data jsonb not null check (jsonb_typeof(application_data) = 'array'),
  passport_photo_path text not null,
  passport_photo_name text not null,
  passport_photo_mime_type text not null check (passport_photo_mime_type in ('image/jpeg', 'image/png')),
  payment_proof_path text,
  payment_proof_name text,
  payment_proof_mime_type text check (
    payment_proof_mime_type is null
    or payment_proof_mime_type in ('image/jpeg', 'image/png', 'application/pdf')
  ),
  email_delivery jsonb not null default '[]'::jsonb check (jsonb_typeof(email_delivery) = 'array'),
  created_at timestamptz not null default now(),
  constraint standardized_exam_application_proof_metadata_check check (
    (payment_proof_path is null and payment_proof_name is null and payment_proof_mime_type is null)
    or
    (payment_proof_path is not null and payment_proof_name is not null and payment_proof_mime_type is not null)
  )
);

create index if not exists standardized_exam_applications_created_at_idx
  on public.standardized_exam_applications (created_at desc);
create index if not exists standardized_exam_applications_email_lower_idx
  on public.standardized_exam_applications (lower(applicant_email));
create index if not exists standardized_exam_applications_exam_key_idx
  on public.standardized_exam_applications (exam_key, created_at desc);

alter table public.standardized_exam_applications enable row level security;

-- Deny direct table access to browser roles. The application uses service_role
-- only after checking that the current signed-in user is an enabled Main Admin.
revoke all on table public.standardized_exam_applications from public, anon, authenticated;
grant all on table public.standardized_exam_applications to service_role;

comment on table public.standardized_exam_applications is
  'Private standardized examination applications; access is mediated by server-side Main Admin actions.';
