import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143542]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F4EFE3] cursor-pointer select-none',
  {
    variants: {
      variant: {
        primary: 'veyra-cta-gold rounded-full',
        secondary:
          'veyra-lg-control rounded-full text-[#0B1D27] hover:border-[#143542]/30 hover:bg-[#FCF9F2]',
        ghost:
          'text-[#475A63] hover:bg-[#0B1D27]/6 hover:text-[#0B1D27]',
        destructive:
          'border border-[#8E2723]/25 bg-[#FCE8E6] text-[#8E2723] hover:bg-[#F9D8D4]',
        outline:
          'border border-[#0B1D27]/16 bg-[#FCF9F2]/65 text-[#0B1D27] hover:border-[#143542]/35 hover:bg-[#FCF9F2]',
        teal:
          'bg-[#143542] text-[#F4EFE3] rounded-full shadow-[0_6px_18px_-8px_rgba(11,29,39,0.45)] hover:bg-[#0B1D27]',
        'dark-secondary':
          'veyra-lg-control-dark rounded-full text-[#F4EFE3] hover:border-[#C9A96B]/45 hover:bg-[#194152]/75 focus-visible:ring-[#C9A96B]/70 focus-visible:ring-offset-[#071015]',
      },
      size: {
        sm: 'min-h-[36px] px-3 text-xs',
        md: 'min-h-[40px] px-4 py-2 text-sm',
        lg: 'min-h-[44px] px-6 py-2.5 text-sm',
        icon: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export function Input({
  className,
  type = 'text',
  surface = 'light',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { surface?: 'light' | 'dark' }) {
  return (
    <input
      data-slot="input"
      type={type}
      className={cn(
        'min-h-[42px] w-full rounded-[10px] px-3.5 py-2 text-sm transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
        surface === 'dark'
          ? 'border border-[#F4EFE3]/18 bg-[#09171E]/85 text-[#F4EFE3] placeholder:text-[#9AA2A3] focus:border-[#C9A96B]/70 focus:ring-[#C9A96B]/30'
          : 'border border-[#0B1D27]/15 bg-[#FCF9F2] text-[#0B1D27] placeholder:text-[#54666E]/80 shadow-[inset_0_1px_2px_rgba(11,29,39,0.03)] focus:border-[#143542]/65 focus:ring-[#143542]/18',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  surface = 'light',
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { surface?: 'light' | 'dark' }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'min-h-[96px] w-full rounded-[10px] px-3.5 py-2.5 text-sm leading-relaxed transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
        surface === 'dark'
          ? 'border border-[#F4EFE3]/18 bg-[#09171E]/85 text-[#F4EFE3] placeholder:text-[#9AA2A3] focus:border-[#C9A96B]/70 focus:ring-[#C9A96B]/30'
          : 'border border-[#0B1D27]/15 bg-[#FCF9F2] text-[#0B1D27] placeholder:text-[#54666E]/80 shadow-[inset_0_1px_2px_rgba(11,29,39,0.03)] focus:border-[#143542]/65 focus:ring-[#143542]/18',
        className
      )}
      {...props}
    />
  );
}

export function Label({
  className,
  surface = 'light',
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & { surface?: 'light' | 'dark' }) {
  return (
    <label
      data-slot="label"
      className={cn(
        'block text-xs font-semibold tracking-[0.01em]',
        surface === 'dark' ? 'text-[#D6CFC0]' : 'text-[#143542]',
        className
      )}
      style={{ fontFamily: 'var(--font-ui)' }}
      {...props}
    />
  );
}

export function Select({
  className,
  surface = 'light',
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { surface?: 'light' | 'dark' }) {
  return (
    <select
      data-slot="select"
      className={cn(
        'min-h-[42px] w-full rounded-[10px] px-3 py-2 text-sm transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
        surface === 'dark'
          ? 'border border-[#F4EFE3]/18 bg-[#09171E]/90 text-[#F4EFE3] focus:border-[#C9A96B]/70 focus:ring-[#C9A96B]/30'
          : 'border border-[#0B1D27]/15 bg-[#FCF9F2] text-[#0B1D27] focus:border-[#143542]/65 focus:ring-[#143542]/18',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap tracking-[0.01em]',
  {
    variants: {
      tone: {
        neutral: 'border-[#0B1D27]/12 bg-[#EDE8DC] text-[#475A63]',
        gold: 'border-[#C9A96B]/45 bg-[#FBF3E0] text-[#7A5C27]',
        success: 'border-[#165E44]/22 bg-[#E1F2EB] text-[#165E44]',
        info: 'border-[#143542]/20 bg-[#DCEBE7] text-[#143542]',
        warning: 'border-[#7A520B]/24 bg-[#FAF0D7] text-[#7A520B]',
        overdue: 'border-[#8E2723]/24 bg-[#FCE8E6] text-[#8E2723]',
        blocked: 'border-[#9A3B12]/28 bg-[#FDECE2] text-[#9A3B12]',
        'dark-gold': 'border-[#C9A96B]/40 bg-[#C9A96B]/16 text-[#EBE0A0]',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ tone }), className)}
      style={{ fontFamily: 'var(--font-ui)' }}
      {...props}
    />
  );
}

export function Eyebrow({
  children,
  className,
  surface = 'light',
}: {
  children: React.ReactNode;
  className?: string;
  surface?: 'light' | 'dark';
}) {
  return (
    <p
      className={cn(
        'text-xs font-medium',
        surface === 'dark' ? 'text-[#C9A96B]' : 'text-[#7A5C27]',
        className
      )}
      style={{ fontFamily: 'var(--font-ui)' }}
    >
      {children}
    </p>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <h1
          className={cn(
            'text-[28px] font-medium leading-[1.12] tracking-[-0.015em] text-[#0B1D27] sm:text-[34px]',
            eyebrow && 'mt-0.5'
          )}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-sm text-[#475A63]">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      ) : null}
    </header>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[18px] border border-dashed border-[#143542]/22 bg-[#FCF9F2]/75 px-6 py-10 text-center">
      {icon ? (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#DCEBE7] text-[#143542]">
          {icon}
        </div>
      ) : null}
      <h3
        className="text-2xl font-medium text-[#0B1D27]"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-[#475A63]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
