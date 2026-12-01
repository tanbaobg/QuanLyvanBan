export type TaskStatus = 'upcoming' | 'in_progress' | 'done';

export interface TaskKpiUpdate {
  kpi_progress: number;
  kpi_quantity: string;
  kpi_quality: string;
}

export interface TaskItem {
  id: string;
  document_id: string;
  department_id?: string | null;
  department_name: string;
  task_description: string;
  deliverable: string;
  due_date?: string | null;
  status: TaskStatus;
  kpi_progress: number;
  kpi_quantity: string;
  kpi_quality: string;
  notes?: string | null;
  updated_at: string;
  documents?: {
    title: string;
    keywords: string[];
    drive_web_view_link?: string | null;
    approved_by_email: string;
  } | null;
}
