-- =============================================================================
-- Stage 2: upload rules
-- A client may remove their own uploaded file only while the order is still
-- "Awaiting Upload" — the same rule as the order_files table — so the stored
-- file and its record can never get out of step once James starts work.
-- Safe to run more than once.
-- =============================================================================

drop policy if exists "storage: client deletes own uploads; admin any" on storage.objects;
drop policy if exists "storage: delete own pending uploads or admin" on storage.objects;

create policy "storage: delete own pending uploads or admin" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'client-files'
    and (
      public.is_admin()
      or (
        (storage.foldername(name))[1] = auth.uid()::text
        and (storage.foldername(name))[3] in ('resume', 'supporting')
        and exists (
          select 1 from public.orders o
          where o.id::text = (storage.foldername(name))[2]
            and o.user_id = auth.uid()
            and o.status = 'awaiting_upload'
        )
      )
    )
  );
