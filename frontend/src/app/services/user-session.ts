import { Injectable, signal } from '@angular/core';

export interface UserDetails {
  contact_number: string;
  name: string;
  role: string;
  email: string;
}

@Injectable({ providedIn: 'root' })
export class UserSession {
  readonly user = signal<UserDetails | null>(null);
}
