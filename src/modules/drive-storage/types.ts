export interface DriveAccountInfo {
  id: string;
  email: string;
  root_folder_id: string;
  status: 'active' | 'pending_migration' | 'revoked';
  created_at: string;
  revoked_at?: string | null;
}

export interface DriveUploadResult {
  driveFileId: string;
  webViewLink: string;
  driveAccountId: string;
}

export interface DriveInviteResult {
  consentUrl: string;
  emailSent: boolean;
  targetEmail: string;
}

export interface MigrationCopyResult {
  copiedCount: number;
  totalDocs: number;
  errors: string[];
}
