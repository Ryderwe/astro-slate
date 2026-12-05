import SakuraSVG from '@components/svg/SakuraSvg';
import { cn } from '@lib/utils';
import type { ReactNode } from 'react';

export default function Divider({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <div className={cn('section-divider my-4 flex items-center gap-4', className)}>
      <span className="section-divider-line h-px grow origin-right bg-linear-to-r from-transparent to-border" />
      {children ? (
        <h2 className="section-divider-title flex items-center gap-2.5 font-semibold text-foreground/80 text-xl tracking-wide">
          <SakuraSVG className="section-divider-bloom size-3.5 shrink-0 text-primary/75" />
          {children}
          <SakuraSVG className="section-divider-bloom size-3.5 shrink-0 text-primary/75" />
        </h2>
      ) : null}
      <span className="section-divider-line h-px grow origin-left bg-linear-to-l from-transparent to-border" />
    </div>
  );
}
