export type DraftDocType = 'ke_hoach' | 'cong_van' | 'bao_cao';

export interface ResultingTaskProposal {
  department_name: string;
  task_description: string;
  deliverable: string;
  due_date: string;
}

export interface MergeSplitSuggestion {
  type: 'merge' | 'split';
  title: string;
  reason: string;
  source_task_ids: string[];
  resulting_tasks: ResultingTaskProposal[];
}

export interface DraftSection {
  heading: string;
  content: string;
}

export interface GeneratedDraft {
  doc_type_label: string;
  title: string;
  symbol: string;
  body_sections: DraftSection[];
  recipient_list: string[];
}
