import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A96B]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#071015] cursor-pointer select-none',
  {
    variants: {
      variant: {
        primary: 'veyra-cta-gold rounded-full',
        secondary:
          'veyra-lg-control text-[#F4EFE3] hover:border-[#C9A96B]/45 hover:bg-[#194152]/75',
        ghost:
          'text-[#C8C2B4] hover:bg-[#F4EFE3]/10 hover:text-[#F4EFE3]',
        destructive:
          'border border-[#F5928C]/40 bg-[#F5928C]/15 text-[#F5928C] hover:bg-[#F5928C]/25',
        outline:
          'border border-[#F4EFE3]/20 bg-transparent text-[#F4EFE3] hover:border-[#C9A96B]/50 hover:bg-[#194152]/40',
      },
      size: {
        sm: 'min-h-[36px] px-3 text-xs',
        md: 'min-h-[42px] px-4 py-2 text-sm',
        lg: 'min-h-[46px] px-6 py-2.5 text-sm',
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
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      data-slot="input"
      type={type}
      className={cn(
        'min-h-[42px] w-full rounded-xl border border-[#F4EFE3]/18 bg-[#09171E]/85 px-3.5 py-2 text-sm text-[#F4EFE3] placeholder:text-[#9AA2A3]/80 shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)] transition-colors focus:border-[#C9A96B]/70 focus:outline-none focus:ring-2 focus:ring-[#C9A96B]/30 disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'min-h-[96px] w-full rounded-xl border border-[#F4EFE3]/18 bg-[#09171E]/85 px-3.5 py-2.5 text-sm text-[#F4EFE3] placeholder:text-[#9AA2A3]/80 shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)] transition-colors focus:border-[#C9A96B]/70 focus:outline-none focus:ring-2 focus:ring-[#C9A96B]/30 disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  );
}

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      data-slot="label"
      className={cn(
        'block text-xs font-medium uppercase tracking-[0.12em] text-[#C8C2B4]',
        className
      )}
      style={{ fontFamily: 'var(--font-ui)' }}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      data-slot="select"
      className={cn(
        'min-h-[42px] w-full rounded-xl border border-[#F4EFE3]/18 bg-[#09171E]/90 px-3 py-2 text-sm text-[#F4EFE3] transition-colors focus:border-[#C9A96B]/70 focus:outline-none focus:ring-2 focus:ring-[#C9A96B]/30 disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
  {
    variants: {
      tone: {
        neutral: 'border-[#F4EFE3]/18 bg-[#F4EFE3]/8 text-[#C8C2B4]',
        gold: 'border-[#C9A96B]/40 bg-[#C9A96B]/15 text-[#EBE0A0]',
        success: 'border-[#6ED3A7]/35 bg-[#26805C]/20 text-[#6ED3A7]',
        info: 'border-[#7CC9E6]/35 bg-[#1F6C8C]/22 text-[#7CC9E6]',
        warning: 'border-[#F2C97D]/36 bg-[#BA862A]/20 text-[#F2C97D]',
        overdue: 'border-[#F5928C]/40 bg-[#B43A34]/22 text-[#F5928C]',
        blocked: 'border-[#FFAC6B]/45 bg-[#C4521C]/24 text-[#FFAC6B]',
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
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        'text-[11px] font-medium uppercase tracking-[0.18em] text-[#C9A96B]',
        className
      )}
      style={{ fontFamily: 'var(--font-wordmark)' }}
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
  eyebrow: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1
          className="mt-1 text-3xl font-medium tracking-[-0.015em] text-[#F4EFE3] sm:text-4xl"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-sm text-[#C8C2B4]">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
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
    <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-[#C9A96B]/25 bg-[#102A36]/40 px-6 py-12 text-center">
      {icon ? (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#C9A96B]/30 bg-[#133443]/70 text-[#C9A96B]">
          {icon}
        </div>
      ) : null}
      <h3
        className="text-2xl font-medium text-[#F4EFE3]"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-[#C8C2B4]">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
