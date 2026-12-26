import { Button } from '@/components/ui/button';
import { useToast, type Toast } from '@/contexts/ToastContext';
import { AlertCircle, AlertTriangle, CheckCircle, Info, X } from 'lucide-react';

const iconMap = {
    success: CheckCircle,
    error: AlertCircle,
    info: Info,
    warning: AlertTriangle,
};

const colorMap = {
    success: 'bg-green-50 border-green-200 text-green-800 dark:bg-green-950 dark:border-green-900 dark:text-green-300',
    error: 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950 dark:border-red-900 dark:text-red-300',
    info: 'bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-950 dark:border-blue-900 dark:text-blue-300',
    warning: 'bg-yellow-50 border-yellow-200 text-yellow-800 dark:bg-yellow-950 dark:border-yellow-900 dark:text-yellow-300',
};

const iconColorMap = {
    success: 'text-green-700 dark:text-green-400',
    error: 'text-red-600 dark:text-red-400',
    info: 'text-blue-600 dark:text-blue-400',
    warning: 'text-yellow-700 dark:text-yellow-400',
};

interface ToastItemProps {
    toast: Toast;
}

function ToastItem({ toast }: ToastItemProps) {
    const { removeToast } = useToast();
    const Icon = iconMap[toast.type];

    return (
        <div
            className={`pointer-events-auto w-full max-w-sm rounded-lg border shadow-lg ${toast.leaving ? 'toast-exit' : 'toast-enter'} ${colorMap[toast.type]}`}
        >
            <div className="p-4">
                <div className="flex items-start">
                    <div className="flex-shrink-0">
                        <Icon className={`h-5 w-5 ${iconColorMap[toast.type]}`} />
                    </div>
                    <div className="ml-3 w-0 flex-1 pt-0.5">
                        <p className="text-sm font-medium">{toast.title}</p>
                        {toast.description && <p className="mt-1 text-sm opacity-90">{toast.description}</p>}
                    </div>
                    <div className="ml-4 flex flex-shrink-0">
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 hover:bg-black/10 hover:text-current dark:hover:bg-white/10"
                            onClick={() => removeToast(toast.id)}
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export function ToastContainer() {
    const { toasts } = useToast();

    if (toasts.length === 0) return null;

    return (
        <div
            aria-live="assertive"
            className="pointer-events-none fixed top-0 right-0 z-50 flex w-full max-w-sm flex-col items-end justify-start space-y-4 p-6"
        >
            {toasts.map((toast) => (
                <ToastItem key={toast.id} toast={toast} />
            ))}
        </div>
    );
}
