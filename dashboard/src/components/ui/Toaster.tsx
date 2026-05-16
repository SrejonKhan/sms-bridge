import { AlertCircle, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "./Toast";

export function Toaster() {
  const { toasts } = useToast();

  return (
    <ToastProvider>
      {toasts.map(({ id, title, description, action, ...props }) => {
        const variant = (props as { variant?: string }).variant;
        return (
          <Toast key={id} {...props}>
            <div className="flex gap-3 items-center">
              {variant === "success" && (
                <div className="bg-white/20 rounded-full p-1 shrink-0">
                  <Check className="w-4 h-4 text-white" strokeWidth={3} />
                </div>
              )}
              {variant === "destructive" && (
                <div className="bg-white/20 rounded-full p-1 shrink-0">
                  <AlertCircle className="w-4 h-4 text-white" strokeWidth={3} />
                </div>
              )}
              <div className="grid gap-1">
                {title && <ToastTitle>{title}</ToastTitle>}
                {description && (
                  <ToastDescription>{description}</ToastDescription>
                )}
              </div>
            </div>
            {action}
            <ToastClose />
          </Toast>
        );
      })}
      <ToastViewport />
    </ToastProvider>
  );
}
