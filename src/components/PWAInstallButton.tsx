import React, { useState } from 'react';
import { Download, Share, X, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export default function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return (
      <div className="flex items-center gap-2 text-[13px] text-[var(--hig-green-text)] font-medium">
        <CheckCircle2 size={16} strokeWidth={2} />
        <span>已安装到主屏幕，支持离线使用</span>
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="hig-btn-primary inline-flex items-center justify-center gap-2 min-h-[42px]"
      >
        <Download size={16} strokeWidth={2} />
        <span>安装到桌面 / 主屏幕</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="hig-btn-secondary inline-flex items-center justify-center gap-2 min-h-[42px]"
        >
          <Share size={15} strokeWidth={1.9} />
          <span>添加到主屏幕（离线用）</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
            <div
              onClick={() => setShowIOSGuide(false)}
              className="absolute inset-0 bg-black/35 backdrop-blur-[4px]"
              aria-hidden="true"
            />
            <div className="relative hig-sheet rounded-t-[24px] sm:rounded-[20px] w-full max-w-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[17px] font-semibold text-[var(--hig-label)]">安装到 iPhone / iPad</h3>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="w-8 h-8 rounded-full bg-[var(--hig-fill)] flex items-center justify-center text-[var(--hig-label-2)] cursor-pointer"
                  aria-label="关闭"
                >
                  <X size={16} strokeWidth={2} />
                </button>
              </div>
              <ol className="space-y-2.5 text-[14px] text-[var(--hig-label-2)] leading-relaxed list-decimal list-inside">
                <li>用 <strong className="text-[var(--hig-label)]">Safari</strong> 打开本网页</li>
                <li>点击底部工具栏的 <strong className="text-[var(--hig-label)]">分享</strong> 按钮</li>
                <li>选择 <strong className="text-[var(--hig-label)]">添加到主屏幕</strong> 即可离线打开</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full hig-btn-primary py-2.5 min-h-[42px]"
              >
                知道了
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <p className="text-[12px] text-[var(--hig-label-2)]">
      首次联网打开后资源会自动缓存；在浏览器菜单选择「安装应用 / 添加到主屏幕」即可离线使用。
    </p>
  );
}
