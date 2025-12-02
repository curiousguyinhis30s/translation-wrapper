import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';

/**
 * Hook for real-time subscriptions to Supabase tables
 * Automatically invalidates React Query cache when data changes
 */
export function useRealtimeSubscription(table, queryKey, filter = null) {
  const queryClient = useQueryClient();

  useEffect(() => {
    let channel;

    const setupSubscription = () => {
      let subscription = supabase
        .channel(`${table}-changes`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: table,
            ...(filter && { filter })
          },
          (payload) => {
            console.log(`[Realtime] ${table} changed:`, payload.eventType);
            // Invalidate the query to refetch data
            queryClient.invalidateQueries({ queryKey: Array.isArray(queryKey) ? queryKey : [queryKey] });
          }
        );

      channel = subscription.subscribe((status) => {
        console.log(`[Realtime] ${table} subscription status:`, status);
      });
    };

    setupSubscription();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [table, queryKey, filter, queryClient]);
}

/**
 * Hook for project-specific real-time updates
 */
export function useProjectRealtime(projectId) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!projectId) return;

    const channel = supabase
      .channel(`project-${projectId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'translations',
          filter: `project_id=eq.${projectId}`
        },
        (payload) => {
          console.log('[Realtime] Translation changed:', payload.eventType);
          queryClient.invalidateQueries({ queryKey: ['translations', projectId] });
          queryClient.invalidateQueries({ queryKey: ['stats', projectId] });
          queryClient.invalidateQueries({ queryKey: ['project', projectId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [projectId, queryClient]);
}

/**
 * Hook for glossary real-time updates
 */
export function useGlossaryRealtime() {
  useRealtimeSubscription('glossary', 'glossary');
}

/**
 * Hook for projects list real-time updates
 */
export function useProjectsRealtime() {
  useRealtimeSubscription('projects', 'projects');
}
