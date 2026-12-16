-- =============================================================================
-- Student Project Management Platform - Row Level Security (RLS) Policies
-- Execute this file AFTER schema.sql in the Supabase SQL Editor
-- =============================================================================

-- Helper functions (SECURITY DEFINER avoids recursive RLS queries)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.users WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_project_member(p_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = p_project_id
      AND (
        p.created_by = auth.uid()
        OR p.faculty_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.teams t
          WHERE t.project_id = p.id AND t.student_id = auth.uid()
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_project_student_member(p_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = p_project_id
      AND (
        p.created_by = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.teams t
          WHERE t.project_id = p.id AND t.student_id = auth.uid()
        )
      )
  );
$$;

-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- USERS POLICIES
-- =============================================================================
DROP POLICY IF EXISTS "users_select_authenticated" ON public.users;
CREATE POLICY "users_select_authenticated"
  ON public.users FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR public.current_user_role() IN ('admin', 'faculty')
    OR role IN ('student', 'faculty')
  );

DROP POLICY IF EXISTS "users_update_self_or_admin" ON public.users;
CREATE POLICY "users_update_self_or_admin"
  ON public.users FOR UPDATE
  TO authenticated
  USING (id = auth.uid() OR public.current_user_role() = 'admin')
  WITH CHECK (
    public.current_user_role() = 'admin'
    OR (id = auth.uid() AND role = (SELECT u.role FROM public.users u WHERE u.id = auth.uid()))
  );

DROP POLICY IF EXISTS "users_delete_admin_only" ON public.users;
CREATE POLICY "users_delete_admin_only"
  ON public.users FOR DELETE
  TO authenticated
  USING (public.current_user_role() = 'admin' AND id <> auth.uid());

-- =============================================================================
-- PROJECTS POLICIES
-- =============================================================================
DROP POLICY IF EXISTS "projects_select_scoped" ON public.projects;
CREATE POLICY "projects_select_scoped"
  ON public.projects FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR public.is_project_member(id)
  );

DROP POLICY IF EXISTS "projects_insert_student_or_admin" ON public.projects;
CREATE POLICY "projects_insert_student_or_admin"
  ON public.projects FOR INSERT
  TO authenticated
  WITH CHECK (
    public.current_user_role() IN ('student', 'admin')
    AND created_by = auth.uid()
  );

DROP POLICY IF EXISTS "projects_update_scoped" ON public.projects;
CREATE POLICY "projects_update_scoped"
  ON public.projects FOR UPDATE
  TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR (public.current_user_role() = 'faculty' AND faculty_id = auth.uid())
    OR (public.current_user_role() = 'student' AND public.is_project_student_member(id))
  )
  WITH CHECK (
    public.current_user_role() = 'admin'
    OR (public.current_user_role() = 'faculty' AND faculty_id = auth.uid())
    OR (
      public.current_user_role() = 'student'
      AND public.is_project_student_member(id)
      AND faculty_id IS NOT DISTINCT FROM (SELECT p.faculty_id FROM public.projects p WHERE p.id = projects.id)
    )
  );

DROP POLICY IF EXISTS "projects_delete_owner_or_admin" ON public.projects;
CREATE POLICY "projects_delete_owner_or_admin"
  ON public.projects FOR DELETE
  TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR created_by = auth.uid()
  );

-- =============================================================================
-- TEAMS POLICIES
-- =============================================================================
DROP POLICY IF EXISTS "teams_select_scoped" ON public.teams;
CREATE POLICY "teams_select_scoped"
  ON public.teams FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR public.is_project_member(project_id)
  );

DROP POLICY IF EXISTS "teams_insert_member_or_admin" ON public.teams;
CREATE POLICY "teams_insert_member_or_admin"
  ON public.teams FOR INSERT
  TO authenticated
  WITH CHECK (
    public.current_user_role() = 'admin'
    OR public.is_project_student_member(project_id)
  );

DROP POLICY IF EXISTS "teams_delete_member_or_admin" ON public.teams;
CREATE POLICY "teams_delete_member_or_admin"
  ON public.teams FOR DELETE
  TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR public.is_project_student_member(project_id)
  );

-- =============================================================================
-- DOCUMENTS POLICIES
-- =============================================================================
DROP POLICY IF EXISTS "documents_select_scoped" ON public.documents;
CREATE POLICY "documents_select_scoped"
  ON public.documents FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR public.is_project_member(project_id)
  );

DROP POLICY IF EXISTS "documents_insert_student_member_or_admin" ON public.documents;
CREATE POLICY "documents_insert_student_member_or_admin"
  ON public.documents FOR INSERT
  TO authenticated
  WITH CHECK (
    uploaded_by = auth.uid()
    AND (
      public.current_user_role() = 'admin'
      OR public.is_project_student_member(project_id)
    )
  );

DROP POLICY IF EXISTS "documents_delete_uploader_or_admin" ON public.documents;
CREATE POLICY "documents_delete_uploader_or_admin"
  ON public.documents FOR DELETE
  TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR uploaded_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.created_by = auth.uid()
    )
  );

-- =============================================================================
-- FEEDBACK POLICIES
-- =============================================================================
DROP POLICY IF EXISTS "feedback_select_scoped" ON public.feedback;
CREATE POLICY "feedback_select_scoped"
  ON public.feedback FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR public.is_project_member(project_id)
  );

DROP POLICY IF EXISTS "feedback_insert_assigned_faculty_or_admin" ON public.feedback;
CREATE POLICY "feedback_insert_assigned_faculty_or_admin"
  ON public.feedback FOR INSERT
  TO authenticated
  WITH CHECK (
    faculty_id = auth.uid()
    AND (
      public.current_user_role() = 'admin'
      OR (
        public.current_user_role() = 'faculty'
        AND EXISTS (
          SELECT 1 FROM public.projects p
          WHERE p.id = project_id AND p.faculty_id = auth.uid()
        )
      )
    )
  );

-- =============================================================================
-- SUPABASE STORAGE POLICIES (Bucket: project-documents)
-- =============================================================================
DROP POLICY IF EXISTS "storage_read_project_documents" ON storage.objects;
CREATE POLICY "storage_read_project_documents"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'project-documents'
    AND (
      public.current_user_role() = 'admin'
      OR public.is_project_member((storage.foldername(name))[1]::UUID)
    )
  );

DROP POLICY IF EXISTS "storage_upload_project_documents" ON storage.objects;
CREATE POLICY "storage_upload_project_documents"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'project-documents'
    AND (
      public.current_user_role() = 'admin'
      OR public.is_project_student_member((storage.foldername(name))[1]::UUID)
    )
  );

DROP POLICY IF EXISTS "storage_delete_project_documents" ON storage.objects;
CREATE POLICY "storage_delete_project_documents"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'project-documents'
    AND (
      public.current_user_role() = 'admin'
      OR public.is_project_student_member((storage.foldername(name))[1]::UUID)
    )
  );
