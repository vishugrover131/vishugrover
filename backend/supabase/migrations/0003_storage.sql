-- Storage buckets: profile photos are public-readable (served in-app),
-- verification documents are private (owner + admin only).

insert into storage.buckets (id, name, public)
values ('profile-photos', 'profile-photos', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('verification-docs', 'verification-docs', false)
on conflict (id) do nothing;

-- profile-photos: anyone authenticated can read; a user can only write
-- into a path prefixed with their own uid, e.g. "<uid>/photo1.jpg".
create policy "profile_photos_public_read"
  on storage.objects for select
  using (bucket_id = 'profile-photos');

create policy "profile_photos_owner_write"
  on storage.objects for insert
  with check (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "profile_photos_owner_delete"
  on storage.objects for delete
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- verification-docs: private. Owner can upload; owner + admin can read.
create policy "verification_docs_owner_write"
  on storage.objects for insert
  with check (
    bucket_id = 'verification-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "verification_docs_owner_or_admin_read"
  on storage.objects for select
  using (
    bucket_id = 'verification-docs'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or is_admin(auth.uid())
    )
  );
