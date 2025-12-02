import { useState, useMemo, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Plus, FolderOpen, Calendar, User, TrendingUp, Sparkles, X, ArrowRight, Languages, Search, Filter, BarChart3, Trash2, Keyboard } from 'lucide-react';
import { projectAPI } from '../services/api';
import { useProjectsRealtime } from '../hooks/useRealtime';
import { useCommonShortcuts } from '../hooks/useKeyboardShortcuts';
import toast from 'react-hot-toast';

export default function Dashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const searchInputRef = useRef(null);
  const [isCreating, setIsCreating] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState('created_at');
  const [newProject, setNewProject] = useState({
    name: '',
    description: '',
    createdBy: 'Marketing Team'
  });

  // Enable real-time updates
  useProjectsRealtime();

  // Keyboard shortcuts
  useCommonShortcuts({
    onNewProject: () => setIsCreating(true),
    onSearch: () => searchInputRef.current?.focus(),
    onEscape: () => {
      setIsCreating(false);
      setShowShortcuts(false);
    },
    onHelp: () => setShowShortcuts(true),
  });

  const { data: projects, isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const response = await projectAPI.getAll();
      return response.data;
    }
  });

  const createMutation = useMutation({
    mutationFn: (data) => projectAPI.create(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries(['projects']);
      toast.success('Project created successfully!');
      setIsCreating(false);
      setNewProject({ name: '', description: '', createdBy: 'Marketing Team' });
      navigate(`/projects/${response.data.id}`);
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to create project');
    }
  });

  const handleCreateProject = (e) => {
    e.preventDefault();
    if (!newProject.name.trim()) {
      toast.error('Please enter a project name');
      return;
    }
    createMutation.mutate(newProject);
  };

  const deleteMutation = useMutation({
    mutationFn: (id) => projectAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['projects']);
      toast.success('Project deleted');
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to delete project');
    }
  });

  // Calculate overall stats
  const overallStats = useMemo(() => {
    if (!projects || projects.length === 0) {
      return { total: 0, approved: 0, pending: 0, projects: 0 };
    }
    return projects.reduce((acc, p) => ({
      total: acc.total + (p.total_items || 0),
      approved: acc.approved + (p.approved_items || 0),
      pending: acc.pending + (p.pending_items || 0),
      projects: acc.projects + 1
    }), { total: 0, approved: 0, pending: 0, projects: 0 });
  }, [projects]);

  // Filter and sort projects
  const filteredProjects = useMemo(() => {
    if (!projects) return [];

    let filtered = projects.filter(project => {
      const matchesSearch = searchQuery === '' ||
        project.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        project.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        project.created_by?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = filterStatus === 'all' || project.status === filterStatus;
      return matchesSearch && matchesStatus;
    });

    // Sort
    filtered.sort((a, b) => {
      if (sortBy === 'created_at') return new Date(b.created_at) - new Date(a.created_at);
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'progress') {
        const progressA = a.total_items > 0 ? (a.approved_items / a.total_items) : 0;
        const progressB = b.total_items > 0 ? (b.approved_items / b.total_items) : 0;
        return progressB - progressA;
      }
      return 0;
    });

    return filtered;
  }, [projects, searchQuery, filterStatus, sortBy]);

  const handleDeleteProject = (e, projectId) => {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to delete this project? This action cannot be undone.')) {
      deleteMutation.mutate(projectId);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="relative">
          <div className="w-16 h-16 rounded-full border-4 border-primary-100"></div>
          <div className="absolute top-0 left-0 w-16 h-16 rounded-full border-4 border-primary-500 border-t-transparent animate-spin"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Hero Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-yes-navy via-yes-navy-light to-yes-navy rounded-3xl p-8 md:p-12">
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 right-0 w-96 h-96 bg-primary-500 rounded-full blur-3xl transform translate-x-1/2 -translate-y-1/2"></div>
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-primary-400 rounded-full blur-3xl transform -translate-x-1/2 translate-y-1/2"></div>
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur rounded-full">
              <Languages className="w-4 h-4 text-primary-300" />
              <span className="text-sm text-primary-200 font-medium">Multilingual Content Platform</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold text-white leading-tight">
              Your Translation<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary-300 to-primary-500">
                Projects
              </span>
            </h1>
            <p className="text-gray-300 text-lg max-w-md">
              Manage multilingual content handover between marketing and development teams.
            </p>
          </div>

          <button
            onClick={() => setIsCreating(true)}
            className="group flex items-center gap-3 bg-primary-500 hover:bg-primary-600 text-white px-6 py-4 rounded-2xl font-semibold shadow-button transition-all duration-300 hover:-translate-y-1 hover:shadow-glow"
          >
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <Plus className="w-5 h-5" />
            </div>
            <span>New Project</span>
            <ArrowRight className="w-5 h-5 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
          </button>
        </div>
      </div>

      {/* Overall Stats */}
      {projects && projects.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card bg-gradient-to-br from-yes-navy/5 to-transparent">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-yes-navy/10 rounded-xl flex items-center justify-center">
                <FolderOpen className="w-5 h-5 text-yes-navy" />
              </div>
              <div>
                <div className="text-2xl font-bold text-yes-navy">{overallStats.projects}</div>
                <div className="text-xs text-gray-500">Projects</div>
              </div>
            </div>
          </div>
          <div className="card bg-gradient-to-br from-gray-50 to-transparent">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-gray-600" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-700">{overallStats.total}</div>
                <div className="text-xs text-gray-500">Total Items</div>
              </div>
            </div>
          </div>
          <div className="card bg-gradient-to-br from-emerald-50 to-transparent">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <div className="text-2xl font-bold text-emerald-600">{overallStats.approved}</div>
                <div className="text-xs text-gray-500">Approved</div>
              </div>
            </div>
          </div>
          <div className="card bg-gradient-to-br from-amber-50 to-transparent">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <div className="text-2xl font-bold text-amber-600">{overallStats.pending}</div>
                <div className="text-xs text-gray-500">Pending</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search and Filter Bar */}
      {projects && projects.length > 0 && (
        <div className="flex flex-col md:flex-row gap-3 p-4 bg-white rounded-2xl shadow-card border border-gray-100">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search projects... (Press / to focus)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input pl-10 w-full"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="input min-w-[130px]"
            >
              <option value="all">All Status</option>
              <option value="draft">Draft</option>
              <option value="in_progress">In Progress</option>
              <option value="review">Review</option>
              <option value="completed">Completed</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="input min-w-[130px]"
            >
              <option value="created_at">Newest First</option>
              <option value="name">Name A-Z</option>
              <option value="progress">Progress</option>
            </select>
            {(searchQuery || filterStatus !== 'all') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setFilterStatus('all');
                }}
                className="btn btn-secondary px-3"
                title="Clear filters"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => setShowShortcuts(true)}
              className="btn btn-secondary px-3"
              title="Keyboard shortcuts (?)"
            >
              <Keyboard className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Modal */}
      {showShortcuts && (
        <div className="modal-overlay" onClick={() => setShowShortcuts(false)}>
          <div className="modal-content max-w-md p-0 overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-r from-yes-navy to-yes-navy-light p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center">
                    <Keyboard className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Keyboard Shortcuts</h2>
                    <p className="text-gray-300 text-sm">Navigate faster with your keyboard</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowShortcuts(false)}
                  className="w-8 h-8 bg-white/10 hover:bg-white/20 rounded-lg flex items-center justify-center transition-colors"
                >
                  <X className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">General</h3>
                <div className="space-y-2">
                  <div className="flex items-center justify-between py-2">
                    <span className="text-gray-700">New Project</span>
                    <kbd className="px-2 py-1 bg-gray-100 rounded text-xs font-mono">⌘ N</kbd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-gray-700">Search</span>
                    <div className="flex gap-1">
                      <kbd className="px-2 py-1 bg-gray-100 rounded text-xs font-mono">⌘ K</kbd>
                      <span className="text-gray-400">or</span>
                      <kbd className="px-2 py-1 bg-gray-100 rounded text-xs font-mono">/</kbd>
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-gray-700">Close Modal</span>
                    <kbd className="px-2 py-1 bg-gray-100 rounded text-xs font-mono">Esc</kbd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-gray-700">Show Shortcuts</span>
                    <kbd className="px-2 py-1 bg-gray-100 rounded text-xs font-mono">?</kbd>
                  </div>
                </div>
              </div>
              <div className="space-y-3 pt-4 border-t">
                <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Review Page</h3>
                <div className="space-y-2">
                  <div className="flex items-center justify-between py-2">
                    <span className="text-gray-700">Select All</span>
                    <kbd className="px-2 py-1 bg-gray-100 rounded text-xs font-mono">⌘ A</kbd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-gray-700">Approve Selected</span>
                    <kbd className="px-2 py-1 bg-gray-100 rounded text-xs font-mono">⌘ ⇧ A</kbd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-gray-700">Reject Selected</span>
                    <kbd className="px-2 py-1 bg-gray-100 rounded text-xs font-mono">⌘ ⇧ R</kbd>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Project Modal */}
      {isCreating && (
        <div className="modal-overlay" onClick={() => setIsCreating(false)}>
          <div className="modal-content p-0 overflow-hidden" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-primary-500 to-primary-600 p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Create New Project</h2>
                    <p className="text-primary-100 text-sm">Start a new translation workflow</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsCreating(false)}
                  className="w-8 h-8 bg-white/10 hover:bg-white/20 rounded-lg flex items-center justify-center transition-colors"
                >
                  <X className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleCreateProject} className="p-6 space-y-5">
              <div>
                <label className="label">Project Name *</label>
                <input
                  type="text"
                  className="input"
                  value={newProject.name}
                  onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                  placeholder="Q4 Website Refresh"
                  autoFocus
                />
              </div>
              <div>
                <label className="label">Description</label>
                <textarea
                  className="input resize-none"
                  rows={3}
                  value={newProject.description}
                  onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                  placeholder="Describe this project..."
                />
              </div>
              <div>
                <label className="label">Created By</label>
                <input
                  type="text"
                  className="input"
                  value={newProject.createdBy}
                  onChange={(e) => setNewProject({ ...newProject, createdBy: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="btn btn-secondary"
                  disabled={createMutation.isPending}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={createMutation.isPending}
                >
                  {createMutation.isPending ? (
                    <span className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      Creating...
                    </span>
                  ) : (
                    'Create Project'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Projects Grid */}
      {filteredProjects.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((project, index) => (
            <div
              key={project.id}
              className="card-interactive group animate-fade-in-up"
              style={{ animationDelay: `${index * 0.05}s` }}
              onClick={() => navigate(`/projects/${project.id}`)}
            >
              {/* Card Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-primary-100 to-primary-50 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                    <FolderOpen className="w-6 h-6 text-primary-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-yes-navy group-hover:text-primary-600 transition-colors">
                      {project.name}
                    </h3>
                    <span className={`badge ${
                      project.status === 'completed' ? 'badge-success' :
                      project.status === 'in_progress' ? 'badge-info' :
                      project.status === 'review' ? 'badge-warning' :
                      'badge-neutral'
                    }`}>
                      {project.status?.replace('_', ' ') || 'draft'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => handleDeleteProject(e, project.id)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-red-50 text-gray-400 hover:text-red-500 transition-all"
                    title="Delete project"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <ArrowRight className="w-5 h-5 text-gray-300 group-hover:text-primary-500 group-hover:translate-x-1 transition-all" />
                </div>
              </div>

              {/* Description */}
              {project.description && (
                <p className="text-sm text-gray-500 mb-4 line-clamp-2">
                  {project.description}
                </p>
              )}

              {/* Meta Info */}
              <div className="flex items-center gap-4 text-sm text-gray-400 mb-4">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" />
                  <span>{new Date(project.created_at).toLocaleDateString()}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <User className="w-4 h-4" />
                  <span>{project.created_by}</span>
                </div>
              </div>

              {/* Statistics - will be computed from translations */}
              <div className="pt-4 border-t border-gray-100">
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-yes-navy">
                      {project.total_items || 0}
                    </div>
                    <div className="text-xs text-gray-500">Total</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-emerald-500">
                      {project.approved_items || 0}
                    </div>
                    <div className="text-xs text-gray-500">Approved</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-amber-500">
                      {project.pending_items || 0}
                    </div>
                    <div className="text-xs text-gray-500">Pending</div>
                  </div>
                </div>

                {/* Progress Bar */}
                {(project.total_items || 0) > 0 && (
                  <div className="mt-4">
                    <div className="progress-bar">
                      <div
                        className="progress-bar-fill"
                        style={{
                          width: `${Math.round(((project.approved_items || 0) / project.total_items) * 100)}%`
                        }}
                      ></div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : projects && projects.length > 0 ? (
        // No results from filter
        <div className="empty-state">
          <div className="w-24 h-24 mx-auto bg-gradient-to-br from-gray-100 to-gray-50 rounded-3xl flex items-center justify-center mb-6">
            <Search className="w-12 h-12 text-gray-400" />
          </div>
          <h3 className="empty-state-title">No matching projects</h3>
          <p className="empty-state-text">Try adjusting your search or filter criteria</p>
          <button
            onClick={() => {
              setSearchQuery('');
              setFilterStatus('all');
            }}
            className="btn btn-secondary"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        // No projects at all
        <div className="empty-state">
          <div className="w-24 h-24 mx-auto bg-gradient-to-br from-primary-100 to-primary-50 rounded-3xl flex items-center justify-center mb-6 animate-float">
            <FolderOpen className="w-12 h-12 text-primary-400" />
          </div>
          <h3 className="empty-state-title">No projects yet</h3>
          <p className="empty-state-text">Get started by creating your first translation project</p>
          <button
            onClick={() => setIsCreating(true)}
            className="btn btn-primary"
          >
            <Plus className="w-5 h-5 mr-2" />
            Create Project
          </button>
        </div>
      )}
    </div>
  );
}
