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

  open<T>(url: string): Observable<T> {
    const client = new WebSocketClient(
      url,
      (msg: unknown) => this.zone.run(() => this.messages$.next(msg)),
      () => this.reconnect_inactivity(url),
    );
    this.client = client;
    this.url = url;
    return this.messages$.asObservable() as Observable<T>;
  }

  disconnect(): void {
    const old = this.client;
    old?.disconnect().finally(() => old?.free());
    this.client = undefined;
    this.messages$.complete();
  }

  send(payload: string): void {
    this.client?.send(payload);
  }

  protected_send(payload: string): void {
    this.client?.protected_send(payload);
  }

  private reconnect_inactivity(url: string): void {
    this.disconnect();
    this.messages$ = new Subject<unknown>();
    this.open(url);
  }
}
