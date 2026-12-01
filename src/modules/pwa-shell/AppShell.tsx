import React, { useState } from 'react';
import {
  Building2,
  FilePenLine,
  FileSearch,
  FileText,
  FileUp,
  ListChecks,
  LogOut,
  Settings,
  Shield,
} from 'lucide-react';
import { AuthUser, LoginView, UserManagementPanel, useAuth } from '../auth';
import { GeminiKeyPanel } from '../ai-keys';
import { DepartmentsManager, useDepartments } from '../departments';
import { DocumentAnalyzerView } from '../document-analyzer';
import { DocumentDrafterView } from '../document-drafter';
import { DocumentsArchiveView, useDocuments } from '../documents';
import { DriveAdminPanel, DriveConsentPage } from '../drive-storage';
import { TasksHomeView, useTasks } from '../tasks';
import { InstallPromptBanner } from './InstallPromptBanner';

type TabKey = 'tasks' | 'analyze' | 'drafter' | 'documents' | 'departments' | 'admin';

interface AuthenticatedShellProps {
  user: AuthUser;
  isAdmin: boolean;
  isSuperadmin: boolean;
  onSignOut: () => Promise<void>;
}

const AuthenticatedShell: React.FC<AuthenticatedShellProps> = ({
  user,
  isAdmin,
  isSuperadmin,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<TabKey>('tasks');
  const [toast, setToast] = useState('');

  const deptHook = useDepartments();
  const docsHook = useDocuments();
  const tasksHook = useTasks();

  const navItems: Array<{ key: TabKey; label: string; icon: React.ReactNode; show: boolean }> = [
    { key: 'tasks', label: 'Nhiệm vụ', icon: <ListChecks className="w-4 h-4" />, show: true },
    { key: 'analyze', label: 'Nạp văn bản', icon: <FileUp className="w-4 h-4" />, show: isAdmin },
    { key: 'drafter', label: 'Soạn thảo', icon: <FilePenLine className="w-4 h-4" />, show: true },
    { key: 'documents', label: 'Kho văn bản', icon: <FileSearch className="w-4 h-4" />, show: true },
    { key: 'departments', label: 'Bộ phận', icon: <Building2 className="w-4 h-4" />, show: true },
    { key: 'admin', label: 'Quản trị', icon: <Settings className="w-4 h-4" />, show: isAdmin },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 pb-20 sm:pb-8">
      <InstallPromptBanner />

      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-2xs">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-900 text-white flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900 text-sm leading-tight">Quản Lý Văn Bản</div>
              <div className="text-[11px] text-slate-500">vanban.bagia.edu.vn</div>
            </div>
          </div>

          <nav className="hidden sm:flex items-center gap-1">
            {navItems
              .filter((item) => item.show)
              .map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                    activeTab === item.key
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden md:flex flex-col items-end text-xs">
              <span className="font-semibold text-slate-800">{user.fullName}</span>
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                {isSuperadmin && <Shield className="w-3 h-3 text-purple-700" />}
                {user.role}
              </span>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="p-2 rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-50 transition"
              title="Đăng xuất"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="max-w-5xl mx-auto w-full px-4 pt-4">
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex justify-between items-center">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast('')} className="font-bold px-2">
              ×
            </button>
          </div>
        </div>
      )}

      <main className="max-w-5xl mx-auto w-full px-4 py-5 flex-1">
        {activeTab === 'tasks' && (
          <TasksHomeView
            tasks={tasksHook.tasks}
            departments={deptHook.departments}
            loading={tasksHook.loading}
            userId={user.id}
            onUpdateStatus={tasksHook.updateTaskStatus}
            onUpdateKpi={tasksHook.updateTaskKpi}
          />
        )}

        {activeTab === 'analyze' && isAdmin && (
          <DocumentAnalyzerView
            departments={deptHook.departments}
            onApproveAndSave={async (file, draft) => {
              await docsHook.approveAndSaveDocument(file, draft, user);
              await tasksHook.fetchTasks();
              setToast('Đã duyệt, lưu file gốc lên Google Drive và cập nhật danh sách nhiệm vụ!');
              setActiveTab('tasks');
            }}
          />
        )}

        {activeTab === 'drafter' && (
          <DocumentDrafterView
            tasks={tasksHook.tasks}
            departments={deptHook.departments}
            canApplyMergeSplit={isAdmin}
            onApplyMergeSplit={tasksHook.applyMergeSplit}
          />
        )}

        {activeTab === 'documents' && (
          <DocumentsArchiveView documents={docsHook.documents} loading={docsHook.loading} />
        )}

        {activeTab === 'departments' && (
          <DepartmentsManager
            departments={deptHook.departments}
            canEdit={isAdmin}
            onAdd={deptHook.addDepartment}
            onUpdate={deptHook.updateDepartment}
            onDelete={deptHook.deleteDepartment}
          />
        )}

        {activeTab === 'admin' && isAdmin && (
          <div className="space-y-6">
            <GeminiKeyPanel />
            {isSuperadmin && (
              <>
                <DriveAdminPanel isSuperadmin={isSuperadmin} />
                <UserManagementPanel currentUser={user} />
              </>
            )}
          </div>
        )}
      </main>

      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 flex justify-around py-1.5 px-1">
        {navItems
          .filter((item) => item.show)
          .map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl text-[11px] font-medium ${
                activeTab === item.key ? 'text-blue-900 font-bold' : 'text-slate-500'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
      </nav>
    </div>
  );
};

export const AppShell: React.FC = () => {
  const searchParams = new URLSearchParams(window.location.search);
  const inviteToken = searchParams.get('drive_consent_token');
  const oauthCode = searchParams.get('code');
  const oauthState = searchParams.get('state');
  const oauthStateToken =
    oauthState && oauthState.startsWith('drive_consent:')
      ? oauthState.replace('drive_consent:', '')
      : null;

  const auth = useAuth();

  if (inviteToken || (oauthCode && oauthStateToken)) {
    return (
      <DriveConsentPage
        inviteToken={inviteToken}
        oauthCode={oauthCode}
        oauthStateToken={oauthStateToken}
        onDone={() => {
          window.history.replaceState({}, '', '/');
          window.location.reload();
        }}
      />
    );
  }

  if (auth.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
        Đang khởi tạo hệ thống...
      </div>
    );
  }

  if (!auth.user) {
    return (
      <LoginView
        externalError={auth.authError}
        onSignInEmail={auth.signInWithEmail}
        onSignUpEmail={auth.signUpWithEmail}
        onSignInGoogle={auth.signInWithGoogle}
      />
    );
  }

  return (
    <AuthenticatedShell
      user={auth.user}
      isAdmin={auth.isAdmin}
      isSuperadmin={auth.isSuperadmin}
      onSignOut={auth.signOut}
    />
  );
};
