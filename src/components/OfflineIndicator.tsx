import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export default function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-18 md:bottom-5 left-4 z-40 inline-flex items-center gap-2 px-3 py-1.5 rounded-full hig-glass border hig-divider shadow-sm text-[12px] font-medium text-[var(--hig-label)]"
    >
      <WifiOff size={13} strokeWidth={2} className="text-[var(--hig-orange-text)]" />
      <span>离线模式 · 本地数据正常可用</span>
    </div>
  );
}
