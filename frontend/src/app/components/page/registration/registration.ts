import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from '@openng/optimus-ui/api';
import { timer } from 'rxjs';
import { AuthMsgType, WS_URLS } from '../../../interfaces/ws-message-types';
import { toToast, routerReplaceUrl } from '../../../utils/dry_funct';
import { WebsocketService } from '../../../services/websocket-service';
import {
  PasswordValidators,
  PASSWORD_MEDIUM_REGEX,
  PASSWORD_STRONG_REGEX,
} from '../../../utils/validators';
import { ButtonModule } from '@openng/optimus-ui/button';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputGroupModule } from '@openng/optimus-ui/inputgroup';
import { InputGroupAddonModule } from '@openng/optimus-ui/inputgroupaddon';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { MessageModule } from '@openng/optimus-ui/message';
import { PasswordModule } from '@openng/optimus-ui/password';
import { ProgressSpinnerModule } from '@openng/optimus-ui/progressspinner';
import { SelectModule } from '@openng/optimus-ui/select';
import { ToastModule } from '@openng/optimus-ui/toast';

@Component({
  selector: 'app-registration',
  imports: [
    ReactiveFormsModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    IftaLabelModule,
    SelectModule,
    ButtonModule,
    MessageModule,
    ToastModule,
    PasswordModule,
    ProgressSpinnerModule,
  ],
  templateUrl: './registration.html',
  styleUrl: './registration.scss',
  providers: [MessageService],
})
export class Registration implements OnInit {
  private fb = inject(FormBuilder);
  private messageService = inject(MessageService);
  private router = inject(Router);
  private ws = inject(WebsocketService);
  private destroyRef = inject(DestroyRef);

  is_submitting = signal<boolean>(false);
  is_loading = signal<boolean>(false);
  email_taken = signal<boolean>(false);
  // FORMS SECTION
  authRegForm = this.fb.group({
    first_name: ['', [Validators.required, Validators.pattern(/^[A-Za-z\s]+$/)]],
    last_name: ['', [Validators.required, Validators.pattern(/^[A-Za-z\s]+$/)]],
    email: ['', [Validators.required, Validators.email]],
    contact: ['', [Validators.required, Validators.pattern(/^[0-9]+$/), Validators.maxLength(11)]],
    role: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(8), PasswordValidators.strength()]],
    confirm_password: ['', [Validators.required, PasswordValidators.match('password')]],
  });

  readonly medium_regex = PASSWORD_MEDIUM_REGEX;
  readonly strong_regex = PASSWORD_STRONG_REGEX;
  private readonly name_fields = ['first_name', 'middle_name', 'last_name'] as const;
  readonly roles = [
    { label: 'Finance', value: 'finance' },
    { label: 'Dispatcher', value: 'dispatcher' },
    { label: 'Mechanic', value: 'mechanic' },
    { label: 'Driver', value: 'driver' },
    { label: 'Safety Officer', value: 'safety_officer' },
    { label: 'Operations Manager', value: 'operations_manager' },
  ];
  name_error(): string | null {
    for (const n of this.name_fields) {
      const c = this.authRegForm.get(n);
      if (!c?.touched) continue;
      if (c.hasError('required')) return 'All name fields are required.';
      if (c.hasError('pattern')) return 'Letters and spaces only.';
    }
    return null;
  }

  ngOnInit(): void {
    this.ws
      .open<AuthMsgType>(WS_URLS.auth)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) => {
        switch (data.type) {
          case 'init':
            //   this.m_ki.set(toKeyString(data.payload));
            break;
          case 'user_register':
            console.log(`event: ${data.type}`);
            this.is_loading.set(true);
            timer(1000)
              .pipe(takeUntilDestroyed(this.destroyRef))
              .subscribe(() => this.routeToLogin());
            break;
          case 'invalid_credentials':
            console.log(`event: ${data.type}`);
            this.is_loading.set(false);
            this.email_taken.set(true);
            this.authRegForm.controls.password.reset();
            this.authRegForm.controls.confirm_password.reset();
            break;
          case 'event_message':
            // console.log('got event_message reply:', data.message);
            console.log(`event: ${data.type}`);
            this.messageService.add(toToast(data.message));
            break;
          // TODO: handle the server's reply (success -> navigate to /login,
          // error -> this.is_submitting.set(false)) or the button stays locked.
        }
      });

    // re-run the match check whenever the password changes
    this.authRegForm.controls.password.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.authRegForm.controls.confirm_password.updateValueAndValidity());
    this.authRegForm.controls.email.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.email_taken.set(false));
  }

  ngOnDestroy(): void {
    this.ws.disconnect();
  }

  onFormSubmit(): void {
    if (this.authRegForm.invalid) {
      this.authRegForm.markAllAsTouched();
      return;
    }
    // if (this.is_submitting()) return;
    // this.is_submitting.set(true);
    this.is_loading.set(true);
    this.email_taken.set(false);
    const { confirm_password, first_name, last_name, ...raw } = this.authRegForm.getRawValue();
    const auth_payload = {
      ...raw,
      full_name: `${this.toTitleCase(last_name)}, ${this.toTitleCase(first_name)}`,
      email: raw.email?.trim(),
    };

    this.ws.protected_send(
      JSON.stringify({
        type: 'auth_register',
        payload: auth_payload,
      }),
    );
  }

  private toTitleCase(value: string | null | undefined): string {
    if (!value) return '';
    return value
      .trim()
      .split(/\s+/)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  }

  routeToLogin() {
    this.ws.disconnect();
    routerReplaceUrl(this.router, '/login');
  }
}
