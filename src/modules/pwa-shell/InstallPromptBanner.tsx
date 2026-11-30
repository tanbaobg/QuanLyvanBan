import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const InstallPromptBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    if (isStandalone) return;

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    if (iosDevice) {
      setIsIos(true);
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (dismissed || (!deferredPrompt && !isIos)) return null;

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return (
    <div className="bg-blue-950 text-white px-4 py-2.5 text-xs sm:text-sm flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        {isIos ? <Share className="w-4 h-4 text-blue-300 shrink-0" /> : <Download className="w-4 h-4 text-blue-300 shrink-0" />}
        <span>
          {isIos
            ? 'Cài lên iPhone/iPad: Bấm nút Chia sẻ ở Safari rồi chọn "Thêm vào MH chính".'
            : 'Cài đặt ứng dụng Quản Lý Văn Bản lên màn hình chính (Windows / Android).'}
        </span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {deferredPrompt && (
          <button
            type="button"
            onClick={handleInstall}
            className="px-3 py-1 rounded-lg bg-white text-blue-950 font-bold text-xs hover:bg-blue-100"
          >
            Cài ngay
          </button>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1 text-blue-300 hover:text-white"
          aria-label="Đóng"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
