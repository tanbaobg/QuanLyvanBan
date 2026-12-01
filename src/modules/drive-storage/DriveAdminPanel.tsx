import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  Copy,
  HardDrive,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { DriveAccountInfo, DriveInviteResult, MigrationCopyResult } from './types';

export const DriveAdminPanel: React.FC<{ isSuperadmin: boolean }> = ({ isSuperadmin }) => {
  const [accounts, setAccounts] = useState<DriveAccountInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [targetEmail, setTargetEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteResult, setInviteResult] = useState<DriveInviteResult | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Migration state
  const [migrating, setMigrating] = useState(false);
  const [copyResult, setCopyResult] = useState<MigrationCopyResult | null>(null);
  const [confirmCleanupTarget, setConfirmCleanupTarget] = useState<{
    sourceId: string;
    targetId: string;
    sourceEmail: string;
    targetEmail: string;
  } | null>(null);

  const loadAccounts = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('drive_accounts_public')
      .select('id, email, root_folder_id, status, created_at, revoked_at')
      .order('created_at', { ascending: false });
    setAccounts((data as DriveAccountInfo[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isSuperadmin) {
      loadAccounts();
    }
  }, [isSuperadmin, loadAccounts]);

  if (!isSuperadmin) return null;

  const activeAccount = accounts.find((a) => a.status === 'active');
  const pendingAccount = accounts.find((a) => a.status === 'pending_migration');

  const normalizeGmail = (raw: string): string => {
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed) return '';
    return trimmed.includes('@') ? trimmed : `${trimmed}@gmail.com`;
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setInviteResult(null);
    const normalizedEmail = normalizeGmail(targetEmail);
    if (!normalizedEmail) return;
    setInviting(true);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('drive-invite', {
        body: {
          targetEmail: normalizedEmail,
          appOrigin: window.location.origin,
        },
      });
      if (fnErr || data?.error) {
        throw new Error(data?.error || fnErr?.message || 'Gửi yêu cầu thất bại.');
      }
      setInviteResult(data as DriveInviteResult);
      setTargetEmail('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setInviting(false);
    }
  };

  const handleStartMigration = async () => {
    if (!activeAccount || !pendingAccount) return;
    setError('');
    setNotice('');
    setMigrating(true);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('drive-migrate', {
        body: {
          step: 'copy',
          sourceAccountId: activeAccount.id,
          targetAccountId: pendingAccount.id,
        },
      });
      if (fnErr || data?.error) {
        throw new Error(data?.error || fnErr?.message || 'Sao chép dữ liệu thất bại.');
      }
      setCopyResult(data as MigrationCopyResult);
      setConfirmCleanupTarget({
        sourceId: activeAccount.id,
        targetId: pendingAccount.id,
        sourceEmail: activeAccount.email,
        targetEmail: pendingAccount.email,
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setMigrating(false);
    }
  };

  const handleFinalizeMigration = async (deleteOldData: boolean) => {
    if (!confirmCleanupTarget) return;
    setMigrating(true);
    setError('');
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('drive-migrate', {
        body: {
          step: 'finalize',
          sourceAccountId: confirmCleanupTarget.sourceId,
          targetAccountId: confirmCleanupTarget.targetId,
          deleteOldData,
        },
      });
      if (fnErr || data?.error) {
        throw new Error(data?.error || fnErr?.message || 'Hoàn tất chuyển đổi thất bại.');
      }
      setNotice(
        `Đã chuyển sang Drive ${data.activeTargetEmail}. ${
          data.deletedOld ? 'Đã xóa dữ liệu ở Drive cũ và ' : 'Giữ nguyên dữ liệu ở Drive cũ và '
        }đã thu hồi quyền ghi của ${data.revokedSourceEmail}.`,
      );
      setConfirmCleanupTarget(null);
      setCopyResult(null);
      await loadAccounts();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setMigrating(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <HardDrive className="w-5 h-5 text-blue-800" />
          <div>
            <h3 className="font-bold text-slate-900">
              Quản trị Lưu trữ Google Drive (Đặc quyền Superadmin)
            </h3>
            <p className="text-xs text-slate-500">
              Thư mục gốc tự động trên Drive: <code>myApp\QuanLyVanBan\</code>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadAccounts}
          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-1"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Làm mới
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
      )}
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {/* 1. Cài đặt tài khoản chứa dữ liệu */}
      <form onSubmit={handleSendInvite} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
        <div className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
          <Mail className="w-4 h-4 text-blue-700" />
          1. Cài đặt tài khoản Google Drive chứa dữ liệu
        </div>
        <p className="text-xs text-slate-600">
          Nhập tên Gmail hoặc email đầy đủ (nếu bỏ qua <code>@gmail.com</code>, hệ thống tự động thêm). Khi chủ tài
          khoản bấm chấp thuận, app tự động tạo thư mục <code>myApp\QuanLyVanBan\</code>.
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            required
            value={targetEmail}
            onChange={(e) => setTargetEmail(e.target.value)}
            placeholder="Nhập tên tài khoản hoặc Gmail (VD: vanthu hoặc vanthu@gmail.com)"
            className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm"
          />
          <button
            type="submit"
            disabled={inviting}
            className="px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-sm font-medium flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
          >
            {inviting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
            Gửi yêu cầu kết nối
          </button>
        </div>

        {inviteResult && (
          <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 space-y-2">
            <p className="font-medium">
              {inviteResult.emailSent
                ? `Đã gửi email mời tự động tới ${inviteResult.targetEmail} thành công!`
                : `Đã tạo liên kết ủy quyền cho ${inviteResult.targetEmail}. Bạn có thể bấm "Mở Gmail gửi ngay" hoặc chép link bên dưới:`}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                readOnly
                value={inviteResult.consentUrl}
                className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg bg-white border border-blue-200 text-xs font-mono"
              />
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(inviteResult.consentUrl)}
                className="px-3 py-1.5 rounded-lg bg-blue-800 text-white font-medium flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" /> Chép
              </button>
              {!inviteResult.emailSent && (
                <a
                  href={`https://mail.google.com/mail/?view=cm&to=${encodeURIComponent(
                    inviteResult.targetEmail,
                  )}&su=${encodeURIComponent(
                    '[vanban.bagia.edu.vn] Yêu cầu chấp thuận lưu trữ Google Drive',
                  )}&body=${encodeURIComponent(
                    `Chào bạn,\n\nHệ thống Quản lý Văn bản (vanban.bagia.edu.vn) mời tài khoản ${inviteResult.targetEmail} làm kho lưu trữ tại thư mục myApp/QuanLyVanBan/.\n\nVui lòng bấm vào liên kết sau để chấp thuận:\n${inviteResult.consentUrl}\n`,
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium flex items-center gap-1"
                >
                  <Mail className="w-3.5 h-3.5" /> Mở Gmail gửi ngay
                </a>
              )}
            </div>
          </div>
        )}
      </form>

      {/* 2. Chuyển dữ liệu khi thay đổi tài khoản Drive */}
      {activeAccount && pendingAccount && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
          <div className="text-sm font-semibold text-amber-900 flex items-center gap-1.5">
            <ArrowRightLeft className="w-4 h-4" />
            2. Chuyển dữ liệu sang tài khoản Drive mới
          </div>
          <p className="text-xs text-amber-800">
            Phát hiện tài khoản mới <strong>{pendingAccount.email}</strong> đã chấp thuận kết nối. Bấm nút bên dưới để
            copy toàn bộ tài liệu từ <strong>{activeAccount.email}</strong> sang <strong>{pendingAccount.email}</strong>.
          </p>
          <button
            type="button"
            disabled={migrating}
            onClick={handleStartMigration}
            className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-50"
          >
            {migrating ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRightLeft className="w-4 h-4" />}
            Chuyển dữ liệu sang tài khoản mới
          </button>
        </div>
      )}

      {/* Hộp thoại xác nhận xóa dữ liệu cũ sau khi copy xong */}
      {confirmCleanupTarget && copyResult && (
        <div className="p-4 rounded-xl bg-white border-2 border-blue-700 shadow-lg space-y-3">
          <h4 className="font-bold text-slate-900 text-sm">
            Đã copy xong {copyResult.copiedCount}/{copyResult.totalDocs} tài liệu sang {confirmCleanupTarget.targetEmail}
          </h4>
          {copyResult.errors.length > 0 && (
            <div className="text-xs text-red-600 bg-red-50 p-2 rounded-lg">
              Lỗi: {copyResult.errors.join('; ')}
            </div>
          )}
          <p className="text-sm text-slate-700">
            Bạn có muốn <strong>xóa toàn bộ dữ liệu ở Drive tài khoản cũ</strong> (
            <code>{confirmCleanupTarget.sourceEmail}</code>) không? Sau bước này, hệ thống sẽ{' '}
            <strong>thu hồi quyền ghi lên Drive của tài khoản cũ</strong>.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={migrating}
              onClick={() => handleFinalizeMigration(true)}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" /> Có, xóa dữ liệu cũ & thu hồi quyền
            </button>
            <button
              type="button"
              disabled={migrating}
              onClick={() => handleFinalizeMigration(false)}
              className="px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" /> Không xóa dữ liệu cũ, chỉ thu hồi quyền
            </button>
          </div>
        </div>
      )}

      {/* Danh sách tài khoản Drive */}
      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Lịch sử tài khoản Drive
        </div>
        {loading ? (
          <p className="text-sm text-slate-500">Đang tải...</p>
        ) : accounts.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có tài khoản Google Drive nào được kết nối.</p>
        ) : (
          <div className="space-y-2">
            {accounts.map((acc) => (
              <div
                key={acc.id}
                className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-sm"
              >
                <div>
                  <div className="font-semibold text-slate-900">{acc.email}</div>
                  <div className="text-xs text-slate-500">
                    Folder ID: <code>{acc.root_folder_id}</code>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                    acc.status === 'active'
                      ? 'bg-emerald-100 text-emerald-800'
                      : acc.status === 'pending_migration'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {acc.status === 'active'
                    ? 'Đang lưu trữ chính'
                    : acc.status === 'pending_migration'
                    ? 'Chờ chuyển dữ liệu'
                    : 'Đã thu hồi quyền'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
