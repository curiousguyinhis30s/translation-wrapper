import { useEffect, useCallback } from 'react';

/**
 * Hook for keyboard shortcuts
 * @param {Object} shortcuts - Object mapping key combinations to callbacks
 * @param {Object} options - Options for the hook
 * @param {boolean} options.enabled - Whether shortcuts are enabled
 * @param {boolean} options.preventDefault - Whether to prevent default behavior
 */
export function useKeyboardShortcuts(shortcuts, options = {}) {
  const { enabled = true, preventDefault = true } = options;

  const handleKeyDown = useCallback((event) => {
    if (!enabled) return;

    // Don't trigger shortcuts when typing in inputs
    const target = event.target;
    const tagName = target.tagName.toLowerCase();
    if (tagName === 'input' || tagName === 'textarea' || target.isContentEditable) {
      // Allow Escape to work even in inputs
      if (event.key !== 'Escape') return;
    }

    // Build the key combination string
    const parts = [];
    if (event.metaKey || event.ctrlKey) parts.push('mod');
    if (event.altKey) parts.push('alt');
    if (event.shiftKey) parts.push('shift');
    parts.push(event.key.toLowerCase());
    const combo = parts.join('+');

    // Also check without modifiers for simple keys
    const simpleKey = event.key.toLowerCase();

    // Check if we have a handler for this combination
    const handler = shortcuts[combo] || shortcuts[simpleKey];
    if (handler) {
      if (preventDefault) {
        event.preventDefault();
      }
      handler(event);
    }
  }, [shortcuts, enabled, preventDefault]);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);
}

/**
 * Common shortcuts for the application
 * Usage: useCommonShortcuts({ onNewProject, onSearch, onHelp })
 */
export function useCommonShortcuts(handlers) {
  const shortcuts = {};

  if (handlers.onNewProject) {
    shortcuts['mod+n'] = handlers.onNewProject;
  }
  if (handlers.onSearch) {
    shortcuts['mod+k'] = handlers.onSearch;
    shortcuts['/'] = handlers.onSearch;
  }
  if (handlers.onSave) {
    shortcuts['mod+s'] = handlers.onSave;
  }
  if (handlers.onEscape) {
    shortcuts['escape'] = handlers.onEscape;
  }
  if (handlers.onHelp) {
    shortcuts['?'] = handlers.onHelp;
    shortcuts['shift+/'] = handlers.onHelp;
  }
  if (handlers.onBack) {
    shortcuts['mod+['] = handlers.onBack;
  }

  useKeyboardShortcuts(shortcuts);
}

/**
 * Hook for navigation shortcuts
 * Usage: useNavigationShortcuts(navigate)
 */
export function useNavigationShortcuts(navigate) {
  const shortcuts = {
    'g+h': () => navigate('/'),
    'g+g': () => navigate('/glossary'),
  };

  useKeyboardShortcuts(shortcuts);
}

/**
 * Hook for bulk operations shortcuts
 * Usage: useBulkOperationsShortcuts({ onSelectAll, onApproveSelected, onRejectSelected })
 */
export function useBulkOperationsShortcuts(handlers) {
  const shortcuts = {};

  if (handlers.onSelectAll) {
    shortcuts['mod+a'] = handlers.onSelectAll;
  }
  if (handlers.onApproveSelected) {
    shortcuts['mod+shift+a'] = handlers.onApproveSelected;
  }
  if (handlers.onRejectSelected) {
    shortcuts['mod+shift+r'] = handlers.onRejectSelected;
  }
  if (handlers.onDeselectAll) {
    shortcuts['escape'] = handlers.onDeselectAll;
  }

  useKeyboardShortcuts(shortcuts);
}
