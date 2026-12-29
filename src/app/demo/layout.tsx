import React from 'react';
import { notFound } from 'next/navigation';
import { DemoShell } from '@/components/features/demo/demo-shell';
import { DemoWorkspaceProvider } from '@/components/features/demo/demo-context';

export const metadata = {
  title: 'Interactive Demo Preview',
  robots: { index: false, follow: false },
};

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NEXT_PUBLIC_DEMO_PREVIEW === 'false') {
    notFound();
  }
  return (
    <DemoWorkspaceProvider>
      <DemoShell>{children}</DemoShell>
    </DemoWorkspaceProvider>
  );
}
