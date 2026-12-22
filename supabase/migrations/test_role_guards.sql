-- Optional SQL-Migration: Rollen-Hilfsfunktionen & sichere RLS-Leitplanken für Test-Accounts (`role = 'test'`)
-- Hinweis: Dieses Skript ist idempotent und bricht bestehende öffentliche/authentifizierte Lesezugriffe
-- (z. B. für Ranglisten, Profile oder Live-Spiele) nicht ab. Die strengeren RLS-Policies sind bewusst
-- kommentiert, damit sie nach Prüfung der Frontend-Abfragen gezielt aktiviert werden können.

-- 1. Hilfsfunktion: Prüft, ob der aktuell angemeldete Nutzer in `public.profiles` die Rolle 'admin' hat.
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND lower(trim(coalesce(p.role, ''))) = 'admin'
  );
$$;

-- 2. Hilfsfunktion: Prüft, ob ein Ziel-Nutzer in `public.profiles` die Rolle 'test' hat.
CREATE OR REPLACE FUNCTION public.is_test_user(target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = target_user_id
      AND lower(trim(coalesce(p.role, ''))) = 'test'
  );
$$;

-- Ausführungsrechte so setzen, dass RLS-Policies und authentifizierte/öffentliche Lese-Policies
-- sauber ausgewertet werden können. Für anonyme Aufrufer liefert is_admin_user() stets false.
REVOKE ALL ON FUNCTION public.is_admin_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin_user() TO authenticated, anon, service_role;

REVOKE ALL ON FUNCTION public.is_test_user(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_test_user(uuid) TO authenticated, anon, service_role;

-- 3. Optionale, verschärfte RLS-Policies (erst nach Deployment der Frontend-Änderungen aktivieren)
--
-- A) `public.profiles`: Test-Profile nur für Admins oder den Account selbst sichtbar halten.
--    Hinweis: Standardmäßig erlaubt das bestehende Schema authentifizierten Nutzern SELECT (true).
--    Falls Sie diese Policy aktivieren, entfernen Sie zuvor die alte SELECT-Policy auf `profiles`.
/*
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'profiles'
      AND policyname = 'Test profiles visible only to self or admins'
  ) THEN
    DROP POLICY "Test profiles visible only to self or admins" ON public.profiles;
  END IF;

  CREATE POLICY "Test profiles visible only to self or admins"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (
      id = auth.uid()
      OR public.is_admin_user()
      OR lower(trim(coalesce(role, ''))) <> 'test'
    );
END $$;
*/

-- B) `public.game_results`: Ergebnisse von Test-Accounts aus öffentlichen Lesezugriffen heraushalten.
--    Hinweis: Nur aktivieren, wenn alte `FOR SELECT USING (true)`-Policy entfernt wurde.
/*
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'game_results'
      AND policyname = 'Hide test account game results from non-admins'
  ) THEN
    DROP POLICY "Hide test account game results from non-admins" ON public.game_results;
  END IF;

  CREATE POLICY "Hide test account game results from non-admins"
    ON public.game_results
    FOR SELECT
    TO anon, authenticated
    USING (
      user_id IS NULL
      OR user_id = auth.uid()
      OR public.is_admin_user()
      OR NOT public.is_test_user(user_id)
    );
END $$;
*/

-- C) `public.achievements`: Achievements von Test-Accounts nur für den Account selbst oder Admins.
/*
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'achievements'
      AND policyname = 'Hide test account achievements from non-admins'
  ) THEN
    DROP POLICY "Hide test account achievements from non-admins" ON public.achievements;
  END IF;

  CREATE POLICY "Hide test account achievements from non-admins"
    ON public.achievements
    FOR SELECT
    TO anon, authenticated
    USING (
      user_id IS NULL
      OR user_id = auth.uid()
      OR public.is_admin_user()
      OR NOT public.is_test_user(user_id)
    );
END $$;
*/

-- D) `public.active_games`: Live-Spiele von Test-Hosts nur für den Host selbst oder Admins.
/*
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'active_games'
      AND policyname = 'Hide test host active games from non-admins'
  ) THEN
    DROP POLICY "Hide test host active games from non-admins" ON public.active_games;
  END IF;

  CREATE POLICY "Hide test host active games from non-admins"
    ON public.active_games
    FOR SELECT
    TO anon, authenticated
    USING (
      host_user_id = auth.uid()
      OR public.is_admin_user()
      OR NOT public.is_test_user(host_user_id)
    );
END $$;
*/
