import React, { useState } from 'react';
import {
  Building2,
  FileSearch,
  FileText,
  FileUp,
  ListChecks,
  LogOut,
  Settings,
  Shield,
} from 'lucide-react';
import { LoginView, UserManagementPanel, useAuth } from '../auth';
import { DepartmentsManager, useDepartments } from '../departments';
import { DocumentAnalyzerView } from '../document-analyzer';
import { DocumentsArchiveView, useDocuments } from '../documents';
import { DriveAdminPanel, DriveConsentPage } from '../drive-storage';
import { TasksHomeView, useTasks } from '../tasks';
import { InstallPromptBanner } from './InstallPromptBanner';

type TabKey = 'tasks' | 'analyze' | 'documents' | 'departments' | 'admin';

export const AppShell: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('tasks');
  const [toast, setToast] = useState('');

  // Kiểm tra luồng ủy quyền Google Drive (khi người nhận email bấm link hoặc Google OAuth callback)
  const searchParams = new URLSearchParams(window.location.search);
  const inviteToken = searchParams.get('drive_consent_token');
  const oauthCode = searchParams.get('code');
  const oauthState = searchParams.get('state');
  const oauthStateToken =
    oauthState && oauthState.startsWith('drive_consent:')
      ? oauthState.replace('drive_consent:', '')
      : null;

  const auth = useAuth();
  const deptHook = useDepartments();
  const docsHook = useDocuments();
  const tasksHook = useTasks();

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

  const navItems: Array<{ key: TabKey; label: string; icon: React.ReactNode; show: boolean }> = [
    { key: 'tasks', label: 'Nhiệm vụ', icon: <ListChecks className="w-4 h-4" />, show: true },
    { key: 'analyze', label: 'Nạp văn bản', icon: <FileUp className="w-4 h-4" />, show: auth.isAdmin },
    { key: 'documents', label: 'Kho văn bản', icon: <FileSearch className="w-4 h-4" />, show: true },
    { key: 'departments', label: 'Bộ phận', icon: <Building2 className="w-4 h-4" />, show: true },
    { key: 'admin', label: 'Quản trị Drive', icon: <Settings className="w-4 h-4" />, show: auth.isSuperadmin },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 pb-20 sm:pb-8">
      <InstallPromptBanner />

      {/* Top Header */}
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

          {/* Desktop Navigation */}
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

          {/* User Info & Logout */}
          <div className="flex items-center gap-2">
            <div className="hidden md:flex flex-col items-end text-xs">
              <span className="font-semibold text-slate-800">{auth.user.fullName}</span>
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                {auth.isSuperadmin && <Shield className="w-3 h-3 text-purple-700" />}
                {auth.user.role}
              </span>
            </div>
            <button
              type="button"
              onClick={auth.signOut}
              className="p-2 rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-50 transition"
              title="Đăng xuất"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Toast thông báo */}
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

      {/* Main Content */}
      <main className="max-w-5xl mx-auto w-full px-4 py-5 flex-1">
        {activeTab === 'tasks' && (
          <TasksHomeView
            tasks={tasksHook.tasks}
            departments={deptHook.departments}
            loading={tasksHook.loading}
            userId={auth.user.id}
            onUpdateStatus={tasksHook.updateTaskStatus}
          />
        )}

        {activeTab === 'analyze' && auth.isAdmin && (
          <DocumentAnalyzerView
            departments={deptHook.departments}
            onApproveAndSave={async (file, draft) => {
              await docsHook.approveAndSaveDocument(file, draft, auth.user!);
              await tasksHook.fetchTasks();
              setToast('Đã duyệt, lưu file gốc lên Google Drive và cập nhật danh sách nhiệm vụ!');
              setActiveTab('tasks');
            }}
          />
        )}

        {activeTab === 'documents' && (
          <DocumentsArchiveView documents={docsHook.documents} loading={docsHook.loading} />
        )}

        {activeTab === 'departments' && (
          <DepartmentsManager
            departments={deptHook.departments}
            canEdit={auth.isAdmin}
            onAdd={deptHook.addDepartment}
            onUpdate={deptHook.updateDepartment}
            onDelete={deptHook.deleteDepartment}
          />
        )}

        {activeTab === 'admin' && auth.isSuperadmin && (
          <div className="space-y-6">
            <DriveAdminPanel isSuperadmin={auth.isSuperadmin} />
            <UserManagementPanel currentUser={auth.user} />
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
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
