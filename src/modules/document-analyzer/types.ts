export interface DraftTask {
  tempId: string;
  department_id: string;
  department_name: string;
  task_description: string;
  due_date: string;
  deliverable: string;
}

export interface DraftAnalysis {
  title: string;
  summary: string;
  keywords: string[];
  tasks: DraftTask[];
}
