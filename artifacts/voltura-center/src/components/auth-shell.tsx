import type { ReactNode } from 'react';

export function AuthWrap({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-foreground px-4 py-10">
      <div aria-hidden className="pointer-events-none absolute -top-40 start-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 end-0 h-80 w-80 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative z-10 flex w-full flex-col items-center">{children}</div>
    </div>
  );
}
