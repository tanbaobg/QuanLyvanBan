export interface Department {
  id: string;
  name: string;
  description: string;
  head_email?: string | null;
  created_at?: string;
}

export interface DepartmentInput {
  name: string;
  description: string;
  head_email?: string;
}
