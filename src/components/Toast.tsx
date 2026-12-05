'use client';

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  CheckCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  XCircleIcon,
  XMarkIcon
} from '@heroicons/react/24/outline';
import { ConfirmProvider } from './ConfirmDialog';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  duration?: number;
  /** 알림 안의 버튼 하나 (예: 되돌리기) — 누르면 실행하고 알림을 닫는다 */
  action?: { label: string; onClick: () => void };
}

interface ToastContextType {
  showToast: (toast: Omit<Toast, 'id'>) => void;
  showSuccess: (title: string, message?: string, duration?: number) => void;
  showError: (title: string, message?: string, duration?: number) => void;
  showWarning: (title: string, message?: string, duration?: number) => void;
  showInfo: (title: string, message?: string, duration?: number) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

interface ToastProviderProps {
  children: React.ReactNode;
}

export const ToastProvider: React.FC<ToastProviderProps> = ({ children }) => {
  const [toast, setToast] = useState<Toast | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = useCallback((toastData: Omit<Toast, 'id'>) => {
    // 기존 타이머가 있으면 제거
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    
    // 버튼이 있는 알림은 누를 시간을 넉넉히 준다
    const duration = toastData.duration !== undefined ? toastData.duration : toastData.action ? 8000 : 4000;
    const newToast: Toast = {
      ...toastData,
      id: `toast-${Date.now()}`,
      duration
    };
    
    setToast(newToast);
    
    // 자동 제거
    if (duration > 0) {
      timerRef.current = setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, duration);
    }
  }, []);

  const removeToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  // 컴포넌트 언마운트 시 타이머 정리
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const showSuccess = useCallback((title: string, message?: string, duration?: number) => {
    showToast({ type: 'success', title, message, duration });
  }, [showToast]);

  const showError = useCallback((title: string, message?: string, duration?: number) => {
    showToast({ type: 'error', title, message, duration });
  }, [showToast]);

  const showWarning = useCallback((title: string, message?: string, duration?: number) => {
    showToast({ type: 'warning', title, message, duration });
  }, [showToast]);

  const showInfo = useCallback((title: string, message?: string, duration?: number) => {
    showToast({ type: 'info', title, message, duration });
  }, [showToast]);

  const getToastIcon = (type: ToastType) => {
    const iconClass = "w-5 h-5 flex-shrink-0";
    
    switch (type) {
      case 'success':
        return <CheckCircleIcon className={`${iconClass} text-green-500`} />;
      case 'error':
        return <XCircleIcon className={`${iconClass} text-red-500`} />;
      case 'warning':
        return <ExclamationTriangleIcon className={`${iconClass} text-yellow-500`} />;
      case 'info':
        return <InformationCircleIcon className={`${iconClass} text-blue-500`} />;
      default:
        return <InformationCircleIcon className={`${iconClass} text-blue-500`} />;
    }
  };

  const getToastColors = (type: ToastType) => {
    switch (type) {
      case 'success':
        return 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-700';
      case 'error':
        return 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-700';
      case 'warning':
        return 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-700';
      case 'info':
        return 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-700';
      default:
        return 'bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-700';
    }
  };

  // 모바일(화면 폭 전체 토스트)은 위에서 내려오고 위로 밀어 닫는다. 데스크톱은 오른쪽에서 살짝.
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return (
    <ToastContext.Provider value={{ 
      showToast, 
      showSuccess, 
      showError, 
      showWarning, 
      showInfo 
    }}>
      <ConfirmProvider>
        {children}
      </ConfirmProvider>
      
      {/* Toast Container - 네비게이션바 아래쪽에 위치 */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={isMobile ? { opacity: 0, y: -24, scale: 0.97 } : { opacity: 0, x: 48, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            exit={isMobile
              ? { opacity: 0, y: -20, transition: { duration: 0.16 } }
              : { opacity: 0, x: 48, transition: { duration: 0.16 } }}
            transition={{ type: "spring", damping: 30, stiffness: 420 }}
            drag={isMobile ? 'y' : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.6, bottom: 0.1 }}
            onDragEnd={(_, info) => {
              if (info.offset.y < -32 || info.velocity.y < -400) removeToast();
            }}
            className={`
              app-toast fixed top-20 right-4 z-[120] max-w-sm w-full
              ${getToastColors(toast.type)}
              border rounded-lg shadow-lg backdrop-blur-sm p-4 cursor-pointer
              hover:shadow-xl transition-shadow duration-200
            `}
            role="status"
            onClick={removeToast}
          >
            <div className="flex items-start gap-3">
              {getToastIcon(toast.type)}
              
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {toast.title}
                </h4>
                {toast.message && (
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                    {toast.message}
                  </p>
                )}
                {toast.action && (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); toast.action?.onClick(); removeToast(); }}
                    className="mt-2 inline-flex min-h-9 items-center rounded-lg border border-current/20 bg-white/70 px-3 text-sm font-semibold text-gray-900 hover:bg-white dark:bg-gray-800/70 dark:text-gray-100 dark:hover:bg-gray-800"
                  >
                    {toast.action.label}
                  </button>
                )}
              </div>
              
              <button
                aria-label="알림 닫기"
                onClick={(e) => {
                  e.stopPropagation();
                  removeToast();
                }}
                className="flex-shrink-0 p-1 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
              >
                <XMarkIcon className="w-4 h-4 text-gray-500 dark:text-gray-400" />
              </button>
            </div>
            
            {/* 진행 바 - 자동 사라짐을 시각적으로 표시 */}
            {toast.duration && toast.duration > 0 && (
              <motion.div
                initial={{ width: "100%" }}
                animate={{ width: "0%" }}
                transition={{ 
                  duration: toast.duration / 1000, 
                  ease: "linear" 
                }}
                className="absolute bottom-0 left-0 h-1 bg-current opacity-30 rounded-bl-lg"
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </ToastContext.Provider>
  );
};
