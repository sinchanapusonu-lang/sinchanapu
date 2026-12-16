# Supabase Storage Configuration

The **Student Project Management Platform** stores uploaded project reports, documentation, and presentations (`.pdf`, `.docx`, `.pptx`) inside a private Supabase Storage bucket named `project-documents`.

## 1. Create the Storage Bucket

1. Open your Supabase Dashboard and navigate to **Storage**.
2. Click **New bucket**.
3. Set the **Name** to `project-documents`.
4. Leave **Public bucket** **OFF** (private bucket) so files are only accessible via authorized signed URLs or authenticated backend downloads.
5. Recommended file size limit: `20 MB` (`20971520` bytes).
6. Allowed MIME types:
   - `application/pdf`
   - `application/vnd.openxmlformats-officedocument.wordprocessingml.document`
   - `application/vnd.openxmlformats-officedocument.presentationml.presentation`

## 2. Optional SQL Bucket Creation

You can also create the bucket directly from the Supabase SQL Editor before running `database/policies.sql`:

```sql
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-documents',
  'project-documents',
  false,
  20971520,
  ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
ON CONFLICT (id) DO NOTHING;
```

## 3. Object Path Convention

All files uploaded through the Express backend follow the folder convention:

```
<project_id>/<timestamp>-<sanitized_filename>
```

Because `<project_id>` is the first folder segment (`(storage.foldername(name))[1]`), the RLS policies in `database/policies.sql` verify that only project team members, the assigned faculty guide, or administrators can download or delete project files.
