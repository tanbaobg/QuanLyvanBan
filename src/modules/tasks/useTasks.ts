import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { TaskItem, TaskKpiUpdate, TaskStatus } from './types';

export interface MergeSplitResultTask {
  department_id?: string | null;
  department_name: string;
  task_description: string;
  deliverable: string;
  due_date?: string | null;
}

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
        id, document_id, department_id, department_name, task_description, deliverable, due_date, status, kpi_progress, kpi_quantity, kpi_quality, notes, updated_at,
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
    const kpiProgressPatch = newStatus === 'done' ? 100 : undefined;
    const { error } = await supabase
      .from('tasks')
      .update({
        status: newStatus,
        ...(kpiProgressPatch !== undefined ? { kpi_progress: kpiProgressPatch } : {}),
        updated_by: userId ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', taskId);

    if (error) throw error;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, status: newStatus, kpi_progress: kpiProgressPatch ?? t.kpi_progress }
          : t,
      ),
    );
  };

  const updateTaskKpi = async (taskId: string, kpi: TaskKpiUpdate, userId?: string) => {
    const clampedProgress = Math.max(0, Math.min(100, Math.round(kpi.kpi_progress)));
    const { error } = await supabase
      .from('tasks')
      .update({
        kpi_progress: clampedProgress,
        kpi_quantity: kpi.kpi_quantity.trim(),
        kpi_quality: kpi.kpi_quality.trim(),
        updated_by: userId ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', taskId);

    if (error) throw error;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              kpi_progress: clampedProgress,
              kpi_quantity: kpi.kpi_quantity.trim(),
              kpi_quality: kpi.kpi_quality.trim(),
            }
          : t,
      ),
    );
  };

  const applyMergeSplit = async (
    sourceTaskIds: string[],
    resultingTasks: MergeSplitResultTask[],
  ) => {
    if (sourceTaskIds.length === 0 || resultingTasks.length === 0) return;

    const firstSource = tasks.find((t) => sourceTaskIds.includes(t.id));
    if (!firstSource) {
      throw new Error('Không tìm thấy nhiệm vụ nguồn để gộp/tách.');
    }

    const payloads = resultingTasks.map((rt) => ({
      document_id: firstSource.document_id,
      department_id: rt.department_id ?? firstSource.department_id ?? null,
      department_name: rt.department_name,
      task_description: rt.task_description,
      deliverable: rt.deliverable,
      due_date: rt.due_date || null,
      status: 'upcoming',
      kpi_progress: 0,
      kpi_quantity: '',
      kpi_quality: '',
    }));

    const { error: insertErr } = await supabase.from('tasks').insert(payloads);
    if (insertErr) throw insertErr;

    const { error: delErr } = await supabase.from('tasks').delete().in('id', sourceTaskIds);
    if (delErr) throw delErr;

    await fetchTasks();
  };

  return {
    tasks,
    loading,
    fetchTasks,
    updateTaskStatus,
    updateTaskKpi,
    applyMergeSplit,
  };
}
