import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { TaskItem, TaskStatus } from './types';

export function useTasks() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTasks = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('tasks')
      .select(
        `
        id, document_id, department_id, department_name, task_description, deliverable, due_date, status, notes, updated_at,
        documents ( title, keywords, drive_web_view_link, approved_by_email )
      `,
      )
      .order('due_date', { ascending: true, nullsFirst: false });

    setTasks((data as unknown as TaskItem[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const updateTaskStatus = async (taskId: string, newStatus: TaskStatus, userId?: string) => {
    const { error } = await supabase
      .from('tasks')
      .update({
        status: newStatus,
        updated_by: userId ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', taskId);

    if (error) throw error;
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t)),
    );
  };

  return {
    tasks,
    loading,
    fetchTasks,
    updateTaskStatus,
  };
}
