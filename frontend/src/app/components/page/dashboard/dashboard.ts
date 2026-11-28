import { Component, DestroyRef, inject, model, OnDestroy, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { MenuItem, MessageService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { CardModule } from '@openng/optimus-ui/card';
import { ChartModule } from '@openng/optimus-ui/chart';
import { DividerModule } from '@openng/optimus-ui/divider';
import { PanelMenuModule } from '@openng/optimus-ui/panelmenu';
import { TableModule } from '@openng/optimus-ui/table';
import { TagModule } from '@openng/optimus-ui/tag';
import { ToastModule } from '@openng/optimus-ui/toast';
import { UpperCasePipe } from '@angular/common';
import { AuthTokens, DashboardMsgType, WS_URLS } from '../../../interfaces/ws-message-types';
import { UserSession } from '../../../services/user-session';
import { WebsocketService } from '../../../services/websocket-service';
import { routerReplaceUrl } from '../../../utils/dry_funct';
import { ProgressBarModule } from '@openng/optimus-ui/progressbar';
import { TimelineModule } from '@openng/optimus-ui/timeline';

@Component({
  selector: 'app-dashboard',
  imports: [
    CardModule,
    ChartModule,
    TableModule,
    TagModule,
    PanelMenuModule,
    ButtonModule,
    DividerModule,
    ToastModule,
    UpperCasePipe,
    ProgressBarModule,
    TimelineModule,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
  providers: [MessageService],
})
export class Dashboard implements OnInit, OnDestroy {
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private ws = inject(WebsocketService);
  session = inject(UserSession);
  state = model<AuthTokens | undefined>();

  title = signal<string>('Gcash FMS Tracker Dashboard');
  sidebar_visible = signal<boolean>(false);
  sidebar_menu: MenuItem[] = [];

  ngOnInit(): void {
    this.ws
      .open<DashboardMsgType>(WS_URLS.dashboard)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) => {});
  }

  ngOnDestroy(): void {
    this.ws.disconnect();
  }

  logout(): void {
    routerReplaceUrl(this.router, '/login');
  }

  // imports: [..., ProgressBarModule, TimelineModule]

  readonly stats = [
    { label: 'Total Vehicles', value: '128', note: '+4 this month', icon: 'pi pi-truck' },
    { label: 'Active Trips', value: '42', note: '12 delayed', icon: 'pi pi-map' },
    { label: 'In Maintenance', value: '9', note: '3 overdue', icon: 'pi pi-wrench' },
    {
      label: 'Fuel Cost (MTD)',
      value: '₱482,300',
      note: '-3.2% vs last month',
      icon: 'pi pi-wallet',
    },
    { label: 'Drivers On Duty', value: '86', note: '14 off today', icon: 'pi pi-users' },
    {
      label: 'Open Incidents',
      value: '5',
      note: '2 high priority',
      icon: 'pi pi-exclamation-triangle',
    },
    { label: 'Avg Trip Time', value: '2h 14m', note: '-8 min vs last week', icon: 'pi pi-clock' },
    { label: 'Pending Requests', value: '17', note: '6 new today', icon: 'pi pi-inbox' },
  ];

  readonly fuelChartData = {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    datasets: [
      { label: 'Fuel (L)', data: [5200, 4800, 5600, 5100, 4900, 5300], tension: 0.4, fill: false },
      {
        label: 'Target (L)',
        data: [5000, 5000, 5000, 5000, 5000, 5000],
        borderDash: [6, 6],
        fill: false,
      },
    ],
  };

  readonly statusChartData = {
    labels: ['On Trip', 'Idle', 'Maintenance', 'Offline'],
    datasets: [{ data: [42, 61, 9, 16] }],
  };

  readonly lineOptions = {
    maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom' } },
  };

  readonly doughnutOptions = {
    maintainAspectRatio: false,
    cutout: '65%',
    plugins: { legend: { position: 'bottom' } },
  };

  readonly maintenance = [
    { vehicle: 'DEF 9012', task: 'Brake replacement', progress: 70 },
    { vehicle: 'MNO 2468', task: 'Oil change', progress: 100 },
    { vehicle: 'PQR 1357', task: 'Tire rotation', progress: 35 },
    { vehicle: 'STU 8642', task: 'Engine diagnostics', progress: 15 },
  ];

  readonly activity = [
    { time: '10:42 AM', title: 'Trip started', detail: 'ABC 1234 • Juan Dela Cruz' },
    { time: '10:15 AM', title: 'Maintenance completed', detail: 'MNO 2468 • Oil change' },
    { time: '09:50 AM', title: 'Incident reported', detail: 'GHI 3456 • Minor collision' },
    { time: '09:20 AM', title: 'New car request', detail: 'HR Department • Sedan' },
    { time: '08:45 AM', title: 'Fuel refill', detail: 'XYZ 5678 • 42 L' },
  ];

  readonly vehicles = [
    {
      plate: 'ABC 1234',
      driver: 'Juan Dela Cruz',
      status: 'On Trip',
      location: 'Pasig City',
      fuel: 64,
    },
    {
      plate: 'XYZ 5678',
      driver: 'Maria Santos',
      status: 'Idle',
      location: 'Makati City',
      fuel: 88,
    },
    {
      plate: 'DEF 9012',
      driver: 'Pedro Reyes',
      status: 'Maintenance',
      location: 'Depot A',
      fuel: 20,
    },
    {
      plate: 'GHI 3456',
      driver: 'Ana Lopez',
      status: 'On Trip',
      location: 'Quezon City',
      fuel: 47,
    },
    { plate: 'JKL 7890', driver: 'Mark Garcia', status: 'Idle', location: 'Taguig City', fuel: 95 },
    {
      plate: 'MNO 2468',
      driver: 'Liza Cruz',
      status: 'On Trip',
      location: 'Mandaluyong',
      fuel: 72,
    },
    {
      plate: 'PQR 1357',
      driver: 'Paolo Mendoza',
      status: 'Maintenance',
      location: 'Depot B',
      fuel: 33,
    },
  ];

  severity(status: string): 'success' | 'warn' | 'danger' | 'info' {
    switch (status) {
      case 'On Trip':
        return 'success';
      case 'Idle':
        return 'warn';
      case 'Maintenance':
        return 'danger';
      default:
        return 'info';
    }
  }
}
