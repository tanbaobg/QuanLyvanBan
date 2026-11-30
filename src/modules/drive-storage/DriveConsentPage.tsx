import React, { useEffect, useState } from 'react';
import { CheckCircle2, FolderCheck, HardDrive, Loader2, ShieldAlert } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface DriveConsentPageProps {
  inviteToken: string | null;
  oauthCode: string | null;
  oauthStateToken: string | null;
  onDone: () => void;
}

export const DriveConsentPage: React.FC<DriveConsentPageProps> = ({
  inviteToken,
  oauthCode,
  oauthStateToken,
  onDone,
}) => {
  const [status, setStatus] = useState<'loading' | 'ready' | 'processing' | 'success' | 'error'>('loading');
  const [targetEmail, setTargetEmail] = useState('');
  const [googleClientId, setGoogleClientId] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const run = async () => {
      try {
        if (oauthCode && oauthStateToken) {
          setStatus('processing');
          const redirectUri = `${window.location.origin}/`;
          const { data, error } = await supabase.functions.invoke('drive-oauth-callback', {
            body: {
              action: 'exchange_code',
              inviteToken: oauthStateToken,
              code: oauthCode,
              redirectUri,
            },
          });
          if (error || data?.error) {
            throw new Error(data?.error || error?.message || 'Ủy quyền Google Drive thất bại.');
          }
          setMessage(data.message);
          setStatus('success');
          return;
        }

        if (inviteToken) {
          const { data, error } = await supabase.functions.invoke('drive-oauth-callback', {
            body: { action: 'verify_invite', inviteToken },
          });
          if (error || data?.error) {
            throw new Error(data?.error || error?.message || 'Liên kết không hợp lệ hoặc đã hết hạn.');
          }
          setTargetEmail(data.targetEmail);
          setGoogleClientId(data.googleClientId);
          setStatus('ready');
        }
      } catch (err) {
        setMessage((err as Error).message);
        setStatus('error');
      }
    };
    run();
  }, [inviteToken, oauthCode, oauthStateToken]);

  const handleAcceptConsent = () => {
    if (!googleClientId || !inviteToken) {
      setMessage('Chưa cấu hình GOOGLE_CLIENT_ID trên Supabase Secrets.');
      setStatus('error');
      return;
    }
    const redirectUri = `${window.location.origin}/`;
    const params = new URLSearchParams({
      client_id: googleClientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email',
      access_type: 'offline',
      prompt: 'consent',
      login_hint: targetEmail,
      state: `drive_consent:${inviteToken}`,
    });
    window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 p-6 sm:p-8 space-y-5 text-center">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-blue-100 text-blue-800 flex items-center justify-center">
          <HardDrive className="w-7 h-7" />
        </div>

        <h1 className="text-xl font-bold text-slate-900">Ủy quyền Lưu trữ Google Drive</h1>

        {status === 'loading' || status === 'processing' ? (
          <div className="py-6 flex flex-col items-center gap-3 text-slate-600">
            <Loader2 className="w-8 h-8 animate-spin text-blue-700" />
            <p className="text-sm">
              {status === 'processing'
                ? 'Đang kết nối Drive và khởi tạo thư mục myApp/QuanLyVanBan/...'
                : 'Đang kiểm tra liên kết mời...'}
            </p>
          </div>
        ) : null}

        {status === 'ready' && (
          <div className="space-y-4 text-left bg-slate-50 p-4 rounded-xl border border-slate-200">
            <p className="text-sm text-slate-700">
              Hệ thống <strong>vanban.bagia.edu.vn</strong> mời tài khoản{' '}
              <strong className="text-blue-800">{targetEmail}</strong> làm nơi lưu trữ văn bản gốc.
            </p>
            <ul className="text-xs text-slate-600 space-y-1.5 list-disc pl-4">
              <li>
                Ứng dụng sẽ tự động tạo thư mục <code>myApp\QuanLyVanBan\</code> trên Drive của bạn.
              </li>
              <li>
                Chỉ sử dụng quyền <code>drive.file</code> (chỉ đọc/ghi các file do ứng dụng tạo ra, không chạm tới dữ liệu cá nhân khác).
              </li>
            </ul>
            <button
              type="button"
              onClick={handleAcceptConsent}
              className="w-full py-3 px-4 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
            >
              <FolderCheck className="w-5 h-5" /> Chấp thuận & Kết nối Google Drive
            </button>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2 text-left">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
            <button
              type="button"
              onClick={onDone}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 text-white text-sm font-medium"
            >
              Về trang chủ ứng dụng
            </button>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2 text-left">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
            <button
              type="button"
              onClick={onDone}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium"
            >
              Quay lại
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
