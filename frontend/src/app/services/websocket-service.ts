import { inject, Injectable, NgZone } from '@angular/core';
import { WebSocketClient } from '../../assets/wasm/wasm';
import { Observable, Subject } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class WebsocketService {
  private zone = inject(NgZone);
  private client?: WebSocketClient;
  private url?: string;
  private messages$ = new Subject<unknown>();
  private retries = 0;

  open<T>(url: string): Observable<T> {
    this.closeCurrent();
    this.url = url;
    const client = new WebSocketClient(
      url,
      (msg: unknown) => {
        this.retries = 0; // any message means the connection works
        this.zone.run(() => this.messages$.next(msg));
      },
      () => {
        if (this.client !== client) return; // deliberate close, don't reconnect
        this.client = undefined;
        queueMicrotask(() => client.free());
        if (this.url === url && !this.client) this.open(url);
      },
    );
    this.client = client;
    return this.messages$.asObservable() as Observable<T>;
  }

  disconnect(): void {
    this.url = undefined; // cancels any pending reconnect
    this.closeCurrent();
  }

  private closeCurrent(): void {
    const old = this.client;
    this.client = undefined; // cleared first so the on_close guard skips it
    old?.disconnect().finally(() => old.free());
  }

  // private scheduleReconnect(url: string): void {
  //   if (this.retries >= 5) return;
  //   const delay = Math.min(1000 * 2 ** this.retries++, 30000);
  //   setTimeout(() => {
  //     if (this.url === url && !this.client) this.open(url);
  //   }, delay);
  // }

  send(payload: string): void {
    this.client?.send(payload);
  }

  protected_send(payload: string): void {
    this.client?.protected_send(payload);
  }
}
