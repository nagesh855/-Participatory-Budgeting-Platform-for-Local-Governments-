import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  CircleAlert,
  X
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

const controlClass =
  'w-full rounded-xl border border-civic-line bg-white px-3 py-2.5 text-civic-ink shadow-sm placeholder:text-civic-muted focus:border-civic-teal focus:outline-none focus:ring-2 focus:ring-civic-teal/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400';

const buttonVariants = {
  primary:
    'bg-civic-blue text-white hover:bg-civic-blue-dark focus-visible:ring-civic-blue dark:bg-sky-700 dark:hover:bg-sky-600',
  secondary:
    'border border-civic-line bg-white text-civic-ink hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800',
  outline:
    'border border-civic-blue text-civic-blue hover:bg-civic-blue/5 dark:border-sky-400 dark:text-sky-300 dark:hover:bg-sky-950',
  ghost:
    'text-civic-ink hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800',
  danger: 'bg-red-700 text-white hover:bg-red-800 focus-visible:ring-red-700',
  link: 'text-civic-blue underline-offset-4 hover:underline dark:text-sky-300'
};

export function Button({
  children,
  variant = 'primary',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  const { t } = useTranslation();

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${buttonVariants[variant]} ${className}`}
      {...props}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
        />
      )}
      {loading ? t('common.loading') : children}
    </button>
  );
}

export function Input({ label, error, id: suppliedId, className = '', ...props }) {
  const generatedId = useId();
  const id = suppliedId || generatedId;

  return (
    <label className="block space-y-1.5 text-sm font-medium text-civic-ink dark:text-slate-100" htmlFor={id}>
      {label && <span>{label}</span>}
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${controlClass} ${error ? 'border-red-700' : ''} ${className}`}
        {...props}
      />
      {error && (
        <span id={`${id}-error`} role="alert" className="block text-sm font-normal text-red-700">
          {error}
        </span>
      )}
    </label>
  );
}

export function Textarea({ label, error, id: suppliedId, className = '', ...props }) {
  const generatedId = useId();
  const id = suppliedId || generatedId;

  return (
    <label className="block space-y-1.5 text-sm font-medium text-civic-ink dark:text-slate-100" htmlFor={id}>
      {label && <span>{label}</span>}
      <textarea
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${controlClass} min-h-28 resize-y ${error ? 'border-red-700' : ''} ${className}`}
        {...props}
      />
      {error && (
        <span id={`${id}-error`} role="alert" className="block text-sm font-normal text-red-700">
          {error}
        </span>
      )}
    </label>
  );
}

export function Select({
  label,
  options = [],
  error,
  id: suppliedId,
  placeholder,
  className = '',
  ...props
}) {
  const generatedId = useId();
  const id = suppliedId || generatedId;

  return (
    <label className="block space-y-1.5 text-sm font-medium text-civic-ink dark:text-slate-100" htmlFor={id}>
      {label && <span>{label}</span>}
      <select
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${controlClass} ${error ? 'border-red-700' : ''} ${className}`}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option
            key={typeof option === 'string' ? option : option.value}
            value={typeof option === 'string' ? option : option.value}
            disabled={typeof option === 'string' ? false : option.disabled}
          >
            {typeof option === 'string' ? option : option.label}
          </option>
        ))}
      </select>
      {error && (
        <span id={`${id}-error`} role="alert" className="block text-sm font-normal text-red-700">
          {error}
        </span>
      )}
    </label>
  );
}

export function Checkbox({ label, id: suppliedId, className = '', ...props }) {
  const generatedId = useId();
  const id = suppliedId || generatedId;

  return (
    <label htmlFor={id} className={`inline-flex min-h-8 items-center gap-2 text-sm text-civic-ink dark:text-slate-100 ${className}`}>
      <input
        id={id}
        type="checkbox"
        className="size-4 rounded border-civic-line accent-civic-teal focus-visible:ring-2 focus-visible:ring-civic-teal"
        {...props}
      />
      {label}
    </label>
  );
}

export function Radio({ label, name, options = [], value, onChange, className = '' }) {
  const groupId = useId();

  return (
    <fieldset className={`space-y-2 ${className}`}>
      {label && <legend className="mb-2 text-sm font-medium text-civic-ink dark:text-slate-100">{label}</legend>}
      {options.map((option, index) => {
        const item = typeof option === 'string' ? { label: option, value: option } : option;
        const id = `${groupId}-${index}`;

        return (
          <label key={item.value} htmlFor={id} className="flex min-h-8 items-center gap-2 text-sm text-civic-ink dark:text-slate-100">
            <input
              id={id}
              type="radio"
              name={name || groupId}
              value={item.value}
              checked={value === item.value}
              onChange={onChange}
              className="size-4 accent-civic-teal focus-visible:ring-2 focus-visible:ring-civic-teal"
            />
            {item.label}
          </label>
        );
      })}
    </fieldset>
  );
}

export function Switch({ label, checked, onChange, disabled = false, className = '', ...props }) {
  const labelId = useId();

  return (
    <label className={`inline-flex min-h-9 items-center gap-3 text-sm text-civic-ink dark:text-slate-100 ${className}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={label ? labelId : undefined}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={`relative h-6 w-11 rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal focus-visible:ring-offset-2 disabled:opacity-60 ${checked ? 'bg-civic-teal' : 'bg-slate-300 dark:bg-slate-600'}`}
        {...props}
      >
        <span className={`absolute top-1 size-4 rounded-full bg-white transition ${checked ? 'left-6' : 'left-1'}`} />
      </button>
      {label && <span id={labelId}>{label}</span>}
    </label>
  );
}

function Overlay({ open, onClose, children, title, size, side = 'center', className = '' }) {
  const { t } = useTranslation();
  const titleId = useId();
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previouslyFocused = document.activeElement;
    const dialog = dialogRef.current;
    const getFocusable = () => dialog?.querySelectorAll(
      'a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    const focusable = getFocusable();
    (focusable?.[0] || dialog)?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        closeRef.current?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const currentFocusable = getFocusable();
      if (!currentFocusable?.length) { event.preventDefault(); dialog?.focus(); return; }
      const first = currentFocusable[0];
      const last = currentFocusable[currentFocusable.length - 1];
      if (!dialog?.contains(document.activeElement)) { event.preventDefault(); first.focus(); return; }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex bg-slate-950/55 p-0 sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        ref={dialogRef}
        className={`relative flex max-h-[100dvh] flex-col overflow-y-auto bg-white p-5 shadow-2xl dark:bg-slate-900 sm:rounded-2xl ${side === 'right' ? 'ml-auto h-full w-full max-w-md' : `m-auto w-full ${size || 'max-w-lg'} rounded-t-2xl sm:rounded-2xl`} ${className}`}
      >
        <header className="mb-4 flex items-start justify-between gap-4">
          {title && (
            <h2 id={titleId} className="text-lg font-semibold text-civic-ink dark:text-slate-100">
              {title}
            </h2>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="ml-auto rounded-lg p-1.5 text-civic-muted hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal dark:hover:bg-slate-800"
          >
            <X aria-hidden="true" size={20} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

export function Modal({ open, onClose, children, title, size, className }) {
  return (
    <Overlay open={open} onClose={onClose} title={title} size={size} className={className}>
      {children}
    </Overlay>
  );
}

export function Drawer({ open, onClose, children, title, className }) {
  return (
    <Overlay open={open} onClose={onClose} title={title} side="right" className={className}>
      {children}
    </Overlay>
  );
}

export function Tabs({ tabs = [], value, onChange, className = '' }) {
  const active = value ?? tabs[0]?.value;

  return (
    <div className={className}>
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-civic-line dark:border-slate-700">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            id={`tab-${tab.value}`}
            type="button"
            role="tab"
            aria-selected={active === tab.value}
            aria-controls={`panel-${tab.value}`}
            onClick={() => onChange?.(tab.value)}
            className={`min-h-11 whitespace-nowrap border-b-2 px-3 text-sm font-medium ${active === tab.value ? 'border-civic-teal text-civic-teal dark:text-teal-300' : 'border-transparent text-civic-muted hover:text-civic-ink dark:text-slate-300'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) =>
        active === tab.value ? (
          <div key={tab.value} id={`panel-${tab.value}`} role="tabpanel" aria-labelledby={`tab-${tab.value}`} className="pt-4">
            {tab.content}
          </div>
        ) : null
      )}
    </div>
  );
}

export function Badge({ children, variant = 'neutral', className = '' }) {
  const variants = {
    neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
    primary: 'bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200',
    success: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
    warning: 'bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-200',
    danger: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
    teal: 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200'
  };

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${variants[variant] || variants.neutral} ${className}`}>
      {children}
    </span>
  );
}

export function Card({ children, title, description, className = '', ...props }) {
  return (
    <section className={`rounded-xl border border-civic-line bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 ${className}`} {...props}>
      {(title || description) && (
        <header className="mb-4 space-y-1">
          {title && <h2 className="text-lg font-semibold text-civic-ink dark:text-slate-100">{title}</h2>}
          {description && <p className="text-sm text-civic-muted dark:text-slate-300">{description}</p>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Pagination({ page, totalPages, onPageChange, className = '' }) {
  const { t } = useTranslation();

  return (
    <nav aria-label={t('common.pagination')} className={`flex items-center justify-between gap-3 ${className}`}>
      <Button variant="secondary" disabled={page <= 1} onClick={() => onPageChange?.(page - 1)}>
        <ChevronLeft size={16} aria-hidden="true" />
        {t('common.previous')}
      </Button>
      <span aria-live="polite" className="text-sm text-civic-muted dark:text-slate-300">
        {t('common.pageOf', { page, total: totalPages })}
      </span>
      <Button variant="secondary" disabled={page >= totalPages} onClick={() => onPageChange?.(page + 1)}>
        {t('common.next')}
        <ChevronRight size={16} aria-hidden="true" />
      </Button>
    </nav>
  );
}

export function Table({
  columns = [],
  data = [],
  getRowId = (row, index) => row.id ?? index,
  pageSize = 10,
  emptyMessage,
  className = ''
}) {
  const { t } = useTranslation();
  const [sort, setSort] = useState({ key: null, direction: 'asc' });
  const [page, setPage] = useState(1);
  const sortedData = useMemo(() => {
    if (!sort.key) return data;
    const column = columns.find((item) => item.key === sort.key);
    return [...data].sort((a, b) => {
      const comparison = String(column?.sortValue ? column.sortValue(a) : a[sort.key] ?? '')
        .localeCompare(String(column?.sortValue ? column.sortValue(b) : b[sort.key] ?? ''), undefined, {
          numeric: true,
          sensitivity: 'base'
        });
      return sort.direction === 'asc' ? comparison : -comparison;
    });
  }, [columns, data, sort]);
  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleRows = sortedData.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className={className}>
      <div className="overflow-x-auto rounded-xl border border-civic-line dark:border-slate-700">
        <table className="w-full min-w-[32rem] divide-y divide-civic-line text-left text-sm dark:divide-slate-700">
          <thead className="bg-slate-50 dark:bg-slate-800">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={
                    sort.key === column.key
                      ? sort.direction === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                  className="px-4 py-3 font-semibold text-civic-ink dark:text-slate-100"
                >
                  {column.sortable ? (
                    <button
                      type="button"
                      onClick={() =>
                        setSort((current) => ({
                          key: column.key,
                          direction: current.key === column.key && current.direction === 'asc' ? 'desc' : 'asc'
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal"
                      aria-label={t('common.sortBy', { label: column.label })}
                    >
                      {column.label}
                      <ChevronsUpDown size={14} aria-hidden="true" />
                    </button>
                  ) : (
                    column.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-civic-line bg-white dark:divide-slate-700 dark:bg-slate-900">
            {visibleRows.map((row, index) => (
              <tr key={getRowId(row, index)} className="text-civic-ink dark:text-slate-100">
                {columns.map((column) => (
                  <td key={column.key} className="px-4 py-3">
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))}
            {visibleRows.length === 0 && (
              <tr>
                <td colSpan={Math.max(columns.length, 1)} className="px-4 py-8 text-center text-civic-muted dark:text-slate-300">
                  {emptyMessage || t('common.noResults')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {data.length > pageSize && (
        <Pagination page={currentPage} totalPages={totalPages} onPageChange={setPage} className="mt-4" />
      )}
    </div>
  );
}

export function Skeleton({ className = '', lines = 1 }) {
  return (
    <div aria-hidden="true" className={`animate-pulse space-y-3 ${className}`}>
      {Array.from({ length: lines }, (_, index) => (
        <div key={index} className={`h-4 rounded bg-slate-200 dark:bg-slate-700 ${index === lines - 1 && lines > 1 ? 'w-3/4' : 'w-full'}`} />
      ))}
    </div>
  );
}

export function EmptyState({ title, description, action, icon: Icon = CircleAlert, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-civic-line px-6 py-10 text-center dark:border-slate-700 ${className}`}>
      <Icon aria-hidden="true" className="text-civic-teal" size={32} />
      <div className="space-y-1">
        {title && <h3 className="font-semibold text-civic-ink dark:text-slate-100">{title}</h3>}
        {description && <p className="max-w-md text-sm text-civic-muted dark:text-slate-300">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stepper({ steps = [], currentStep = 0, className = '' }) {
  const { t } = useTranslation();

  return (
    <ol aria-label={t('common.progress')} className={`flex flex-col gap-3 sm:flex-row sm:items-start ${className}`}>
      {steps.map((step, index) => {
        const complete = index < currentStep;
        const active = index === currentStep;

        return (
          <li key={step.label} aria-current={active ? 'step' : undefined} className="flex flex-1 items-center gap-2 text-sm">
            <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${complete || active ? 'bg-civic-teal text-white' : 'bg-slate-100 text-civic-muted dark:bg-slate-800 dark:text-slate-300'}`}>
              {complete ? <Check size={16} aria-hidden="true" /> : index + 1}
            </span>
            <span className={active ? 'font-semibold text-civic-ink dark:text-slate-100' : 'text-civic-muted dark:text-slate-300'}>
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function ProgressBar({ value, max = 100, label, showValue = true, className = '' }) {
  const progress = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;

  return (
    <div className={`space-y-1.5 ${className}`}>
      {(label || showValue) && (
        <div className="flex justify-between gap-3 text-sm text-civic-ink dark:text-slate-100">
          {label && <span>{label}</span>}
          {showValue && <span>{Math.round(progress)}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(progress)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
      >
        <div className="h-full rounded-full bg-civic-teal transition-[width]" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}

export function Tooltip({ content, children }) {
  return (
    <span className="inline-flex" title={content} aria-label={content} tabIndex={0}>
      {children}
    </span>
  );
}

export function Avatar({ src, name = '', size = 'md', className = '' }) {
  const { t } = useTranslation();
  const sizes = { sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-14 text-lg' };
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toLocaleUpperCase();

  return src ? (
    <img src={src} alt={t('common.avatarOf', { name })} className={`rounded-full object-cover ${sizes[size] || sizes.md} ${className}`} />
  ) : (
    <span aria-label={name || t('common.avatar')} className={`inline-flex shrink-0 items-center justify-center rounded-full bg-civic-blue font-semibold text-white ${sizes[size] || sizes.md} ${className}`}>
      {initials || '?'}
    </span>
  );
}

export function Dropdown({ label, items = [], align = 'right', className = '' }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const id = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-civic-ink hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-teal dark:text-slate-100 dark:hover:bg-slate-800"
      >
        {label}
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div id={id} role="menu" className={`absolute z-40 mt-2 min-w-48 rounded-xl border border-civic-line bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900 ${align === 'left' ? 'left-0' : 'right-0'}`}>
          {items.map((item) =>
            item.to ? (
              <Link
                key={item.label}
                role="menuitem"
                to={item.to}
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm text-civic-ink hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                {item.label}
              </Link>
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  item.onSelect?.();
                  setOpen(false);
                }}
                className="block w-full rounded-lg px-3 py-2 text-left text-sm text-civic-ink hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                {item.label || t('common.action')}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel, variant = 'danger' }) {
  const { t } = useTranslation();

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm text-civic-muted dark:text-slate-300">{description}</p>
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant={variant} onClick={onConfirm}>{confirmLabel || t('common.confirm')}</Button>
      </div>
    </Modal>
  );
}

export function FileDropzone({ onFiles, accept, multiple = false, disabled = false, label, className = '' }) {
  const { t } = useTranslation();
  const inputId = useId();
  const [dragging, setDragging] = useState(false);

  return (
    <label
      htmlFor={inputId}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (!disabled) onFiles?.(Array.from(event.dataTransfer.files));
      }}
      className={`flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-5 py-6 text-center text-sm text-civic-muted transition dark:text-slate-300 ${dragging ? 'border-civic-teal bg-teal-50 dark:bg-teal-950/30' : 'border-civic-line dark:border-slate-700'} ${disabled ? 'cursor-not-allowed opacity-60' : 'hover:border-civic-teal'} ${className}`}
    >
      <span className="font-medium text-civic-ink dark:text-slate-100">{label || t('common.dropFiles')}</span>
      <span>{t('common.browseFiles')}</span>
      <input
        id={inputId}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          onFiles?.(Array.from(event.target.files || []));
          event.target.value = '';
        }}
      />
    </label>
  );
}

export function DatePicker({ label, id: suppliedId, className = '', ...props }) {
  const generatedId = useId();
  const id = suppliedId || generatedId;

  return (
    <label className="block space-y-1.5 text-sm font-medium text-civic-ink dark:text-slate-100" htmlFor={id}>
      {label && <span>{label}</span>}
      <input id={id} type="date" className={`${controlClass} ${className}`} {...props} />
    </label>
  );
}

export function StatCard({ label, value, change, icon: Icon, className = '' }) {
  return (
    <Card className={className}>
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm text-civic-muted dark:text-slate-300">{label}</p>
          <p className="text-2xl font-bold text-civic-ink dark:text-slate-100">{value}</p>
          {change && <p className="text-sm text-civic-teal dark:text-teal-300">{change}</p>}
        </div>
        {Icon && (
          <span className="rounded-xl bg-teal-50 p-3 text-civic-teal dark:bg-teal-950">
            <Icon aria-hidden="true" size={22} />
          </span>
        )}
      </div>
    </Card>
  );
}
