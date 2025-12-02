-- Translation Wrapper - Initial Database Schema
-- Run this in Supabase SQL Editor: https://supabase.com/dashboard/project/YOUR_PROJECT/sql

-- ============================================
-- PROJECTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS projects (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'in_progress', 'review', 'completed')),
  created_by TEXT NOT NULL,
  glossary_version TEXT DEFAULT 'v1.0',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TRANSLATIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS translations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  page TEXT NOT NULL,
  section TEXT NOT NULL,
  element_type TEXT DEFAULT 'other',
  element_name TEXT,
  content_en TEXT NOT NULL,
  content_bm TEXT DEFAULT '',
  content_zh TEXT DEFAULT '',
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  source_type TEXT DEFAULT 'text',
  ocr_confidence INTEGER,
  reviewer TEXT,
  reviewed_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index for faster project queries
CREATE INDEX IF NOT EXISTS idx_translations_project_id ON translations(project_id);
CREATE INDEX IF NOT EXISTS idx_translations_status ON translations(status);

-- ============================================
-- GLOSSARY TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS glossary (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  en TEXT NOT NULL,
  bm TEXT NOT NULL,
  zh TEXT NOT NULL,
  category TEXT DEFAULT 'general' CHECK (category IN ('brand', 'technical', 'product', 'general')),
  do_not_translate BOOLEAN DEFAULT FALSE,
  notes TEXT,
  version TEXT DEFAULT 'v1.0',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(en, version)
);

-- Create index for faster glossary lookups
CREATE INDEX IF NOT EXISTS idx_glossary_version ON glossary(version);
CREATE INDEX IF NOT EXISTS idx_glossary_category ON glossary(category);

-- ============================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS on all tables
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE glossary ENABLE ROW LEVEL SECURITY;

-- Create policies for authenticated users
-- Projects: Full access for authenticated users
CREATE POLICY "projects_authenticated_select" ON projects
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "projects_authenticated_insert" ON projects
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "projects_authenticated_update" ON projects
  FOR UPDATE TO authenticated
  USING (true);

CREATE POLICY "projects_authenticated_delete" ON projects
  FOR DELETE TO authenticated
  USING (true);

-- Translations: Full access for authenticated users
CREATE POLICY "translations_authenticated_select" ON translations
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "translations_authenticated_insert" ON translations
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "translations_authenticated_update" ON translations
  FOR UPDATE TO authenticated
  USING (true);

CREATE POLICY "translations_authenticated_delete" ON translations
  FOR DELETE TO authenticated
  USING (true);

-- Glossary: Full access for authenticated users
CREATE POLICY "glossary_authenticated_select" ON glossary
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "glossary_authenticated_insert" ON glossary
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "glossary_authenticated_update" ON glossary
  FOR UPDATE TO authenticated
  USING (true);

CREATE POLICY "glossary_authenticated_delete" ON glossary
  FOR DELETE TO authenticated
  USING (true);

-- ============================================
-- FUNCTIONS FOR UPDATED_AT TRIGGER
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
CREATE TRIGGER update_projects_updated_at
  BEFORE UPDATE ON projects
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_translations_updated_at
  BEFORE UPDATE ON translations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_glossary_updated_at
  BEFORE UPDATE ON glossary
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- SEED DATA: Sample Glossary Terms
-- ============================================
INSERT INTO glossary (en, bm, zh, category, do_not_translate, notes) VALUES
  ('Yes', 'Yes', 'Yes', 'brand', true, 'Brand name - do not translate'),
  ('Yes 4G', 'Yes 4G', 'Yes 4G', 'brand', true, 'Product name - do not translate'),
  ('Yes 5G', 'Yes 5G', 'Yes 5G', 'brand', true, 'Product name - do not translate'),
  ('Unlimited Data', 'Data Tanpa Had', '无限数据', 'product', false, 'Key product feature'),
  ('Prepaid', 'Prabayar', '预付费', 'product', false, 'Payment type'),
  ('Postpaid', 'Pascabayar', '后付费', 'product', false, 'Payment type'),
  ('SIM Card', 'Kad SIM', 'SIM卡', 'technical', false, 'Technical term'),
  ('Mobile App', 'Aplikasi Mudah Alih', '手机应用', 'technical', false, 'App reference'),
  ('Customer Service', 'Khidmat Pelanggan', '客户服务', 'general', false, 'Support reference'),
  ('Subscribe Now', 'Langgan Sekarang', '立即订阅', 'general', false, 'CTA button text')
ON CONFLICT (en, version) DO NOTHING;

-- ============================================
-- GRANT PERMISSIONS
-- ============================================
-- Ensure the authenticated role can access the tables
GRANT ALL ON projects TO authenticated;
GRANT ALL ON translations TO authenticated;
GRANT ALL ON glossary TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- ============================================
-- SUCCESS MESSAGE
-- ============================================
DO $$
BEGIN
  RAISE NOTICE 'Translation Wrapper database schema created successfully!';
  RAISE NOTICE 'Tables created: projects, translations, glossary';
  RAISE NOTICE 'RLS enabled with policies for authenticated users';
  RAISE NOTICE 'Sample glossary terms added';
END $$;
