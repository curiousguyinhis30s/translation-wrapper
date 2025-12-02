import { supabase } from '../lib/supabase'

// Retry configuration
const RETRY_CONFIG = {
  maxRetries: 3,
  baseDelay: 1000,
  maxDelay: 5000
}

// Helper to format response like axios for compatibility
const formatResponse = (data, error) => {
  if (error) throw error
  return { data }
}

// Retry wrapper with exponential backoff
const withRetry = async (fn, retries = RETRY_CONFIG.maxRetries) => {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        const delay = Math.min(
          RETRY_CONFIG.baseDelay * Math.pow(2, attempt),
          RETRY_CONFIG.maxDelay
        );
        console.log(`[API] Retry attempt ${attempt + 1} after ${delay}ms`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
}

// Error enhancement for better user feedback
const enhanceError = (error, context) => {
  const enhanced = new Error(error.message || 'An error occurred');
  enhanced.code = error.code;
  enhanced.context = context;
  enhanced.details = error.details || error.hint;
  return enhanced;
}

// Projects API
export const projectAPI = {
  getAll: async () => {
    const { data: projects, error } = await supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) throw error

    // Fetch stats for all projects in parallel
    const projectsWithStats = await Promise.all(
      projects.map(async (project) => {
        const { data: translations } = await supabase
          .from('translations')
          .select('status')
          .eq('project_id', project.id)

        const stats = translations ? {
          total_items: translations.length,
          approved_items: translations.filter(t => t.status === 'approved').length,
          pending_items: translations.filter(t => t.status === 'pending').length,
          rejected_items: translations.filter(t => t.status === 'rejected').length
        } : { total_items: 0, approved_items: 0, pending_items: 0, rejected_items: 0 }

        return { ...project, ...stats }
      })
    )

    return { data: projectsWithStats }
  },

  getById: async (id) => {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('id', id)
      .single()
    return formatResponse(data, error)
  },

  create: async (projectData) => {
    const { data, error } = await supabase
      .from('projects')
      .insert([{
        name: projectData.name,
        description: projectData.description || '',
        created_by: projectData.createdBy || 'User',
        status: 'draft',
        glossary_version: projectData.glossaryVersion || 'v1.0'
      }])
      .select()
      .single()
    return formatResponse(data, error)
  },

  update: async (id, projectData) => {
    const { data, error } = await supabase
      .from('projects')
      .update({
        name: projectData.name,
        description: projectData.description,
        status: projectData.status,
        glossary_version: projectData.glossaryVersion,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single()
    return formatResponse(data, error)
  },

  delete: async (id) => {
    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('id', id)
    if (error) throw error
    return { data: { success: true } }
  },

  getStats: async (id) => {
    const { data: translations, error } = await supabase
      .from('translations')
      .select('status')
      .eq('project_id', id)

    if (error) throw error

    const stats = {
      total_items: translations.length,
      approved_items: translations.filter(t => t.status === 'approved').length,
      pending_items: translations.filter(t => t.status === 'pending').length,
      rejected_items: translations.filter(t => t.status === 'rejected').length
    }
    return { data: stats }
  }
}

// Translations API
export const translationAPI = {
  getByProject: async (projectId, params = {}) => {
    let query = supabase
      .from('translations')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })

    if (params.status) {
      query = query.eq('status', params.status)
    }
    if (params.page) {
      query = query.eq('page', params.page)
    }

    const { data, error } = await query
    return formatResponse(data, error)
  },

  getById: async (id) => {
    const { data, error } = await supabase
      .from('translations')
      .select('*')
      .eq('id', id)
      .single()
    return formatResponse(data, error)
  },

  create: async (translationData) => {
    const { data, error } = await supabase
      .from('translations')
      .insert([{
        project_id: translationData.projectId,
        page: translationData.page,
        section: translationData.section,
        element_type: translationData.elementType || 'other',
        element_name: translationData.elementName || '',
        content_en: translationData.content?.en || translationData.contentEn || '',
        content_bm: translationData.content?.bm || '',
        content_zh: translationData.content?.zh || '',
        status: 'pending',
        source_type: translationData.sourceType || 'text',
        ocr_confidence: translationData.ocrConfidence || null
      }])
      .select()
      .single()
    return formatResponse(data, error)
  },

  update: async (id, translationData) => {
    const updateData = {
      updated_at: new Date().toISOString()
    }

    if (translationData.page) updateData.page = translationData.page
    if (translationData.section) updateData.section = translationData.section
    if (translationData.elementType) updateData.element_type = translationData.elementType
    if (translationData.content?.en) updateData.content_en = translationData.content.en
    if (translationData.content?.bm) updateData.content_bm = translationData.content.bm
    if (translationData.content?.zh) updateData.content_zh = translationData.content.zh
    if (translationData.status) updateData.status = translationData.status
    if (translationData.notes) updateData.notes = translationData.notes

    const { data, error } = await supabase
      .from('translations')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()
    return formatResponse(data, error)
  },

  delete: async (id) => {
    const { error } = await supabase
      .from('translations')
      .delete()
      .eq('id', id)
    if (error) throw error
    return { data: { success: true } }
  },

  // AI Translation - calls Supabase Edge Function
  translate: async (id, data) => {
    const { data: translation, error: fetchError } = await supabase
      .from('translations')
      .select('*')
      .eq('id', id)
      .single()

    if (fetchError) throw fetchError

    // Call edge function for translation
    const { data: result, error } = await supabase.functions.invoke('translate', {
      body: {
        text: translation.content_en,
        targetLanguage: data.targetLanguage,
        glossaryVersion: data.glossaryVersion || 'v1.0'
      }
    })

    if (error) throw error

    // Update translation with result
    const updateField = data.targetLanguage === 'bm' ? 'content_bm' : 'content_zh'
    const { data: updated, error: updateError } = await supabase
      .from('translations')
      .update({ [updateField]: result.translation, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single()

    if (updateError) throw updateError
    return formatResponse(updated, null)
  },

  batchTranslate: async (projectId, data) => {
    const { data: translations, error: fetchError } = await supabase
      .from('translations')
      .select('*')
      .eq('project_id', projectId)
      .eq('status', 'pending')

    if (fetchError) throw fetchError

    // Call edge function for batch translation
    const { data: result, error } = await supabase.functions.invoke('translate', {
      body: {
        items: translations.map(t => ({ id: t.id, text: t.content_en })),
        targetLanguage: data.targetLanguage,
        glossaryVersion: data.glossaryVersion || 'v1.0',
        batch: true
      }
    })

    if (error) throw error

    // Update all translations with results
    const updateField = data.targetLanguage === 'bm' ? 'content_bm' : 'content_zh'
    for (const item of result.translations) {
      await supabase
        .from('translations')
        .update({ [updateField]: item.translation, updated_at: new Date().toISOString() })
        .eq('id', item.id)
    }

    return { data: { success: true, count: result.translations.length } }
  },

  approve: async (id, reviewer) => {
    const { data, error } = await supabase
      .from('translations')
      .update({
        status: 'approved',
        reviewer: reviewer || 'User',
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single()
    return formatResponse(data, error)
  },

  reject: async (id, notes) => {
    const { data, error } = await supabase
      .from('translations')
      .update({
        status: 'rejected',
        notes: notes || '',
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single()
    return formatResponse(data, error)
  },

  // Bulk operations
  bulkApprove: async (ids, reviewer) => {
    const { data, error } = await supabase
      .from('translations')
      .update({
        status: 'approved',
        reviewer: reviewer || 'User',
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .in('id', ids)
      .select()
    return formatResponse(data, error)
  },

  bulkReject: async (ids, notes) => {
    const { data, error } = await supabase
      .from('translations')
      .update({
        status: 'rejected',
        notes: notes || '',
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .in('id', ids)
      .select()
    return formatResponse(data, error)
  },

  bulkDelete: async (ids) => {
    const { error } = await supabase
      .from('translations')
      .delete()
      .in('id', ids)
    if (error) throw error
    return { data: { success: true, count: ids.length } }
  },

  // Get translation statistics by page
  getStatsByPage: async (projectId) => {
    const { data, error } = await supabase
      .from('translations')
      .select('page, status')
      .eq('project_id', projectId)

    if (error) throw error

    const pageStats = data.reduce((acc, t) => {
      if (!acc[t.page]) {
        acc[t.page] = { total: 0, approved: 0, pending: 0, rejected: 0 }
      }
      acc[t.page].total++
      acc[t.page][t.status]++
      return acc
    }, {})

    return { data: pageStats }
  }
}

// Glossary API
export const glossaryAPI = {
  getAll: async (params = {}) => {
    let query = supabase
      .from('glossary')
      .select('*')
      .eq('is_active', true)
      .order('en', { ascending: true })

    if (params.category) {
      query = query.eq('category', params.category)
    }
    if (params.version) {
      query = query.eq('version', params.version)
    }
    if (params.search) {
      query = query.or(`en.ilike.%${params.search}%,bm.ilike.%${params.search}%,zh.ilike.%${params.search}%`)
    }

    const { data, error } = await query
    return formatResponse(data, error)
  },

  getById: async (id) => {
    const { data, error } = await supabase
      .from('glossary')
      .select('*')
      .eq('id', id)
      .single()
    return formatResponse(data, error)
  },

  create: async (termData) => {
    const { data, error } = await supabase
      .from('glossary')
      .insert([{
        en: termData.en,
        bm: termData.bm,
        zh: termData.zh,
        category: termData.category || 'general',
        do_not_translate: termData.doNotTranslate || false,
        notes: termData.notes || '',
        version: termData.version || 'v1.0',
        is_active: true
      }])
      .select()
      .single()
    return formatResponse(data, error)
  },

  update: async (id, termData) => {
    const { data, error } = await supabase
      .from('glossary')
      .update({
        en: termData.en,
        bm: termData.bm,
        zh: termData.zh,
        category: termData.category,
        do_not_translate: termData.doNotTranslate,
        notes: termData.notes,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single()
    return formatResponse(data, error)
  },

  delete: async (id) => {
    // Soft delete by setting is_active to false
    const { error } = await supabase
      .from('glossary')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) throw error
    return { data: { success: true } }
  },

  bulkImport: async (terms) => {
    const { data, error } = await supabase
      .from('glossary')
      .insert(terms.map(term => ({
        en: term.en,
        bm: term.bm,
        zh: term.zh,
        category: term.category || 'general',
        do_not_translate: term.doNotTranslate || false,
        notes: term.notes || '',
        version: term.version || 'v1.0',
        is_active: true
      })))
      .select()
    return formatResponse(data, error)
  },

  getVersions: async () => {
    const { data, error } = await supabase
      .from('glossary')
      .select('version')
      .eq('is_active', true)

    if (error) throw error
    const versions = [...new Set(data.map(d => d.version))]
    return { data: versions }
  },

  getCategories: async () => {
    return { data: ['brand', 'technical', 'product', 'general'] }
  }
}

// Upload API - using Supabase Storage
export const uploadAPI = {
  uploadImage: async (formData) => {
    const file = formData.get('image')
    const fileName = `${Date.now()}-${file.name}`

    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('uploads')
      .upload(fileName, file)

    if (uploadError) throw uploadError

    // Call OCR edge function
    const { data: ocrResult, error: ocrError } = await supabase.functions.invoke('ocr', {
      body: { filePath: uploadData.path }
    })

    if (ocrError) throw ocrError
    return { data: ocrResult }
  },

  uploadImages: async (formData) => {
    const files = formData.getAll('images')
    const results = []

    for (const file of files) {
      const fileName = `${Date.now()}-${file.name}`
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('uploads')
        .upload(fileName, file)

      if (uploadError) throw uploadError

      const { data: ocrResult, error: ocrError } = await supabase.functions.invoke('ocr', {
        body: { filePath: uploadData.path }
      })

      if (ocrError) throw ocrError
      results.push(ocrResult)
    }

    return { data: results }
  },

  uploadBase64: async (data) => {
    const { data: ocrResult, error } = await supabase.functions.invoke('ocr', {
      body: { base64: data.image }
    })
    if (error) throw error
    return { data: ocrResult }
  }
}

// Export API
export const exportAPI = {
  exportExcel: async (projectId) => {
    const { data, error } = await supabase.functions.invoke('export', {
      body: { projectId, format: 'excel' }
    })
    if (error) throw error
    return { data }
  },

  exportJSON: async (projectId) => {
    // Get all project data for JSON export
    const { data: project } = await projectAPI.getById(projectId)
    const { data: translations } = await translationAPI.getByProject(projectId)
    const { data: glossary } = await glossaryAPI.getAll({ version: project.glossary_version })

    const exportData = {
      project,
      translations: translations.map(t => ({
        page: t.page,
        section: t.section,
        elementType: t.element_type,
        content: {
          en: t.content_en,
          bm: t.content_bm,
          zh: t.content_zh
        },
        status: t.status
      })),
      glossary
    }

    // Create downloadable blob
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)

    return { data: { downloadUrl: url, filename: `${project.name}-export.json` } }
  },

  exportPackage: async (projectId, options) => {
    const { data, error } = await supabase.functions.invoke('export', {
      body: { projectId, format: 'package', options }
    })
    if (error) throw error
    return { data }
  },

  getDownloadUrl: (filename) => {
    // For Supabase storage URLs
    const { data } = supabase.storage.from('exports').getPublicUrl(filename)
    return data.publicUrl
  }
}

export default { projectAPI, translationAPI, glossaryAPI, uploadAPI, exportAPI }
