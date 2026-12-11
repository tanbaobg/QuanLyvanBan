import React, { useState } from 'react';
import {
  Baby,
  FilePenLine,
  FileSearch,
  FileText,
  FileUp,
  ListChecks,
  LogOut,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import { AuthUser, LoginView, UserManagementPanel, useAuth } from '../auth';
import { GeminiKeyPanel } from '../ai-keys';
import { DepartmentsManager, useDepartments } from '../departments';
import { DocumentAnalyzerView } from '../document-analyzer';
import { DocumentDrafterView } from '../document-drafter';
import { DocumentsArchiveView, useDocuments } from '../documents';
import { DriveAdminPanel, DriveConsentPage } from '../drive-storage';
import { PreschoolView } from '../preschool';
import { TasksHomeView, useTasks } from '../tasks';
import { TeacherClassesPanel, useTeacherClasses } from '../teacher-classes';
import { InstallPromptBanner } from './InstallPromptBanner';

type TabKey = 'tasks' | 'documents' | 'preschool' | 'settings';

interface AuthenticatedShellProps {
  user: AuthUser;
  isAdmin: boolean;
  isSuperadmin: boolean;
  onSignOut: () => Promise<void>;
  onRequestDriveConsent: () => Promise<void>;
}

const AuthenticatedShell: React.FC<AuthenticatedShellProps> = ({
  user,
  isAdmin,
  isSuperadmin,
  onSignOut,
  onRequestDriveConsent,
}) => {
  const [activeTab, setActiveTab] = useState<TabKey>('tasks');
  const [showDrafter, setShowDrafter] = useState(false);
  const [showAnalyzer, setShowAnalyzer] = useState(false);
  const [toast, setToast] = useState('');

  const deptHook = useDepartments();
  const docsHook = useDocuments();
  const tasksHook = useTasks();
  const classesHook = useTeacherClasses(activeTab === 'preschool');

  const navItems: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'tasks', label: 'Nhiệm vụ', icon: <ListChecks className="w-4 h-4" /> },
    { key: 'documents', label: 'Văn bản', icon: <FileSearch className="w-4 h-4" /> },
    { key: 'preschool', label: 'Mầm non', icon: <Baby className="w-4 h-4" /> },
    { key: 'settings', label: 'Cài đặt', icon: <Settings className="w-4 h-4" /> },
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

          <nav className="hidden sm:flex items-center gap-1.5">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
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
        {/* TAB 1: NHIỆM VỤ + GỢI Ý GỘP/TÁCH & SOẠN BÁO CÁO */}
        {activeTab === 'tasks' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowDrafter(false)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                    !showDrafter ? 'bg-blue-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <ListChecks className="w-3.5 h-3.5" /> Danh sách nhiệm vụ
                </button>
                <button
                  type="button"
                  onClick={() => setShowDrafter(true)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                    showDrafter ? 'bg-indigo-700 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <FilePenLine className="w-3.5 h-3.5" /> Gợi ý Gộp/Tách & Soạn báo cáo
                </button>
              </div>
            </div>

            {showDrafter ? (
              <DocumentDrafterView
                tasks={tasksHook.tasks}
                departments={deptHook.departments}
                canApplyMergeSplit={isAdmin}
                onApplyMergeSplit={tasksHook.applyMergeSplit}
              />
            ) : (
              <TasksHomeView
                tasks={tasksHook.tasks}
                departments={deptHook.departments}
                loading={tasksHook.loading}
                userId={user.id}
                onUpdateStatus={tasksHook.updateTaskStatus}
                onUpdateKpi={tasksHook.updateTaskKpi}
              />
            )}
          </div>
        )}

        {/* TAB 2: VĂN BẢN (GỘP NẠP VĂN BẢN + KHO VĂN BẢN) */}
        {activeTab === 'documents' && (
          <div className="space-y-5">
            {isAdmin && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowAnalyzer((v) => !v)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs transition ${
                    showAnalyzer
                      ? 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                      : 'bg-blue-900 text-white hover:bg-blue-800'
                  }`}
                >
                  {showAnalyzer ? <X className="w-4 h-4" /> : <FileUp className="w-4 h-4" />}
                  {showAnalyzer ? 'Đóng khung nạp văn bản' : '+ Nạp văn bản mới (AI phân tích)'}
                </button>
              </div>
            )}

            {isAdmin && showAnalyzer && (
              <DocumentAnalyzerView
                departments={deptHook.departments}
                onApproveAndSave={async (file, draft) => {
                  await docsHook.approveAndSaveDocument(file, draft, user);
                  await tasksHook.fetchTasks();
                  setShowAnalyzer(false);
                  setToast('Đã duyệt, lưu file gốc lên Google Drive và cập nhật danh sách nhiệm vụ!');
                }}
              />
            )}

            <DocumentsArchiveView documents={docsHook.documents} loading={docsHook.loading} />
          </div>
        )}

        {/* TAB 3: MẦM NON */}
        {activeTab === 'preschool' && (
          <PreschoolView
            classOptions={classesHook.classes}
            onLoadClassStudents={classesHook.getStudents}
            renderClassesManager={() => (
              <TeacherClassesPanel
                state={classesHook}
                onRequestDriveConsent={onRequestDriveConsent}
              />
            )}
          />
        )}

        {/* TAB 4: CÀI ĐẶT (BỘ PHẬN + KHO API GEMINI + QUẢN TRỊ DRIVE + PHÂN QUYỀN) */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
            {isAdmin && <GeminiKeyPanel />}
            <DepartmentsManager
              departments={deptHook.departments}
              canEdit={isAdmin}
              onAdd={deptHook.addDepartment}
              onUpdate={deptHook.updateDepartment}
              onDelete={deptHook.deleteDepartment}
            />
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
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setActiveTab(item.key)}
            className={`flex flex-col items-center gap-0.5 px-4 py-1 rounded-xl text-[11px] font-medium ${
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
      onRequestDriveConsent={() => auth.signInWithGoogle(true)}
    />
  );
};
