import { Injectable, signal } from '@angular/core';
import { UserDetails } from '../interfaces/ws-message-types';

@Injectable({ providedIn: 'root' })
export class UserSession {
  user = signal<UserDetails | null>(null);
}
