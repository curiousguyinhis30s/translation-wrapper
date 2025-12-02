import { useState, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, X, Edit2, AlertCircle, ArrowLeft, CheckCircle2, XCircle, Square, CheckSquare, Search, Filter } from 'lucide-react';
import { translationAPI, projectAPI } from '../services/api';
import { useProjectRealtime } from '../hooks/useRealtime';
import { useBulkOperationsShortcuts } from '../hooks/useKeyboardShortcuts';
import toast from 'react-hot-toast';

export default function TranslationReview() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const searchInputRef = useRef(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editedContent, setEditedContent] = useState({});
  const [selectedIds, setSelectedIds] = useState(new Set());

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
    queryKey: ['translations', projectId, filterStatus],
    queryFn: async () => {
      const params = filterStatus !== 'all' ? { status: filterStatus } : {};
      const response = await translationAPI.getByProject(projectId, params);
      return response.data;
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, content }) => translationAPI.update(id, { content }),
    onSuccess: () => {
      queryClient.invalidateQueries(['translations', projectId]);
      toast.success('Translation updated');
      setEditingId(null);
      setEditedContent({});
    },
    onError: (error) => {
      toast.error(error.message || 'Update failed');
    }
  });

  const approveMutation = useMutation({
    mutationFn: (id) => translationAPI.approve(id, 'Marketing Team'),
    onSuccess: () => {
      queryClient.invalidateQueries(['translations', projectId]);
      queryClient.invalidateQueries(['stats', projectId]);
      toast.success('Translation approved');
    },
    onError: (error) => {
      toast.error(error.message || 'Approval failed');
    }
  });

  const rejectMutation = useMutation({
    mutationFn: (id) => translationAPI.reject(id, 'Needs revision'),
    onSuccess: () => {
      queryClient.invalidateQueries(['translations', projectId]);
      toast.success('Translation rejected');
    },
    onError: (error) => {
      toast.error(error.message || 'Rejection failed');
    }
  });

  // Bulk operations
  const bulkApproveMutation = useMutation({
    mutationFn: (ids) => translationAPI.bulkApprove(ids, 'Marketing Team'),
    onSuccess: (_, ids) => {
      queryClient.invalidateQueries(['translations', projectId]);
      queryClient.invalidateQueries(['stats', projectId]);
      toast.success(`${ids.length} translations approved`);
      setSelectedIds(new Set());
    },
    onError: (error) => {
      toast.error(error.message || 'Bulk approval failed');
    }
  });

  const bulkRejectMutation = useMutation({
    mutationFn: (ids) => translationAPI.bulkReject(ids, 'Needs revision'),
    onSuccess: (_, ids) => {
      queryClient.invalidateQueries(['translations', projectId]);
      toast.success(`${ids.length} translations rejected`);
      setSelectedIds(new Set());
    },
    onError: (error) => {
      toast.error(error.message || 'Bulk rejection failed');
    }
  });

  // Filter translations based on search - MUST be before functions that use it
  const filteredTranslations = useMemo(() => {
    if (!translations) return [];
    return translations.filter(item => {
      const matchesSearch = searchQuery === '' ||
        item.content_en?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.content_bm?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.content_zh?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.page?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.section?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesSearch;
    });
  }, [translations, searchQuery]);

  const toggleSelection = (id) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const toggleSelectAll = () => {
    if (filteredTranslations.length > 0 && selectedIds.size === filteredTranslations.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredTranslations.map(t => t.id)));
    }
  };

  const handleBulkApprove = () => {
    if (selectedIds.size === 0) {
      toast.error('Select items first');
      return;
    }
    bulkApproveMutation.mutate(Array.from(selectedIds));
  };

  const handleBulkReject = () => {
    if (selectedIds.size === 0) {
      toast.error('Select items first');
      return;
    }
    bulkRejectMutation.mutate(Array.from(selectedIds));
  };

  // Keyboard shortcuts for bulk operations
  useBulkOperationsShortcuts({
    onSelectAll: toggleSelectAll,
    onApproveSelected: handleBulkApprove,
    onRejectSelected: handleBulkReject,
    onDeselectAll: () => setSelectedIds(new Set()),
  });

  const handleEdit = (item) => {
    setEditingId(item.id);
    setEditedContent({
      bm: item.content_bm,
      zh: item.content_zh
    });
  };

  const handleSave = (id) => {
    updateMutation.mutate({ id, content: editedContent });
  };

  if (!project) {
    return <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
    </div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button onClick={() => navigate(`/projects/${projectId}`)} className="btn btn-secondary">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Review Translations</h1>
            <p className="text-gray-500">{project.name}</p>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="card space-y-4">
        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search translations by content, page, or section..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input pl-10 w-full"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center space-x-4">
            <span className="text-sm font-medium text-gray-700">Filter:</span>
            <div className="flex space-x-2">
              {['all', 'pending', 'approved', 'rejected'].map((status) => (
                <button
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    filterStatus === status
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </button>
              ))}
            </div>
            {/* Show count */}
            <span className="text-sm text-gray-500">
              {filteredTranslations.length} of {translations?.length || 0} items
            </span>
          </div>

          {/* Bulk Actions */}
          <div className="flex items-center space-x-3">
            <button
              onClick={toggleSelectAll}
              className="btn btn-secondary text-sm flex items-center gap-2"
            >
              {filteredTranslations.length > 0 && selectedIds.size === filteredTranslations.length ? (
                <CheckSquare className="w-4 h-4" />
              ) : (
                <Square className="w-4 h-4" />
              )}
              {selectedIds.size > 0 ? `${selectedIds.size} selected` : 'Select All'}
            </button>
            {selectedIds.size > 0 && (
              <>
                <button
                  onClick={handleBulkApprove}
                  className="btn btn-success text-sm flex items-center gap-2"
                  disabled={bulkApproveMutation.isPending}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve All
                </button>
                <button
                  onClick={handleBulkReject}
                  className="btn btn-danger text-sm flex items-center gap-2"
                  disabled={bulkRejectMutation.isPending}
                >
                  <XCircle className="w-4 h-4" />
                  Reject All
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Translation Items */}
      <div className="space-y-4">
        {filteredTranslations.length > 0 ? (
          filteredTranslations.map((item) => (
            <div key={item.id} className={`card ${selectedIds.has(item.id) ? 'ring-2 ring-primary-500 bg-primary-50/30' : ''}`}>
              {/* Item Header */}
              <div className="flex items-center justify-between mb-4 pb-4 border-b">
                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => toggleSelection(item.id)}
                    className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${
                      selectedIds.has(item.id)
                        ? 'bg-primary-500 border-primary-500 text-white'
                        : 'border-gray-300 hover:border-primary-400'
                    }`}
                  >
                    {selectedIds.has(item.id) && (
                      <Check className="w-3 h-3" />
                    )}
                  </button>
                  <span className="text-xs px-2 py-1 bg-gray-100 rounded">{item.page}</span>
                  <span className="text-xs text-gray-500">→ {item.section}</span>
                  <span className="text-xs text-gray-400">({item.element_type})</span>
                </div>
                <span className={`text-xs px-3 py-1 rounded-full font-medium ${
                  item.status === 'approved' ? 'bg-green-100 text-green-800' :
                  item.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-red-100 text-red-800'
                }`}>
                  {item.status}
                </span>
              </div>

              {/* Translation Grid */}
              <div className="grid grid-cols-3 gap-6 mb-4">
                {/* English Source */}
                <div>
                  <div className="text-sm font-semibold text-gray-600 mb-2">English (Source)</div>
                  <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <p className="text-gray-900">{item.content_en}</p>
                  </div>
                </div>

                {/* Malay Translation */}
                <div>
                  <div className="text-sm font-semibold text-gray-600 mb-2">Bahasa Malaysia</div>
                  {editingId === item.id ? (
                    <textarea
                      className="input w-full"
                      rows={4}
                      value={editedContent.bm || ''}
                      onChange={(e) => setEditedContent({ ...editedContent, bm: e.target.value })}
                    />
                  ) : (
                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                      <p className="text-gray-900">{item.content_bm || '-'}</p>
                    </div>
                  )}
                </div>

                {/* Chinese Translation */}
                <div>
                  <div className="text-sm font-semibold text-gray-600 mb-2">中文 (Chinese)</div>
                  {editingId === item.id ? (
                    <textarea
                      className="input w-full"
                      rows={4}
                      value={editedContent.zh || ''}
                      onChange={(e) => setEditedContent({ ...editedContent, zh: e.target.value })}
                    />
                  ) : (
                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                      <p className="text-gray-900">{item.content_zh || '-'}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between pt-4 border-t">
                <div className="text-xs text-gray-500">
                  {item.source_type === 'ocr' && (
                    <span className="mr-4">OCR Confidence: {item.ocr_confidence}%</span>
                  )}
                  {item.reviewer && (
                    <span>Reviewed by: {item.reviewer}</span>
                  )}
                </div>

                <div className="flex space-x-2">
                  {editingId === item.id ? (
                    <>
                      <button
                        onClick={() => {
                          setEditingId(null);
                          setEditedContent({});
                        }}
                        className="btn btn-secondary"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleSave(item.id)}
                        className="btn btn-primary"
                        disabled={updateMutation.isPending}
                      >
                        Save Changes
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => handleEdit(item)}
                        className="btn btn-secondary flex items-center space-x-2"
                      >
                        <Edit2 className="w-4 h-4" />
                        <span>Edit</span>
                      </button>
                      {item.status !== 'rejected' && (
                        <button
                          onClick={() => rejectMutation.mutate(item.id)}
                          className="btn btn-danger flex items-center space-x-2"
                          disabled={rejectMutation.isPending}
                        >
                          <X className="w-4 h-4" />
                          <span>Reject</span>
                        </button>
                      )}
                      {item.status !== 'approved' && (
                        <button
                          onClick={() => approveMutation.mutate(item.id)}
                          className="btn btn-success flex items-center space-x-2"
                          disabled={approveMutation.isPending}
                        >
                          <Check className="w-4 h-4" />
                          <span>Approve</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="card text-center py-12">
            <p className="text-gray-500">No translations to review</p>
          </div>
        )}
      </div>
    </div>
  );
}
