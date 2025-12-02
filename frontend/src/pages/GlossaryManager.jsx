import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit2, Trash2, Search, Tag, BookOpen, Languages, X, AlertTriangle } from 'lucide-react';
import { glossaryAPI } from '../services/api';
import toast from 'react-hot-toast';

export default function GlossaryManager() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    en: '',
    bm: '',
    zh: '',
    category: 'general',
    doNotTranslate: false,
    notes: ''
  });

  const { data: glossary } = useQuery({
    queryKey: ['glossary'],
    queryFn: async () => {
      const response = await glossaryAPI.getAll({ version: 'v1.0' });
      return response.data;
    }
  });

  const createMutation = useMutation({
    mutationFn: (data) => glossaryAPI.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['glossary']);
      toast.success('Glossary term added');
      setIsAdding(false);
      resetForm();
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to add term');
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => glossaryAPI.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['glossary']);
      toast.success('Glossary term updated');
      setEditingId(null);
      resetForm();
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to update term');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => glossaryAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['glossary']);
      toast.success('Glossary term deleted');
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to delete term');
    }
  });

  const resetForm = () => {
    setFormData({
      en: '',
      bm: '',
      zh: '',
      category: 'general',
      doNotTranslate: false,
      notes: ''
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!formData.en || !formData.bm || !formData.zh) {
      toast.error('Please fill in all language fields');
      return;
    }

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData });
    } else {
      createMutation.mutate({ ...formData, version: 'v1.0' });
    }
  };

  const handleEdit = (term) => {
    setEditingId(term.id);
    setFormData({
      en: term.en,
      bm: term.bm,
      zh: term.zh,
      category: term.category,
      doNotTranslate: term.do_not_translate,
      notes: term.notes || ''
    });
    setIsAdding(true);
  };

  const filteredGlossary = glossary?.filter(term => {
    const matchesSearch = !searchTerm ||
      term.en.toLowerCase().includes(searchTerm.toLowerCase()) ||
      term.bm.toLowerCase().includes(searchTerm.toLowerCase()) ||
      term.zh.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCategory = filterCategory === 'all' || term.category === filterCategory;

    return matchesSearch && matchesCategory;
  });

  const categories = [...new Set(glossary?.map(t => t.category) || [])];

  const categoryColors = {
    brand: 'badge-pink',
    technical: 'badge-info',
    product: 'badge-success',
    general: 'badge-neutral'
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-yes-navy via-yes-navy-light to-yes-navy rounded-3xl p-8 md:p-10">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 right-0 w-80 h-80 bg-primary-500 rounded-full blur-3xl transform translate-x-1/3 -translate-y-1/3"></div>
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center">
              <BookOpen className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-white">Glossary Manager</h1>
              <p className="text-gray-300 mt-1">Manage brand terminology and translations</p>
            </div>
          </div>

          <button
            onClick={() => {
              setIsAdding(true);
              setEditingId(null);
              resetForm();
            }}
            className="btn btn-primary shadow-button"
          >
            <Plus className="w-5 h-5 mr-2" />
            Add Term
          </button>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="card">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search terms in any language..."
              className="input pl-12"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setFilterCategory('all')}
              className={`btn ${filterCategory === 'all' ? 'btn-primary' : 'btn-secondary'}`}
            >
              All
            </button>
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setFilterCategory(cat)}
                className={`btn capitalize ${filterCategory === cat ? 'btn-primary' : 'btn-secondary'}`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {isAdding && (
        <div className="modal-overlay" onClick={() => { setIsAdding(false); setEditingId(null); resetForm(); }}>
          <div className="modal-content max-w-2xl p-0 overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-r from-yes-navy to-yes-navy-light p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center">
                    <Languages className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">
                      {editingId ? 'Edit Term' : 'Add New Term'}
                    </h2>
                    <p className="text-gray-300 text-sm">Define translations across all languages</p>
                  </div>
                </div>
                <button
                  onClick={() => { setIsAdding(false); setEditingId(null); resetForm(); }}
                  className="w-8 h-8 bg-white/10 hover:bg-white/20 rounded-lg flex items-center justify-center transition-colors"
                >
                  <X className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="label">English *</label>
                  <input
                    type="text"
                    className="input"
                    value={formData.en}
                    onChange={(e) => setFormData({ ...formData, en: e.target.value })}
                    placeholder="Yes"
                  />
                </div>
                <div>
                  <label className="label">Bahasa Malaysia *</label>
                  <input
                    type="text"
                    className="input"
                    value={formData.bm}
                    onChange={(e) => setFormData({ ...formData, bm: e.target.value })}
                    placeholder="Yes"
                  />
                </div>
                <div>
                  <label className="label">中文 (Chinese) *</label>
                  <input
                    type="text"
                    className="input"
                    value={formData.zh}
                    onChange={(e) => setFormData({ ...formData, zh: e.target.value })}
                    placeholder="Yes"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label">Category</label>
                  <select
                    className="input"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  >
                    <option value="brand">Brand</option>
                    <option value="technical">Technical</option>
                    <option value="product">Product</option>
                    <option value="general">General</option>
                  </select>
                </div>
                <div className="flex items-end pb-3">
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${
                      formData.doNotTranslate ? 'bg-primary-500 border-primary-500' : 'border-gray-300 group-hover:border-primary-400'
                    }`}>
                      {formData.doNotTranslate && (
                        <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={formData.doNotTranslate}
                      onChange={(e) => setFormData({ ...formData, doNotTranslate: e.target.checked })}
                    />
                    <div>
                      <span className="text-sm font-medium text-yes-navy">Do Not Translate</span>
                      <p className="text-xs text-gray-500">Keep term as-is across all languages</p>
                    </div>
                  </label>
                </div>
              </div>
              <div>
                <label className="label">Notes</label>
                <textarea
                  className="input resize-none"
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Additional notes or usage guidelines..."
                />
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => { setIsAdding(false); setEditingId(null); resetForm(); }}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={createMutation.isPending || updateMutation.isPending}
                >
                  {(createMutation.isPending || updateMutation.isPending) ? (
                    <span className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      Saving...
                    </span>
                  ) : (
                    editingId ? 'Update Term' : 'Add Term'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Glossary Table */}
      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left py-4 px-6 font-semibold text-yes-navy text-sm">English</th>
                <th className="text-left py-4 px-6 font-semibold text-yes-navy text-sm">Bahasa Malaysia</th>
                <th className="text-left py-4 px-6 font-semibold text-yes-navy text-sm">Chinese</th>
                <th className="text-left py-4 px-6 font-semibold text-yes-navy text-sm">Category</th>
                <th className="text-left py-4 px-6 font-semibold text-yes-navy text-sm">Notes</th>
                <th className="text-right py-4 px-6 font-semibold text-yes-navy text-sm">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredGlossary && filteredGlossary.length > 0 ? (
                filteredGlossary.map((term, index) => (
                  <tr
                    key={term.id}
                    className="border-b border-gray-50 hover:bg-primary-50/30 transition-colors animate-fade-in"
                    style={{ animationDelay: `${index * 0.02}s` }}
                  >
                    <td className="py-4 px-6">
                      <div className="font-semibold text-yes-navy">{term.en}</div>
                      {term.do_not_translate && (
                        <div className="flex items-center gap-1 mt-1">
                          <AlertTriangle className="w-3 h-3 text-amber-500" />
                          <span className="text-xs text-amber-600 font-medium">DO NOT TRANSLATE</span>
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-6 text-gray-700">{term.bm}</td>
                    <td className="py-4 px-6 text-gray-700">{term.zh}</td>
                    <td className="py-4 px-6">
                      <span className={`badge ${categoryColors[term.category] || 'badge-neutral'} capitalize`}>
                        <Tag className="w-3 h-3 mr-1" />
                        {term.category}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-sm text-gray-500 max-w-[200px] truncate">
                      {term.notes || '-'}
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => handleEdit(term)}
                          className="icon-btn-pink"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete term "${term.en}"?`)) {
                              deleteMutation.mutate(term.id);
                            }
                          }}
                          className="icon-btn hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <div className="w-16 h-16 mx-auto bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
                      <BookOpen className="w-8 h-8 text-gray-400" />
                    </div>
                    <p className="text-gray-500 mb-4">No glossary terms found</p>
                    <button
                      onClick={() => {
                        setIsAdding(true);
                        setEditingId(null);
                        resetForm();
                      }}
                      className="btn btn-primary"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Your First Term
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {filteredGlossary && filteredGlossary.length > 0 && (
        <div className="text-sm text-gray-500 text-center">
          Showing <span className="font-semibold text-yes-navy">{filteredGlossary.length}</span> of{' '}
          <span className="font-semibold text-yes-navy">{glossary?.length || 0}</span> terms
        </div>
      )}
    </div>
  );
}
