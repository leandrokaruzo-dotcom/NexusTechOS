import React, { ReactNode, InputHTMLAttributes, TextareaHTMLAttributes, SelectHTMLAttributes, ButtonHTMLAttributes } from 'react';
import { 
  LucideIcon, Search, X, Loader2, AlertTriangle, CheckCircle2, 
  Info, AlertCircle, ArrowLeft, Inbox, ChevronRight, Filter
} from 'lucide-react';

/* ==========================================================================
   1. NEXUS BUTTON
   ========================================================================== */
export interface NexusButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  icon?: LucideIcon;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  fullWidth?: boolean;
  children?: ReactNode;
}

export const NexusButton: React.FC<NexusButtonProps> = ({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconPosition = 'left',
  loading = false,
  fullWidth = false,
  disabled = false,
  className = '',
  children,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center justify-center font-bold transition-all rounded-xl cursor-pointer select-none border focus:outline-none focus:ring-2 focus:ring-offset-1 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none disabled:active:scale-100';

  const sizeStyles = {
    sm: 'px-3 py-1.5 text-xs gap-1.5 min-h-[32px]',
    md: 'px-4 py-2 text-xs gap-2 min-h-[40px]',
    lg: 'px-5 py-2.5 text-sm gap-2.5 min-h-[48px]'
  };

  const variantStyles = {
    primary: 'bg-sky-600 hover:bg-sky-700 text-white border-sky-600 shadow-sm focus:ring-sky-500',
    secondary: 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200 focus:ring-slate-400 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-200 dark:border-zinc-700',
    success: 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-sm focus:ring-emerald-500',
    warning: 'bg-amber-500 hover:bg-amber-600 text-slate-950 border-amber-500 shadow-sm focus:ring-amber-400',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white border-rose-600 shadow-sm focus:ring-rose-500',
    ghost: 'bg-transparent hover:bg-slate-100 text-slate-600 hover:text-slate-900 border-transparent dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200',
    outline: 'bg-transparent hover:bg-sky-50 text-sky-600 hover:text-sky-700 border-sky-300 dark:border-sky-800 dark:text-sky-400 dark:hover:bg-sky-950/40'
  };

  return (
    <button
      disabled={disabled || loading}
      className={`
        ${baseStyles}
        ${sizeStyles[size]}
        ${variantStyles[variant]}
        ${fullWidth ? 'w-full' : ''}
        ${className}
      `}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
      ) : Icon && iconPosition === 'left' ? (
        <Icon className="w-4 h-4 shrink-0" />
      ) : null}

      {children && <span className="truncate">{children}</span>}

      {!loading && Icon && iconPosition === 'right' && (
        <Icon className="w-4 h-4 shrink-0" />
      )}
    </button>
  );
};

/* ==========================================================================
   2. NEXUS CARD
   ========================================================================== */
export interface NexusCardProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  badge?: ReactNode;
  icon?: LucideIcon;
  hoverable?: boolean;
  compact?: boolean;
  className?: string;
  footer?: ReactNode;
  children?: ReactNode;
  onClick?: () => void;
}

export const NexusCard: React.FC<NexusCardProps> = ({
  title,
  subtitle,
  action,
  badge,
  icon: Icon,
  hoverable = false,
  compact = false,
  className = '',
  footer,
  children,
  onClick
}) => {
  return (
    <div
      onClick={onClick}
      className={`
        bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs transition-all duration-200 overflow-hidden flex flex-col justify-between
        ${hoverable ? 'hover:border-sky-400 dark:hover:border-sky-600 hover:shadow-md cursor-pointer' : ''}
        ${compact ? 'p-3.5' : 'p-5'}
        ${className}
      `}
    >
      <div>
        {(title || subtitle || action || badge || Icon) && (
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-start gap-3 min-w-0">
              {Icon && (
                <div className="p-2.5 bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 rounded-xl border border-sky-100 dark:border-sky-900/50 shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {title && (
                    <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 tracking-tight truncate">
                      {title}
                    </h3>
                  )}
                  {badge && (
                    <span className="shrink-0">{badge}</span>
                  )}
                </div>
                {subtitle && (
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            {action && <div className="shrink-0">{action}</div>}
          </div>
        )}

        {children}
      </div>

      {footer && (
        <div className="pt-3.5 mt-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
          {footer}
        </div>
      )}
    </div>
  );
};

/* ==========================================================================
   3. NEXUS INPUT
   ========================================================================== */
export interface NexusInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helper?: string;
  required?: boolean;
  icon?: LucideIcon;
  rightAction?: ReactNode;
}

export const NexusInput = React.forwardRef<HTMLInputElement, NexusInputProps>(({
  label,
  error,
  helper,
  required,
  icon: Icon,
  rightAction,
  className = '',
  disabled,
  id,
  ...props
}, ref) => {
  const inputId = id || (label ? `nexus-input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

  return (
    <div className="space-y-1.5 w-full">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      <div className="relative flex items-center">
        {Icon && (
          <div className="absolute left-3 text-slate-400 dark:text-zinc-500 pointer-events-none">
            <Icon className="w-4 h-4" />
          </div>
        )}

        <input
          ref={ref}
          id={inputId}
          disabled={disabled}
          className={`
            w-full bg-white dark:bg-zinc-900 border rounded-xl text-xs text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 transition-all
            px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 disabled:opacity-60 disabled:bg-slate-50 dark:disabled:bg-zinc-800
            ${Icon ? 'pl-9' : ''}
            ${rightAction ? 'pr-10' : ''}
            ${error 
              ? 'border-rose-400 dark:border-rose-600 focus:border-rose-500 focus:ring-rose-500/20' 
              : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
            }
            ${className}
          `}
          {...props}
        />

        {rightAction && (
          <div className="absolute right-2.5 text-slate-400">
            {rightAction}
          </div>
        )}
      </div>

      {error ? (
        <p className="text-[11px] font-medium text-rose-500 flex items-center gap-1">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{error}</span>
        </p>
      ) : helper ? (
        <p className="text-[11px] text-slate-400 dark:text-zinc-500">{helper}</p>
      ) : null}
    </div>
  );
});

NexusInput.displayName = 'NexusInput';

/* ==========================================================================
   4. NEXUS TEXTAREA
   ========================================================================== */
export interface NexusTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helper?: string;
  required?: boolean;
}

export const NexusTextarea = React.forwardRef<HTMLTextAreaElement, NexusTextareaProps>(({
  label,
  error,
  helper,
  required,
  className = '',
  disabled,
  id,
  rows = 3,
  ...props
}, ref) => {
  const textareaId = id || (label ? `nexus-textarea-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

  return (
    <div className="space-y-1.5 w-full">
      {label && (
        <label htmlFor={textareaId} className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        disabled={disabled}
        className={`
          w-full bg-white dark:bg-zinc-900 border rounded-xl text-xs text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 transition-all
          p-3 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 disabled:opacity-60 disabled:bg-slate-50 dark:disabled:bg-zinc-800
          ${error 
            ? 'border-rose-400 dark:border-rose-600 focus:border-rose-500 focus:ring-rose-500/20' 
            : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
          }
          ${className}
        `}
        {...props}
      />

      {error ? (
        <p className="text-[11px] font-medium text-rose-500 flex items-center gap-1">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{error}</span>
        </p>
      ) : helper ? (
        <p className="text-[11px] text-slate-400 dark:text-zinc-500">{helper}</p>
      ) : null}
    </div>
  );
});

NexusTextarea.displayName = 'NexusTextarea';

/* ==========================================================================
   5. NEXUS SELECT
   ========================================================================== */
export interface NexusSelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

export interface NexusSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: NexusSelectOption[];
  error?: string;
  helper?: string;
  required?: boolean;
  icon?: LucideIcon;
}

export const NexusSelect = React.forwardRef<HTMLSelectElement, NexusSelectProps>(({
  label,
  options,
  error,
  helper,
  required,
  icon: Icon,
  className = '',
  disabled,
  id,
  ...props
}, ref) => {
  const selectId = id || (label ? `nexus-select-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

  return (
    <div className="space-y-1.5 w-full">
      {label && (
        <label htmlFor={selectId} className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      <div className="relative flex items-center">
        {Icon && (
          <div className="absolute left-3 text-slate-400 dark:text-zinc-500 pointer-events-none">
            <Icon className="w-4 h-4" />
          </div>
        )}

        <select
          ref={ref}
          id={selectId}
          disabled={disabled}
          className={`
            w-full bg-white dark:bg-zinc-900 border rounded-xl text-xs text-slate-900 dark:text-zinc-100 transition-all
            px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 disabled:opacity-60 disabled:bg-slate-50 dark:disabled:bg-zinc-800 cursor-pointer
            ${Icon ? 'pl-9' : ''}
            ${error 
              ? 'border-rose-400 dark:border-rose-600 focus:border-rose-500' 
              : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
            }
            ${className}
          `}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <p className="text-[11px] font-medium text-rose-500 flex items-center gap-1">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{error}</span>
        </p>
      ) : helper ? (
        <p className="text-[11px] text-slate-400 dark:text-zinc-500">{helper}</p>
      ) : null}
    </div>
  );
});

NexusSelect.displayName = 'NexusSelect';

/* ==========================================================================
   6. NEXUS SEARCH
   ========================================================================== */
export interface NexusSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onClear?: () => void;
  className?: string;
  autoFocus?: boolean;
}

export const NexusSearch: React.FC<NexusSearchProps> = ({
  value,
  onChange,
  placeholder = 'Pesquisar...',
  onClear,
  className = '',
  autoFocus = false
}) => {
  return (
    <div className={`relative flex items-center w-full ${className}`}>
      <Search className="w-4 h-4 absolute left-3.5 text-slate-400 dark:text-zinc-500 pointer-events-none" />
      
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 pl-10 pr-9 py-2.5 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
      />

      {value && (
        <button
          onClick={() => {
            onChange('');
            if (onClear) onClear();
          }}
          className="absolute right-3 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300 rounded-md transition-colors"
          title="Limpar pesquisa"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};

/* ==========================================================================
   7. NEXUS TABLE
   ========================================================================== */
export interface NexusColumn<T> {
  key: string;
  label: string;
  align?: 'left' | 'center' | 'right';
  width?: string;
  render?: (row: T, index: number) => ReactNode;
}

export interface NexusTableProps<T> {
  columns: NexusColumn<T>[];
  data: T[];
  keyExtractor: (item: T, index: number) => string;
  loading?: boolean;
  emptyMessage?: string;
  onRowClick?: (item: T) => void;
  compact?: boolean;
  className?: string;
}

export function NexusTable<T>({
  columns,
  data,
  keyExtractor,
  loading = false,
  emptyMessage = 'Nenhum registro encontrado.',
  onRowClick,
  compact = false,
  className = ''
}: NexusTableProps<T>) {
  return (
    <div className={`w-full overflow-hidden bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs ${className}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 dark:bg-zinc-800/50 border-b border-slate-200/80 dark:border-zinc-800 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={{ width: col.width }}
                  className={`
                    ${compact ? 'px-3 py-2.5' : 'px-4 py-3.5'}
                    ${col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : 'text-left'}
                  `}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60 text-xs">
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="py-12 text-center text-slate-400">
                  <div className="flex flex-col items-center justify-center space-y-2">
                    <Loader2 className="w-6 h-6 animate-spin text-sky-600" />
                    <span className="text-xs font-medium">Carregando dados...</span>
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-12 text-center text-slate-400">
                  <div className="flex flex-col items-center justify-center space-y-2">
                    <Inbox className="w-8 h-8 text-slate-300 dark:text-zinc-700" />
                    <p className="text-xs font-medium">{emptyMessage}</p>
                  </div>
                </td>
              </tr>
            ) : (
              data.map((row, idx) => (
                <tr
                  key={keyExtractor(row, idx)}
                  onClick={() => onRowClick && onRowClick(row)}
                  className={`
                    transition-colors
                    ${onRowClick ? 'hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 cursor-pointer' : ''}
                  `}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`
                        ${compact ? 'px-3 py-2.5' : 'px-4 py-3'}
                        ${col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : 'text-left'}
                      `}
                    >
                      {col.render ? col.render(row, idx) : (row as any)[col.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ==========================================================================
   8. NEXUS MODAL
   ========================================================================== */
export interface NexusModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';
  children: ReactNode;
  footer?: ReactNode;
}

export const NexusModal: React.FC<NexusModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  size = 'md',
  children,
  footer
}) => {
  if (!isOpen) return null;

  const sizeMap = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    '2xl': 'max-w-6xl',
    full: 'max-w-[95vw] h-[90vh]'
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="fixed inset-0" 
        onClick={onClose}
      />

      <div 
        className={`
          relative w-full bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-zinc-800 overflow-hidden flex flex-col max-h-[90vh] z-10 animate-in zoom-in-95 duration-200
          ${sizeMap[size]}
        `}
      >
        {/* Header */}
        {(title || subtitle) && (
          <div className="flex items-start justify-between p-5 border-b border-slate-100 dark:border-zinc-800 shrink-0">
            <div>
              {title && (
                <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Content */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="p-4 bg-slate-50/80 dark:bg-zinc-800/40 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

/* ==========================================================================
   9. NEXUS DIALOG (Confirmation Box)
   ========================================================================== */
export interface NexusDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'primary' | 'danger' | 'warning' | 'success';
  loading?: boolean;
}

export const NexusDialog: React.FC<NexusDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  variant = 'primary',
  loading = false
}) => {
  if (!isOpen) return null;

  return (
    <NexusModal
      isOpen={isOpen}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <NexusButton variant="secondary" onClick={onClose} disabled={loading}>
            {cancelText}
          </NexusButton>
          <NexusButton variant={variant === 'danger' ? 'danger' : variant === 'success' ? 'success' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmText}
          </NexusButton>
        </>
      }
    >
      <div className="flex items-start gap-3.5">
        <div className={`p-3 rounded-xl shrink-0 ${
          variant === 'danger' ? 'bg-rose-100 text-rose-600' :
          variant === 'warning' ? 'bg-amber-100 text-amber-600' :
          variant === 'success' ? 'bg-emerald-100 text-emerald-600' :
          'bg-sky-100 text-sky-600'
        }`}>
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">{title}</h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">{message}</p>
        </div>
      </div>
    </NexusModal>
  );
};

/* ==========================================================================
   10. NEXUS BADGE
   ========================================================================== */
export interface NexusBadgeProps {
  variant?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  size?: 'sm' | 'md';
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

export const NexusBadge: React.FC<NexusBadgeProps> = ({
  variant = 'primary',
  size = 'md',
  dot = false,
  children,
  className = ''
}) => {
  const sizeStyles = {
    sm: 'px-1.5 py-0.5 text-[10px]',
    md: 'px-2 py-0.5 text-xs'
  };

  const variantStyles = {
    primary: 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    success: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    warning: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    danger: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    info: 'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
    neutral: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700'
  };

  const dotStyles = {
    primary: 'bg-sky-500',
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    danger: 'bg-rose-500',
    info: 'bg-indigo-500',
    neutral: 'bg-slate-400'
  };

  return (
    <span
      className={`
        inline-flex items-center gap-1 font-bold rounded-md border tracking-tight shrink-0
        ${sizeStyles[size]}
        ${variantStyles[variant]}
        ${className}
      `}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotStyles[variant]}`} />}
      <span className="truncate">{children}</span>
    </span>
  );
};

/* ==========================================================================
   11. NEXUS ALERT
   ========================================================================== */
export interface NexusAlertProps {
  variant?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  message: ReactNode;
  onClose?: () => void;
  className?: string;
}

export const NexusAlert: React.FC<NexusAlertProps> = ({
  variant = 'info',
  title,
  message,
  onClose,
  className = ''
}) => {
  const variantStyles = {
    info: {
      box: 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800/50 text-sky-900 dark:text-sky-200',
      icon: Info,
      iconColor: 'text-sky-600 dark:text-sky-400'
    },
    success: {
      box: 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/50 text-emerald-900 dark:text-emerald-200',
      icon: CheckCircle2,
      iconColor: 'text-emerald-600 dark:text-emerald-400'
    },
    warning: {
      box: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/50 text-amber-900 dark:text-amber-200',
      icon: AlertTriangle,
      iconColor: 'text-amber-600 dark:text-amber-400'
    },
    danger: {
      box: 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/50 text-rose-900 dark:text-rose-200',
      icon: AlertCircle,
      iconColor: 'text-rose-600 dark:text-rose-400'
    }
  };

  const style = variantStyles[variant];
  const Icon = style.icon;

  return (
    <div className={`p-4 rounded-xl border flex items-start gap-3 text-xs leading-relaxed ${style.box} ${className}`}>
      <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${style.iconColor}`} />
      
      <div className="flex-1">
        {title && <h4 className="font-bold mb-0.5">{title}</h4>}
        <div>{message}</div>
      </div>

      {onClose && (
        <button onClick={onClose} className="p-0.5 opacity-70 hover:opacity-100 transition-opacity">
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};

/* ==========================================================================
   12. NEXUS EMPTY STATE
   ========================================================================== */
export interface NexusEmptyStateProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
}

export const NexusEmptyState: React.FC<NexusEmptyStateProps> = ({
  title,
  description,
  icon: Icon = Inbox,
  action,
  className = ''
}) => {
  return (
    <div className={`p-8 text-center flex flex-col items-center justify-center bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 ${className}`}>
      <div className="p-3 bg-slate-100 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 rounded-2xl mb-3">
        <Icon className="w-8 h-8" />
      </div>
      <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">{title}</h3>
      {description && (
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};

/* ==========================================================================
   13. NEXUS LOADING
   ========================================================================== */
export interface NexusLoadingProps {
  message?: string;
  fullScreen?: boolean;
}

export const NexusLoading: React.FC<NexusLoadingProps> = ({
  message = 'Carregando...',
  fullScreen = false
}) => {
  const content = (
    <div className="flex flex-col items-center justify-center p-6 space-y-3">
      <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
      <p className="text-xs font-bold text-slate-600 dark:text-zinc-400">{message}</p>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/80 dark:bg-zinc-950/80 backdrop-blur-xs">
        {content}
      </div>
    );
  }

  return content;
};

/* ==========================================================================
   14. NEXUS PAGE HEADER
   ========================================================================== */
export interface NexusPageHeaderProps {
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: ReactNode;
  onBack?: () => void;
  className?: string;
}

export const NexusPageHeader: React.FC<NexusPageHeaderProps> = ({
  title,
  subtitle,
  badge,
  actions,
  onBack,
  className = ''
}) => {
  return (
    <div className={`bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 ${className}`}>
      <div className="flex items-start gap-3">
        {onBack && (
          <button
            onClick={onBack}
            className="p-2 text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100 bg-slate-100 dark:bg-zinc-800 rounded-xl transition-colors cursor-pointer shrink-0 mt-0.5"
            title="Voltar"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
              {title}
            </h1>
            {badge && (
              <NexusBadge variant="primary" size="sm">
                {badge}
              </NexusBadge>
            )}
          </div>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {actions}
        </div>
      )}
    </div>
  );
};

/* ==========================================================================
   15. NEXUS SECTION
   ========================================================================== */
export interface NexusSectionProps {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

export const NexusSection: React.FC<NexusSectionProps> = ({
  title,
  description,
  action,
  children,
  className = ''
}) => {
  return (
    <section className={`space-y-3 ${className}`}>
      {(title || description || action) && (
        <div className="flex items-center justify-between gap-3">
          <div>
            {title && (
              <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
                {title}
              </h2>
            )}
            {description && (
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                {description}
              </p>
            )}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
};

/* ==========================================================================
   16. NEXUS TABS
   ========================================================================== */
export interface NexusTabItem {
  id: string;
  label: string;
  icon?: LucideIcon;
  badge?: string | number;
}

export interface NexusTabsProps {
  tabs: NexusTabItem[];
  activeTab: string;
  onChange: (tabId: string) => void;
  className?: string;
}

export const NexusTabs: React.FC<NexusTabsProps> = ({
  tabs,
  activeTab,
  onChange,
  className = ''
}) => {
  return (
    <div className={`flex items-center gap-1 border-b border-slate-200 dark:border-zinc-800 overflow-x-auto no-scrollbar ${className}`}>
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`
              flex items-center gap-2 px-3 py-2.5 text-xs font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer shrink-0
              ${isActive 
                ? 'border-sky-600 text-sky-600 dark:border-sky-400 dark:text-sky-400' 
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }
            `}
          >
            {Icon && <Icon className="w-4 h-4 shrink-0" />}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-extrabold ${isActive ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300' : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'}`}>
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
