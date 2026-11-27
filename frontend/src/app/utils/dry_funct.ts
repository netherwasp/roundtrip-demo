import { Router, NavigationExtras } from '@angular/router';
import { EventMessage } from '../interfaces/ws-message-types';

export function routerReplaceUrl(router: Router, url: string, extras?: NavigationExtras): void {
  router.navigate([url], { ...extras, replaceUrl: true });
}

export type EventSeverity = 'success' | 'info' | 'warning' | 'error';
const TOAST_MAP: Record<EventSeverity, { severity: string; summary: string }> = {
  success: { severity: 'success', summary: 'Success' },
  info: { severity: 'info', summary: 'Info' },
  warning: { severity: 'warn', summary: 'Warning' },
  error: { severity: 'error', summary: 'Error' },
};

export function toToast(m: EventMessage['message']) {
  const t = TOAST_MAP[m.severity] ?? TOAST_MAP.info;
  return { ...t, detail: m.detail };
}
