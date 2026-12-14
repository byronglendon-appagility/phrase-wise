import type { ReactNode } from 'react';
import wordmarkUrl from '@brand/wordmark.svg';
import { brand } from '../lib/brand';

/** The active brand's wordmark. An <img>, so no markup from the asset is ever injected into the page. */
export default function BrandWordmark({ className }: { className?: string }): ReactNode {
  return <img src={wordmarkUrl} alt={brand.appName} className={className} />;
}
