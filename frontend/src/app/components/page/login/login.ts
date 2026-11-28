import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputGroupModule } from '@openng/optimus-ui/inputgroup';
import { InputGroupAddonModule } from '@openng/optimus-ui/inputgroupaddon';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { MessageModule } from '@openng/optimus-ui/message';
import { Password } from '@openng/optimus-ui/password';
import { ProgressSpinnerModule } from '@openng/optimus-ui/progressspinner';
import { ToastModule } from '@openng/optimus-ui/toast';
import { timer } from 'rxjs';
import { AuthMsgType, WS_URLS } from '../../../interfaces/ws-message-types';
import { routerReplaceUrl, toToast } from '../../../utils/dry_funct';
import { WebsocketService } from '../../../services/websocket-service';
import { UserSession } from '../../../services/user-session';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    IftaLabelModule,
    ButtonModule,
    ToastModule,
    MessageModule,
    ProgressSpinnerModule,
    Password,
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss',
  providers: [MessageService],
})
export class Login {
  private fb = inject(FormBuilder);
  private messageService = inject(MessageService);
  private router = inject(Router);
  private ws = inject(WebsocketService);
  private session = inject(UserSession);
  private destroyRef = inject(DestroyRef);

  is_submitting = signal<boolean>(false);
  is_loading = signal<boolean>(false);
  invalid_credentials = signal<boolean>(false);

  authLoginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  async ngOnInit() {
    this.authLoginForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.invalid_credentials()) this.invalid_credentials.set(false);
    });
    const auth$ = this.ws.open<AuthMsgType>(WS_URLS.auth);
    auth$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data) => {
      switch (data.type) {
        case 'init':
          //   this.m_ki.set(toKeyString(data.payload));
          break;
        case 'user_profile':
          // console.log(`got ${data.type} reply:`, JSON.stringify(data.payload));
          // add user session here to inject
          console.log(`event: ${data.type}`);
          this.session.user.set(data.payload);
          break;
        case 'user_login':
          console.log(`event: ${data.type}`);
          timer(1000).subscribe(() => {
            this.is_loading.set(false);
            routerReplaceUrl(this.router, '/dashboard', {
              state: data.payload,
            });
            this.ws.disconnect();
          });
          break;
        case 'invalid_credentials':
          console.log(`event: ${data.type}`);
          this.is_loading.set(false);
          break;
        case 'event_message':
          // // console.log('got event_message reply:', data.message);
          console.log(`event: ${data.type}`);
          this.messageService.add(toToast(data.message));
          break;
        default:
        // console.log('got default reply:', data);
      }
    });
  }

  ngOnDestroy(): void {
    this.ws.disconnect();
  }

  onFormSubmit(): void {
    this.invalid_credentials.set(false);
    if (this.authLoginForm.invalid) {
      this.authLoginForm.markAllAsTouched();
      return;
    }
    // if (this.is_submitting()) return;
    this.is_submitting.set(true);

    const { email, password } = this.authLoginForm.getRawValue();
    const auth_payload = { email: email?.trim(), password };
    this.ws.protected_send(JSON.stringify({ type: 'auth_login', payload: auth_payload }));
    this.is_loading.set(true);

    // timer(1000).subscribe(() => this.is_loading.set(false));

    // sample login test expected to happen
    // const sample_token = 'token_sample';
    // this.router.navigate(['/tracker'], {
    //   state: { token: sample_token },
    // });
  }
  private setInvalidCredentials(): void {
    for (const name of ['email', 'password'] as const) {
      const ctrl = this.authLoginForm.controls[name];
      ctrl.setErrors({ invalidCredentials: true });
      ctrl.markAsDirty();
      ctrl.markAsTouched();
    }
  }

  routeToRegister() {
    this.ws.disconnect();
    routerReplaceUrl(this.router, '/register');
  }
}
