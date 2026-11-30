export interface DocumentRecord {
  id: string;
  title: string;
  summary: string;
  keywords: string[];
  original_filename: string;
  mime_type?: string | null;
  file_size?: number | null;
  drive_file_id?: string | null;
  drive_web_view_link?: string | null;
  approved_by_email: string;
  approved_at: string;
}
