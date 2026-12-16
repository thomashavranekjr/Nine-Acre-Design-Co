-- The File viewer shows PNG images too (2026-12-15), so the page-files bucket accepts them.
-- Who may upload or open a file is unchanged (migration 20261209…).
update storage.buckets
set allowed_mime_types = array['application/pdf', 'text/html', 'image/png']
where id = 'page-files';
