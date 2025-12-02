import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, FileText, Image, Play, Eye, FileDown, ArrowLeft, Sparkles, X, CheckCircle2, Clock, AlertCircle, Search, Filter, RefreshCw } from 'lucide-react';
import { projectAPI, translationAPI, uploadAPI } from '../services/api';
import { useProjectRealtime } from '../hooks/useRealtime';
import toast from 'react-hot-toast';
import { useDropzone } from 'react-dropzone';

export default function ProjectDetails() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showAddText, setShowAddText] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPage, setFilterPage] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [newText, setNewText] = useState({
    page: '',
    section: '',
    elementType: 'heading',
    content: ''
  });

  // Enable real-time updates
  useProjectRealtime(projectId);

  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: async () => {
      const response = await projectAPI.getById(projectId);
      return response.data;
    }
  });

  const { data: translations } = useQuery({
    queryKey: ['translations', projectId],
    queryFn: async () => {
      const response = await translationAPI.getByProject(projectId);
      return response.data;
    }
  });

  const { data: stats } = useQuery({
    queryKey: ['stats', projectId],
    queryFn: async () => {
      const response = await projectAPI.getStats(projectId);
      return response.data;
    }
  });

  const createTextMutation = useMutation({
    mutationFn: (data) => translationAPI.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['translations', projectId]);
      queryClient.invalidateQueries(['stats', projectId]);
      toast.success('Content added successfully');
      setShowAddText(false);
      setNewText({ page: '', section: '', elementType: 'heading', content: '' });
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to add content');
    }
  });

  const uploadImageMutation = useMutation({
    mutationFn: (formData) => uploadAPI.uploadImage(formData),
    onSuccess: (response) => {
      queryClient.invalidateQueries(['translations', projectId]);
      queryClient.invalidateQueries(['stats', projectId]);
      const text = response.data?.text || response.data?.ocr?.text || 'Text extracted';
      toast.success(`Image processed! Extracted: "${text.substring(0, 50)}..."`);
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to process image');
    }
  });

  const batchTranslateMutation = useMutation({
    mutationFn: (data) => translationAPI.batchTranslate(projectId, data),
    onSuccess: (response) => {
      queryClient.invalidateQueries(['translations', projectId]);
      toast.success(`Generated ${response.data?.count || 'all'} translations!`);
    },
    onError: (error) => {
      toast.error(error.message || 'Translation failed');
    }
  });

  const onDrop = (acceptedFiles) => {
    if (!newText.page || !newText.section) {
      toast.error('Please enter Page and Section first');
      return;
    }

    acceptedFiles.forEach(file => {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('projectId', projectId);
      formData.append('page', newText.page);
      formData.append('section', newText.section);
      formData.append('elementType', 'other');

      uploadImageMutation.mutate(formData);
    });
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.webp'] },
    multiple: true
  });

  const handleAddText = (e) => {
    e.preventDefault();
    if (!newText.content.trim() || !newText.page || !newText.section) {
      toast.error('Please fill in all fields');
      return;
    }

    createTextMutation.mutate({
      projectId,
      page: newText.page,
      section: newText.section,
      elementType: newText.elementType,
      content: { en: newText.content }
    });
  };

  const handleGenerateTranslations = (targetLang) => {
    batchTranslateMutation.mutate({
      targetLanguage: targetLang,
      glossaryVersion: project?.glossary_version || 'v1.0'
    });
  };

  if (!project) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="relative">
          <div className="w-16 h-16 rounded-full border-4 border-primary-100"></div>
          <div className="absolute top-0 left-0 w-16 h-16 rounded-full border-4 border-primary-500 border-t-transparent animate-spin"></div>
        </div>
      </div>
    );
  }

  // Get unique pages for filter dropdown
  const uniquePages = useMemo(() => {
    if (!translations) return [];
    return [...new Set(translations.map(t => t.page))];
  }, [translations]);

  // Filter translations based on search and filters
  const filteredTranslations = useMemo(() => {
    if (!translations) return [];
    return translations.filter(item => {
      const matchesSearch = searchQuery === '' ||
        item.content_en?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.page?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.section?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesPage = filterPage === 'all' || item.page === filterPage;
      const matchesStatus = filterStatus === 'all' || item.status === filterStatus;
      return matchesSearch && matchesPage && matchesStatus;
    });
  }, [translations, searchQuery, filterPage, filterStatus]);

  const progressPercent = stats?.total_items > 0
    ? Math.round((stats.approved_items / stats.total_items) * 100)
    : 0;

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/')}
            className="btn btn-secondary btn-icon"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-yes-navy">{project.name}</h1>
            <p className="text-gray-500 mt-1">{project.description}</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => navigate(`/projects/${projectId}/review`)}
            className="btn btn-secondary"
          >
            <Eye className="w-4 h-4 mr-2" />
            Review
          </button>
          <button
            onClick={() => navigate(`/projects/${projectId}/export`)}
            className="btn btn-primary"
          >
            <FileDown className="w-4 h-4 mr-2" />
            Export
          </button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card group hover:border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-yes-navy/5 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <FileText className="w-6 h-6 text-yes-navy" />
            </div>
            <div>
              <div className="text-2xl font-bold text-yes-navy">{stats?.total_items || 0}</div>
              <div className="text-sm text-gray-500">Total Items</div>
            </div>
          </div>
        </div>
        <div className="card group hover:border-emerald-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <CheckCircle2 className="w-6 h-6 text-emerald-500" />
            </div>
            <div>
              <div className="text-2xl font-bold text-emerald-500">{stats?.approved_items || 0}</div>
              <div className="text-sm text-gray-500">Approved</div>
            </div>
          </div>
        </div>
        <div className="card group hover:border-amber-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-amber-50 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <Clock className="w-6 h-6 text-amber-500" />
            </div>
            <div>
              <div className="text-2xl font-bold text-amber-500">{stats?.pending_items || 0}</div>
              <div className="text-sm text-gray-500">Pending</div>
            </div>
          </div>
        </div>
        <div className="card group hover:border-primary-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-primary-50 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <Sparkles className="w-6 h-6 text-primary-500" />
            </div>
            <div>
              <div className="text-2xl font-bold text-primary-500">{progressPercent}%</div>
              <div className="text-sm text-gray-500">Progress</div>
            </div>
          </div>
          {/* Progress Bar */}
          <div className="mt-3">
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${progressPercent}%` }}></div>
            </div>
          </div>
        </div>
      </div>

      {/* Add Content Section */}
      <div className="card">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center">
            <Upload className="w-5 h-5 text-primary-600" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-yes-navy">Add Content</h2>
            <p className="text-sm text-gray-500">Upload text or images for translation</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <button
            onClick={() => setShowAddText(true)}
            className="group flex items-center justify-center gap-3 p-6 rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50/50 hover:border-primary-300 hover:bg-primary-50/50 transition-all duration-300"
          >
            <div className="w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
              <FileText className="w-6 h-6 text-gray-600 group-hover:text-primary-600" />
            </div>
            <span className="font-semibold text-gray-700 group-hover:text-primary-700">Add Text Manually</span>
          </button>

          <div
            {...getRootProps()}
            className={`group flex flex-col items-center justify-center gap-3 p-6 rounded-2xl border-2 border-dashed cursor-pointer transition-all duration-300 ${
              isDragActive
                ? 'border-primary-500 bg-primary-50'
                : 'border-gray-200 bg-gray-50/50 hover:border-primary-300 hover:bg-primary-50/50'
            }`}
          >
            <input {...getInputProps()} />
            <div className="w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
              <Image className="w-6 h-6 text-gray-600 group-hover:text-primary-600" />
            </div>
            <div className="text-center">
              <span className="font-semibold text-gray-700 group-hover:text-primary-700">
                {isDragActive ? 'Drop images here...' : 'Upload Images (OCR)'}
              </span>
              <p className="text-xs text-gray-500 mt-1">Drag & drop or click to upload</p>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-gray-100">
          <div className="flex items-center gap-3 mb-4">
            <Sparkles className="w-5 h-5 text-primary-500" />
            <h3 className="font-semibold text-yes-navy">Generate AI Translations</h3>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => handleGenerateTranslations('bm')}
              className="btn btn-primary"
              disabled={batchTranslateMutation.isPending}
            >
              {batchTranslateMutation.isPending ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2"></div>
              ) : (
                <Play className="w-4 h-4 mr-2" />
              )}
              Generate Bahasa Malaysia
            </button>
            <button
              onClick={() => handleGenerateTranslations('zh')}
              className="btn btn-primary"
              disabled={batchTranslateMutation.isPending}
            >
              {batchTranslateMutation.isPending ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2"></div>
              ) : (
                <Play className="w-4 h-4 mr-2" />
              )}
              Generate Chinese
            </button>
          </div>
        </div>
      </div>

      {/* Add Text Modal */}
      {showAddText && (
        <div className="modal-overlay" onClick={() => setShowAddText(false)}>
          <div className="modal-content max-w-lg p-0 overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-r from-yes-navy to-yes-navy-light p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center">
                    <FileText className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Add Text Content</h2>
                    <p className="text-gray-300 text-sm">Enter English text for translation</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAddText(false)}
                  className="w-8 h-8 bg-white/10 hover:bg-white/20 rounded-lg flex items-center justify-center transition-colors"
                >
                  <X className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>

            <form onSubmit={handleAddText} className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Page *</label>
                  <input
                    type="text"
                    className="input"
                    value={newText.page}
                    onChange={(e) => setNewText({ ...newText, page: e.target.value })}
                    placeholder="Homepage"
                  />
                </div>
                <div>
                  <label className="label">Section *</label>
                  <input
                    type="text"
                    className="input"
                    value={newText.section}
                    onChange={(e) => setNewText({ ...newText, section: e.target.value })}
                    placeholder="Hero"
                  />
                </div>
              </div>
              <div>
                <label className="label">Element Type</label>
                <select
                  className="input"
                  value={newText.elementType}
                  onChange={(e) => setNewText({ ...newText, elementType: e.target.value })}
                >
                  <option value="heading">Heading</option>
                  <option value="paragraph">Paragraph</option>
                  <option value="button">Button</option>
                  <option value="label">Label</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="label">English Content *</label>
                <textarea
                  className="input resize-none"
                  rows={4}
                  value={newText.content}
                  onChange={(e) => setNewText({ ...newText, content: e.target.value })}
                  placeholder="Enter English text..."
                />
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddText(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={createTextMutation.isPending}
                >
                  {createTextMutation.isPending ? 'Adding...' : 'Add Content'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Content List */}
      <div className="card">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-yes-navy/5 rounded-xl flex items-center justify-center">
              <FileText className="w-5 h-5 text-yes-navy" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-yes-navy">Content Items</h2>
              <p className="text-sm text-gray-500">
                {filteredTranslations.length} of {translations?.length || 0} items
              </p>
            </div>
          </div>
        </div>

        {/* Search and Filter Bar */}
        <div className="flex flex-col md:flex-row gap-3 mb-6 p-4 bg-gray-50 rounded-xl">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search content, page, or section..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input pl-10 w-full"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={filterPage}
              onChange={(e) => setFilterPage(e.target.value)}
              className="input min-w-[140px]"
            >
              <option value="all">All Pages</option>
              {uniquePages.map(page => (
                <option key={page} value={page}>{page}</option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="input min-w-[120px]"
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
            {(searchQuery || filterPage !== 'all' || filterStatus !== 'all') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setFilterPage('all');
                  setFilterStatus('all');
                }}
                className="btn btn-secondary px-3"
                title="Clear filters"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {filteredTranslations.length > 0 ? (
          <div className="space-y-3">
            {filteredTranslations.map((item, index) => (
              <div
                key={item.id}
                className="list-item group animate-fade-in"
                style={{ animationDelay: `${index * 0.03}s` }}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="badge badge-neutral">{item.page}</span>
                    <span className="text-gray-300">/</span>
                    <span className="text-xs text-gray-500">{item.section}</span>
                    <span className={`badge ml-auto ${
                      item.status === 'approved' ? 'badge-success' :
                      item.status === 'pending' ? 'badge-warning' :
                      'badge-pink'
                    }`}>
                      {item.status}
                    </span>
                  </div>
                  <p className="text-sm text-yes-navy truncate">{item.content_en}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state py-12">
            <div className="w-16 h-16 mx-auto bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
              <FileText className="w-8 h-8 text-gray-400" />
            </div>
            <p className="text-gray-500">No content added yet</p>
            <button
              onClick={() => setShowAddText(true)}
              className="btn btn-primary mt-4"
            >
              Add Your First Content
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
