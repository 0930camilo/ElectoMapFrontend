import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, PLATFORM_ID, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ApiErrorService } from './core/services/api-error.service';
import { AuthService } from './core/services/auth.service';
import { LoadingService } from './core/services/loading.service';
import { AuditEntry, Page } from './shared/interface/api.models';
import { ProfileUpdateRequest } from './module/auth/model/auth.model';
import { AuthApiService } from './module/auth/services/auth-api.service';
import { CabeceraService } from './module/cabeceras/services/cabecera.service';
import { DashboardService } from './module/dashboard/services/dashboard.service';
import { DashboardSummary } from './module/dashboard/model/dashboard.model';
import { Cabecera } from './module/cabeceras/model/cabecera.model';
import { ImportacionService } from './module/importaciones/services/importacion.service';
import { AuditoriaService } from './module/auditoria/services/auditoria.service';
import { LiderService } from './module/lideres/services/lider.service';
import { Leader } from './module/lideres/model/leader.model';
import { AssignmentHistory, OcrCensoResult, Voter } from './module/votantes/model/voter.model';
import { ImportValidation } from './module/importaciones/model/import.model';
import { VotanteService } from './module/votantes/services/votante.service';
import { CabecerasMapComponent } from './shared/components/cabeceras-map/cabeceras-map';
import { Evento, EventoEnvioResponse, EventoRequest } from './module/eventos/model/evento.model';
import { EventoService } from './module/eventos/services/evento.service';
import { ConfiguracionCorreo } from './module/eventos/model/configuracion-correo.model';
import { ConfiguracionCorreoService } from './module/eventos/services/configuracion-correo.service';
import { FraseLider, FraseLiderRequest } from './module/eventos/model/frase-lider.model';
import { FraseLiderService } from './module/eventos/services/frase-lider.service';
import { RedSocial, RedSocialRequest } from './module/redes-sociales/model/red-social.model';
import { RedSocialService } from './module/redes-sociales/services/red-social.service';
import { ChatWidgetComponent } from './shared/components/chat-widget/chat-widget';
import { CabecerasDatasetViewComponent } from './module/cabeceras/components/cabeceras-dataset-view/cabeceras-dataset-view';

type Section = 'dashboard' | 'cabeceras' | 'lideres' | 'votantes' | 'importaciones' | 'eventos' | 'frases' | 'redes-sociales' | 'auditoria' | 'cabeceras-historicas';
type Entity = 'cabecera' | 'lider' | 'votante' | 'evento' | 'frase' | 'red-social';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

@Component({
  selector: 'app-root',
  imports: [CommonModule, FormsModule, CabecerasMapComponent, ChatWidgetComponent, CabecerasDatasetViewComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly authApi = inject(AuthApiService);
  private readonly cabeceraApi = inject(CabeceraService);
  private readonly dashboardApi = inject(DashboardService);
  private readonly importApi = inject(ImportacionService);
  private readonly auditApi = inject(AuditoriaService);
  private readonly eventoApi = inject(EventoService);
  private readonly fraseApi = inject(FraseLiderService);
  private readonly redSocialApi = inject(RedSocialService);
  private readonly correoApi = inject(ConfiguracionCorreoService);
  private readonly liderApi = inject(LiderService);
  private readonly votanteApi = inject(VotanteService);
  private readonly apiErrors = inject(ApiErrorService);
  readonly auth = inject(AuthService);
  readonly loading = inject(LoadingService).isLoading;
  private readonly platformId = inject(PLATFORM_ID);
  private readonly cdr = inject(ChangeDetectorRef);
  private loadedDashboardFor: number | null = null;
  private installPrompt: BeforeInstallPromptEvent | null = null;
  shortcutDialogOpen = false;
  shortcutDialogTitle = '';
  shortcutDialogMessage = '';

  username = '';
  password = '';
  showPassword = false;
  recoveryMode = false;
  resetPasswordMode = false;
  recoveryEmail = '';
  recoverySubmitted = false;
  recoveryLoading = false;
  recoveryError = '';
  resetToken = '';
  resetPassword = '';
  confirmResetPassword = '';
  resetSubmitted = false;
  resetLoading = false;
  resetError = '';
  sidebarCollapsed = false;
  mobileMenuOpen = false;
  filtersExpanded = false;
  section: Section = 'dashboard';
  error = '';
  notice = '';
  modal: Entity | null = null;
  modalSaving = false;
  emailConfigurationOpen = false;
  emailConfigurationLoading = false;
  emailConfigurationSaving = false;
  emailConfigurationError = '';
  emailConfiguration: ConfiguracionCorreo | null = null;
  emailApplicationKey = '';
  eventSendTarget: Evento | null = null;
  eventRecipients: Leader[] = [];
  selectedEventLeaderIds: number[] = [];
  eventRecipientType: 'leaders' | 'voters' = 'leaders';
  eventDeliveryMethods: ('email' | 'sms')[] = ['email'];
  eventSending = false;
  profileModalOpen = false;
  profileLoading = false;
  profileError = '';
  profileForm: ProfileUpdateRequest = this.emptyProfileForm();
  editingId: number | null = null;
  form: Record<string, string> = {};
  page = 0;
  size = 10;
  totalPages = 0;
  totalElements = 0;
  dashboard: DashboardSummary | null = null;
  cabeceraLiderMapa: Cabecera[] = [];
  cabeceras: Cabecera[] = [];
  cabecerasMapa: Cabecera[] = [];
  lideresMapa: Leader[] = [];
  focusedCabeceraId: number | null = null;
  cabeceraCoordinates: [number, number] | null = null;
  cabeceraOptions: Cabecera[] = [];
  lideres: Leader[] = [];
  leaderOptions: Leader[] = [];
  votantes: Voter[] = [];
  auditoriaRows: AuditEntry[] = [];
  eventos: Evento[] = [];
  frases: FraseLider[] = [];
  redesSociales: RedSocial[] = [];
  cabeceraFilters: Record<string, string> = {};
  voterFilters: Record<string, string> = {};
  auditFilters: Record<string, string> = {};
  selectedFile: File | null = null;
  importLeaderId = '';
  importLeaderSearch = '';
  importResult: ImportValidation | null = null;
  selectedVoter: Voter | null = null;
  exportingVoters = false;
  voterHistory: AssignmentHistory[] | null = null;
  ocrImage: File | null = null;
  ocrResult: OcrCensoResult | null = null;
  ocrError = '';
  detailTitle = '';
  detailRecord: Record<string, string> | null = null;
  voterLookupDocument = '';
  profile: Leader | null = null;
  readonly voterStates = ['INTERESADO', 'PENDIENTE', 'CONFIRMADO', 'NO_INTERESADO', 'NO_CONTACTADO'];
  readonly documentTypes = ['CC', 'TI', 'CE', 'PASAPORTE', 'PEP', 'PPT', 'OTRO'];

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      window.addEventListener('beforeinstallprompt', (event: Event) => {
        event.preventDefault();
        this.installPrompt = event as BeforeInstallPromptEvent;
        this.cdr.markForCheck();
      });
      window.addEventListener('appinstalled', () => {
        this.installPrompt = null;
        this.shortcutDialogTitle = 'ElectoMap instalada';
        this.shortcutDialogMessage = 'Ya puedes abrir ElectoMap desde el acceso directo de tu dispositivo.';
        this.shortcutDialogOpen = true;
        this.cdr.markForCheck();
      });

      const location = new URL(window.location.href);
      const pathHasResetRoute = location.pathname.replace(/\/+$/, '').endsWith('/restablecer-contrasena');
      const token = location.searchParams.get('resetToken')
        ?? (pathHasResetRoute ? location.searchParams.get('token') : null);
      if (pathHasResetRoute || location.searchParams.has('resetPassword') || token) {
        this.resetPasswordMode = true;
        this.resetToken = token ?? '';
        if (!this.resetToken) this.resetError = 'El enlace no contiene un token válido. Solicita uno nuevo.';
      }
    }

    effect(() => {
      const user = this.auth.user();
      if (!user) {
        this.loadedDashboardFor = null;
      } else if (this.loadedDashboardFor !== user.id) {
        this.loadedDashboardFor = user.id;
        void this.loadSection('dashboard');
      }
    });
  }
  private async loadSelectionOptions(): Promise<void> {
    [this.cabeceraOptions, this.leaderOptions] = await Promise.all([
      this.loadAllCabeceras(),
      this.loadAllLideres(),
    ]);
  }
  private async loadAllCabeceras(): Promise<Cabecera[]> {
    return this.fetchAllCabeceras();
  }
  private async fetchAllCabeceras(filters: Record<string, string> = {}): Promise<Cabecera[]> {
    const first = await firstValueFrom(this.cabeceraApi.list(0, 100, filters));
    const items = [...(first.content ?? [])];
    for (let index = 1; index < (first.totalPages ?? 1); index++) {
      const next = await firstValueFrom(this.cabeceraApi.list(index, 100, filters));
      items.push(...(next.content ?? []));
    }
    return items;
  }
  private async loadAllLideres(): Promise<Leader[]> {
    const first = await firstValueFrom(this.liderApi.list(0, 100));
    const items = [...(first.content ?? [])];
    for (let index = 1; index < (first.totalPages ?? 1); index++) {
      const next = await firstValueFrom(this.liderApi.list(index, 100));
      items.push(...(next.content ?? []));
    }
    return items;
  }

  get isAdmin(): boolean { return this.auth.user()?.rol === 'ADMIN'; }
  get isLeader(): boolean { return this.auth.user()?.rol === 'LIDER'; }
  get activeLeaderOptions(): Leader[] {
    return this.leaderOptions.filter(leader => leader.estado === 'ACTIVO');
  }
  get eventEligibleLeaders(): Leader[] {
    return this.eventRecipients.filter(leader => this.isEventLeaderEligible(leader));
  }
  get eventRecipientLabel(): string {
    return this.eventRecipientType === 'voters' ? 'votantes de los líderes seleccionados' : 'líderes';
  }
  get eventDeliveryLabel(): string {
    return this.eventDeliveryMethods
      .map(method => method === 'email' ? 'correo' : 'SMS')
      .join(' y ');
  }
  get activeCabeceraOptions(): Cabecera[] {
    return this.cabeceraOptions.filter(cabecera => cabecera.estado === 'ACTIVA');
  }
  cabeceraOptionLabel(item: Cabecera): string {
    return `${item.nombre} · ${item.estado} (#${item.id})`;
  }
  leaderOptionLabel(item: Leader): string {
    return `${item.documento} · ${item.nombres} ${item.apellidos} (#${item.id})`;
  }
  importLeaderOptionLabel(item: Leader): string {
    return `${item.nombres} ${item.apellidos} · ${item.documento} · ${item.cabeceraNombre || 'Sin cabecera'} (${item.estado}) (#${item.id})`;
  }
  selectCabecera(search: string): void {
    const selected = this.cabeceraOptions.find(item =>
      this.cabeceraOptionLabel(item) === search
      && (this.editingId !== null || item.estado === 'ACTIVA'));
    this.form['cabeceraId'] = selected ? String(selected.id) : '';
  }
  selectLeader(search: string): void {
    const selected = this.activeLeaderOptions.find(item => this.leaderOptionLabel(item) === search);
    this.form['liderDocumento'] = selected?.documento ?? '';
  }
  selectImportLeader(search: string): void {
    const selected = this.activeLeaderOptions.find(item => this.importLeaderOptionLabel(item) === search);
    this.importLeaderId = selected ? String(selected.id) : '';
  }
  get displayName(): string { return this.auth.user()?.username ?? ''; }
  get roleLabel(): string { return this.isAdmin ? 'Administrador' : 'Líder'; }
  selectCabeceraPoint(coordinates: [number, number]): void {
    const latitude = Number(coordinates[0].toFixed(6));
    const longitude = Number(coordinates[1].toFixed(6));
    this.cabeceraCoordinates = [latitude, longitude];
    this.form['latitud'] = String(latitude);
    this.form['longitud'] = String(longitude);
  }
  focusCabeceraOnMap(cabecera: Cabecera): void {
    this.focusedCabeceraId = cabecera.id;
  }
  get sectionTitle(): string {
    return ({
      dashboard: 'Resumen general', cabeceras: 'Cabeceras',
      lideres: this.isLeader ? 'Mi perfil' : 'Líderes', votantes: 'Votantes',
      importaciones: 'Importar votantes', eventos: 'Eventos', frases: 'Frases para mensajes',
      'redes-sociales': 'Redes sociales', auditoria: 'Auditoría',
      'cabeceras-historicas': 'Resultados históricos',
    } satisfies Record<Section, string>)[this.section];
  }
  get sectionDescription(): string {
    return ({
      dashboard: this.isLeader
        ? 'Consulta la actividad de tu equipo y la ubicación de tu cabecera.'
        : 'Una vista rápida de la actividad y la estructura de tu campaña.',
      cabeceras: 'Organiza los equipos por territorio y administra sus ubicaciones.',
      lideres: this.isLeader
        ? 'Consulta tu perfil y la información de tu equipo.'
        : 'Administra los responsables y equipos de cada cabecera.',
      votantes: 'Consulta, registra y organiza a las personas de tu equipo.',
      importaciones: 'Carga registros en lote y revisa los resultados antes de guardarlos.',
      eventos: 'Programa actividades y comunica los detalles a tu equipo.',
      frases: 'Administra los mensajes que acompañan las invitaciones y dan la bienvenida a tu equipo.',
      'redes-sociales': 'Administra los perfiles sociales de tu organización y sus enlaces públicos.',
      auditoria: 'Revisa las acciones administrativas registradas en la plataforma.',
      'cabeceras-historicas': 'Explora resultados históricos y su distribución territorial.',
    } satisfies Record<Section, string>)[this.section];
  }
  toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  async createShortcut(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) return;

    if (!this.installPrompt) {
      this.shortcutDialogTitle = 'Crear acceso directo';
      this.shortcutDialogMessage = 'Abre el menú de tu navegador y selecciona «Instalar ElectoMap» o «Crear acceso directo». En móviles, usa «Añadir a pantalla de inicio» desde el menú Compartir.';
      this.shortcutDialogOpen = true;
      return;
    }

    const prompt = this.installPrompt;
    this.installPrompt = null;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') {
      this.shortcutDialogTitle = 'Instalando ElectoMap';
      this.shortcutDialogMessage = 'ElectoMap se agregó a tu dispositivo y estará disponible desde tu lista de aplicaciones.';
      this.shortcutDialogOpen = true;
    }
  }

  closeShortcutDialog(): void {
    this.shortcutDialogOpen = false;
  }

  async login(): Promise<void> {
    this.error = '';
    this.notice = '';
    if (!this.username.trim() || !this.password) {
      this.error = 'Ingresa tu usuario y contraseña.';
      return;
    }
    await this.run(async () => {
      const result = await firstValueFrom(this.authApi.login(this.username.trim(), this.password));
      this.auth.saveSession(result);
      this.password = '';
      this.section = 'dashboard';
    }, 'login');
  }

  openPasswordRecovery(): void {
    this.recoveryMode = true;
    this.recoverySubmitted = false;
    this.recoveryError = '';
  }

  closePasswordRecovery(): void {
    this.recoveryMode = false;
    this.recoveryError = '';
  }

  async requestPasswordRecovery(): Promise<void> {
    this.recoveryError = '';
    const email = this.recoveryEmail.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.recoveryError = 'Ingresa un correo electrónico válido.';
      return;
    }

    this.recoveryLoading = true;
    try {
      await firstValueFrom(this.authApi.requestPasswordRecovery(email));
      this.recoverySubmitted = true;
    } catch (cause) {
      this.recoveryError = this.errorMessage(cause, 'default');
    } finally {
      this.recoveryLoading = false;
      this.cdr.markForCheck();
    }
  }

  async submitPasswordReset(): Promise<void> {
    this.resetError = '';
    if (!this.resetToken) {
      this.resetError = 'El enlace no contiene un token válido. Solicita uno nuevo.';
      return;
    }
    if (this.resetPassword.length < 12 || this.resetPassword.length > 72) {
      this.resetError = 'La contraseña debe tener entre 12 y 72 caracteres.';
      return;
    }
    if (this.resetPassword !== this.confirmResetPassword) {
      this.resetError = 'Las contraseñas no coinciden.';
      return;
    }

    this.resetLoading = true;
    try {
      await firstValueFrom(this.authApi.resetPassword(this.resetToken, this.resetPassword));
      this.resetSubmitted = true;
      this.resetPassword = '';
      this.confirmResetPassword = '';
    } catch (cause) {
      this.resetError = this.errorMessage(cause, 'default');
    } finally {
      this.resetLoading = false;
      this.cdr.markForCheck();
    }
  }

  returnToLogin(): void {
    this.resetPasswordMode = false;
    this.resetToken = '';
    this.resetError = '';
    if (isPlatformBrowser(this.platformId)) window.history.replaceState({}, '', '/');
  }

  async openProfileEditor(): Promise<void> {
    this.clearMessage();
    this.profileError = '';
    const user = this.auth.user();
    if (!user) return;

    this.profileForm = { ...this.emptyProfileForm(), username: user.username };
    this.profileModalOpen = true;
    this.profileLoading = true;
    try {
      await this.run(async () => {
        const profile = await firstValueFrom(this.authApi.getProfile());
        this.profileForm = {
          nombres: profile.nombres ?? '',
          apellidos: profile.apellidos ?? '',
          username: profile.username || user.username,
          email: profile.email ?? '',
          telefono: profile.telefono ?? '',
          nuevaClave: '',
        };
      });
      this.profileError = this.error;
      this.error = '';
    } finally {
      this.profileLoading = false;
    }
  }

  closeProfileEditor(): void {
    this.profileModalOpen = false;
    this.profileLoading = false;
    this.profileError = '';
    this.profileForm = this.emptyProfileForm();
  }

  async saveProfile(): Promise<void> {
    const form = this.profileForm;
    this.profileError = '';
    const credentialChanged = !!form.nuevaClave || form.username.trim() !== this.auth.user()?.username;
    const username = form.username.trim();
    await this.run(async () => {
      const result = await firstValueFrom(this.authApi.updateProfile({
        ...form,
        nombres: form.nombres.trim(),
        apellidos: form.apellidos.trim(),
        username,
        email: form.email?.trim() || null,
        telefono: this.isLeader ? form.telefono?.trim() || null : null,
        nuevaClave: form.nuevaClave || null,
      }));
      this.closeProfileEditor();
      if (credentialChanged) {
        this.auth.clearSession();
        this.username = result.username;
        this.password = '';
        this.notice = 'Perfil actualizado. Inicia sesión nuevamente con tus nuevas credenciales.';
      } else {
        this.notice = 'Tu perfil se actualizó correctamente.';
      }
    });
    this.profileError = this.error;
  }

  logout(): void {
    this.auth.clearSession();
    this.clearMessage();
    this.section = 'dashboard';
    this.dashboard = null;
    this.profile = null;
    this.cabeceras = [];
    this.lideres = [];
    this.votantes = [];
  }

  dismissFeedback(): void {
    this.error = '';
    this.notice = '';
  }

  async navigate(section: Section): Promise<void> {
    if (!this.allowed(section)) return;
    this.section = section;
    this.mobileMenuOpen = false;
    this.filtersExpanded = false;
    this.page = 0;
    this.clearMessage();
    await this.loadSection(section);
  }

  toggleFilters(): void {
    this.filtersExpanded = !this.filtersExpanded;
  }

  async loadSection(section = this.section): Promise<void> {
    if (!this.auth.user()) return;
    await this.run(async () => {
      switch (section) {
        case 'dashboard':
          this.dashboard = await firstValueFrom(this.dashboardApi.getSummary(this.isAdmin ? 'ADMIN' : 'LIDER'));
          if (this.isLeader) {
            this.profile = await firstValueFrom(this.liderApi.getCurrent());
            const cabecera = await firstValueFrom(this.liderApi.getCurrentCabecera());
            this.cabeceraLiderMapa = [cabecera];
          }
          break;
        case 'cabeceras': await this.loadCabeceras(); break;
        case 'lideres':
          if (this.isLeader) this.profile = await firstValueFrom(this.liderApi.getCurrent());
          else await this.loadLideres();
          break;
        case 'votantes': await this.loadVotantes(); break;
        case 'eventos': await this.loadEventos(); break;
        case 'frases': await this.loadFrases(); break;
        case 'redes-sociales': await this.loadRedesSociales(); break;
        case 'auditoria': await this.loadAuditoria(); break;
        case 'importaciones':
          if (this.isAdmin) {
            this.leaderOptions = await this.loadAllLideres();
          }
          break;
        case 'cabeceras-historicas': break;
      }
    });
  }

  async changePage(delta: number): Promise<void> {
    const next = this.page + delta;
    if (next < 0 || next >= this.totalPages) return;
    this.page = next;
    await this.loadSection(this.section);
  }

  async changeSize(value: string): Promise<void> {
    this.size = Math.min(100, Math.max(1, Number(value) || 10));
    this.page = 0;
    await this.loadSection(this.section);
  }

  async applyVoterFilters(): Promise<void> {
    this.page = 0;
    await this.loadVotantes();
  }

  async applyCabeceraFilters(): Promise<void> {
    this.page = 0;
    await this.loadCabeceras();
  }

  async applyAuditFilters(): Promise<void> {
    this.page = 0;
    await this.loadAuditoria();
  }

  clearVoterFilters(): void {
    this.voterFilters = {};
    this.page = 0;
    void this.loadVotantes();
  }

  clearCabeceraFilters(): void {
    this.cabeceraFilters = {};
    this.page = 0;
    void this.loadCabeceras();
  }

  clearAuditFilters(): void {
    this.auditFilters = {};
    this.page = 0;
    void this.loadAuditoria();
  }

  openCreate(entity: Entity): void {
    this.modal = entity;
    this.editingId = null;
    this.form = this.initialForm(entity);
    if (entity === 'cabecera') this.cabeceraCoordinates = null;
    if (entity === 'votante') this.resetOcr();
    this.clearMessage();
    if (entity === 'lider') void this.run(async () => {
      this.cabeceraOptions = await this.loadAllCabeceras();
    });
    if (entity === 'votante' && this.isAdmin) void this.run(async () => {
      this.leaderOptions = await this.loadAllLideres();
    });
  }

  openEdit(entity: Entity, value: Cabecera | Leader | Voter | Evento | FraseLider | RedSocial): void {
    this.modal = entity;
    this.editingId = value.id;
    if (entity === 'cabecera') {
      const row = value as Cabecera;
      this.form = {
        nombre: row.nombre,
        descripcion: row.descripcion ?? '',
        zona: row.zona ?? '',
        latitud: row.latitud === null || row.latitud === undefined ? '' : String(row.latitud),
        longitud: row.longitud === null || row.longitud === undefined ? '' : String(row.longitud),
      };
      this.cabeceraCoordinates = this.validCoordinates(row.latitud, row.longitud);
    } else if (entity === 'lider') {
      const row = value as Leader;
      this.form = {
        nombres: row.nombres, apellidos: row.apellidos, documento: row.documento,
        telefono: row.telefono ?? '', email: row.email ?? '', nuevaClave: '',
        cabeceraId: String(row.cabeceraId), cabeceraSearch: '',
      };
      void this.run(async () => {
        this.cabeceraOptions = await this.loadAllCabeceras();
          const selected = this.cabeceraOptions.find(item => String(item.id) === this.form['cabeceraId']);
          this.form['cabeceraSearch'] = selected ? this.cabeceraOptionLabel(selected) : '';
        });
    } else if (entity === 'votante') {
      const row = value as Voter;
      this.resetOcr();
      this.form = {
        tipoDocumento: row.tipoDocumento, numeroDocumento: row.numeroDocumento,
        nombres: row.nombres, apellidos: row.apellidos, telefono: row.telefono ?? '',
        departamentoVotacion: row.departamentoVotacion ?? '',
        municipioVotacion: row.municipioVotacion ?? '',
        puestoVotacion: row.puestoVotacion ?? '',
        direccion: row.direccion ?? '', barrio: row.barrio ?? '',
        mesaVotacion: row.mesaVotacion, estado: row.estado, observaciones: row.observaciones ?? '',
      };
    } else if (entity === 'evento') {
      const row = value as Evento;
      this.form = {
        titulo: row.titulo,
        tipo: row.tipo,
        descripcion: row.descripcion ?? '',
        fechaHora: this.toDateTimeLocal(row.fechaHora),
        lugar: row.lugar,
      };
    } else if (entity === 'frase') {
      const row = value as FraseLider;
      this.form = {
        texto: row.texto,
        activa: String(row.activa),
        predeterminada: String(row.predeterminada),
      };
    } else {
      const row = value as RedSocial;
      this.form = {
        nombre: row.nombre,
        enlace: row.enlace,
        activa: String(row.activa),
      };
    }
  }

  closeModal(): void {
    if (this.modalSaving) return;
    this.modal = null;
    this.editingId = null;
    this.resetOcr();
  }

  selectOcrImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const image = input.files?.[0] ?? null;
    this.ocrError = '';
    this.ocrResult = null;
    if (!image) {
      this.ocrImage = null;
      return;
    }
    if (!['image/png', 'image/jpeg'].includes(image.type)) {
      this.ocrImage = null;
      input.value = '';
      this.ocrError = 'Selecciona una imagen PNG o JPEG.';
      return;
    }
    if (image.size > 5 * 1024 * 1024) {
      this.ocrImage = null;
      input.value = '';
      this.ocrError = 'La imagen no puede superar los 5 MB.';
      return;
    }
    this.ocrImage = image;
  }

  async recognizeCensusImage(): Promise<void> {
    if (!this.ocrImage) {
      this.ocrError = 'Selecciona primero una captura PNG o JPEG.';
      return;
    }
    this.ocrError = '';
    await this.run(async () => {
      this.ocrResult = await firstValueFrom(this.votanteApi.recognizeCensus(this.ocrImage!));
      this.form = {
        ...this.form,
        numeroDocumento: this.ocrResult.numeroDocumento || this.form['numeroDocumento'],
        departamentoVotacion: this.ocrResult.departamentoVotacion || this.form['departamentoVotacion'],
        municipioVotacion: this.ocrResult.municipioVotacion || this.form['municipioVotacion'],
        puestoVotacion: this.ocrResult.puestoVotacion || this.form['puestoVotacion'],
        direccion: this.ocrResult.direccion || this.form['direccion'],
        mesaVotacion: this.ocrResult.mesaVotacion || this.form['mesaVotacion'],
      };
    });
    this.ocrError = this.error;
    this.error = '';
  }

  private resetOcr(): void {
    this.ocrImage = null;
    this.ocrResult = null;
    this.ocrError = '';
  }

  async saveEntity(): Promise<void> {
    if (!this.modal) return;
    this.clearMessage();
    const entity = this.modal;
    const id = this.editingId ?? undefined;
    const value = { ...this.form };
    if (entity === 'cabecera') {
      const latitude = Number(value['latitud']);
      const longitude = Number(value['longitud']);
      if (!value['latitud'] || !value['longitud']
        || !Number.isFinite(latitude) || latitude < -90 || latitude > 90
        || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        this.error = 'Selecciona un punto válido en el mapa para definir la latitud y longitud.';
        return;
      }
      value['latitud'] = String(latitude);
      value['longitud'] = String(longitude);
    }
    if (entity === 'lider' && !value['cabeceraId']) {
      this.error = 'Busca y selecciona una cabecera válida.';
      return;
    }
    if (entity === 'votante' && !id && this.isAdmin && !value['liderDocumento']) {
      this.error = 'Busca y selecciona un líder activo.';
      return;
    }
    if (entity === 'lider' && !id && value['password'].length < 12) {
      this.error = 'La contraseña debe tener entre 12 y 72 caracteres.';
      return;
    }
    if (entity === 'lider' && id && value['nuevaClave'] && (value['nuevaClave'].length < 12 || value['nuevaClave'].length > 72)) {
      this.error = 'La nueva contraseña debe tener entre 12 y 72 caracteres.';
      return;
    }
    if (entity === 'red-social' && !/^https?:\/\/.+/i.test(value['enlace'].trim())) {
      this.error = 'El enlace debe comenzar con http:// o https://.';
      return;
    }
    this.modalSaving = true;
    try {
      await this.run(async () => {
        switch (entity) {
        case 'cabecera':
          await firstValueFrom(this.cabeceraApi.save({
            ...value,
            latitud: Number(value['latitud']),
            longitud: Number(value['longitud']),
          }, id));
          await this.loadCabeceras();
          break;
        case 'lider': {
          const body = id
            ? {
                nombres: value['nombres'],
                apellidos: value['apellidos'],
                documento: value['documento'],
                telefono: value['telefono'],
                email: value['email'],
                ...(value['nuevaClave'] ? { nuevaClave: value['nuevaClave'] } : {}),
                cabeceraId: Number(value['cabeceraId']),
              }
            : {
                nombres: value['nombres'],
                apellidos: value['apellidos'],
                documento: value['documento'],
                telefono: value['telefono'],
                email: value['email'],
                username: value['username'],
                password: value['password'],
                cabeceraId: Number(value['cabeceraId']),
              };
          await firstValueFrom(this.liderApi.save(body, id));
          await this.loadLideres();
          break;
        }
        case 'votante':
          if (!id && this.isAdmin) {
            const { liderDocumento, ...votante } = value;
            delete votante['liderSearch'];
            await firstValueFrom(this.votanteApi.saveForLeader(liderDocumento, votante));
          } else {
            await firstValueFrom(this.votanteApi.save(value, id));
          }
          await this.loadVotantes();
          break;
        case 'evento': {
          const eventRequest: EventoRequest = {
            titulo: value['titulo'].trim(),
            tipo: value['tipo'].trim(),
            descripcion: value['descripcion'].trim(),
            fechaHora: value['fechaHora'],
            lugar: value['lugar'].trim(),
          };
          if (id) {
            await firstValueFrom(this.eventoApi.update(id, eventRequest));
          } else {
            await firstValueFrom(this.eventoApi.create(eventRequest));
            this.page = 0;
          }
          await this.loadEventos();
          break;
        }
        case 'frase': {
          const fraseRequest: FraseLiderRequest = {
            texto: value['texto'].trim(),
            activa: value['activa'] === 'true',
            predeterminada: value['predeterminada'] === 'true',
          };
          if (id) {
            await firstValueFrom(this.fraseApi.update(id, fraseRequest));
          } else {
            await firstValueFrom(this.fraseApi.create(fraseRequest));
            this.page = 0;
          }
          await this.loadFrases();
          break;
        }
        case 'red-social': {
          const redSocialRequest: RedSocialRequest = {
            nombre: value['nombre'].trim(),
            enlace: value['enlace'].trim(),
            activa: value['activa'] === 'true',
          };
          if (id) {
            await firstValueFrom(this.redSocialApi.update(id, redSocialRequest));
          } else {
            await firstValueFrom(this.redSocialApi.create(redSocialRequest));
            this.page = 0;
          }
          await this.loadRedesSociales();
          break;
        }
        }
        this.modal = null;
        this.notice = entity === 'evento' || entity === 'frase' || entity === 'red-social'
          ? id
            ? entity === 'evento' ? 'El evento se actualizó correctamente.'
              : entity === 'frase' ? 'La frase se actualizó correctamente.' : 'La red social se actualizó correctamente.'
            : entity === 'evento' ? 'El evento se creó correctamente.'
              : entity === 'frase' ? 'La frase se creó correctamente.' : 'La red social se creó correctamente.'
          : id ? 'Cambios guardados correctamente.' : 'Registro creado correctamente.';
      });
    } finally {
      this.modalSaving = false;
    }
  }

  async toggleCabecera(row: Cabecera): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.cabeceraApi.setState(row.id, row.estado === 'ACTIVA' ? 'INACTIVA' : 'ACTIVA'));
      await this.loadCabeceras();
      this.notice = 'Estado actualizado.';
    });
  }

  async showCabecera(row: Cabecera): Promise<void> {
    await this.run(async () => {
      const item = await firstValueFrom(this.cabeceraApi.get(row.id));
      this.detailTitle = item.nombre;
      this.detailRecord = {
        ID: String(item.id), Nombre: item.nombre, Descripción: item.descripcion || '—',
        Zona: item.zona || '—', Estado: item.estado,
        Administrador: item.administradorUsername || '—',
        Líderes: String(item.lideresAsignados ?? 0), Votantes: String(item.cantidadVotantes ?? 0),
      };
    });
  }

  async toggleLeader(row: Leader): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.liderApi.setState(row.id, row.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO'));
      await this.loadLideres();
      this.notice = 'Estado actualizado.';
    });
  }

  async showLeader(row: Leader): Promise<void> {
    await this.run(async () => {
      const item = await firstValueFrom(this.liderApi.get(row.id));
      this.detailTitle = `${item.nombres} ${item.apellidos}`;
      this.detailRecord = {
        ID: String(item.id), Usuario: item.username, Documento: item.documento,
        Teléfono: item.telefono || '—', Email: item.email || '—',
        Cabecera: item.cabeceraNombre || '—', Estado: item.estado,
      };
    });
  }

  async setVoterState(row: Voter, estado: string): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.votanteApi.setState(row.id, estado));
      await this.loadVotantes();
      this.notice = 'Estado del votante actualizado.';
    });
  }

  async showVoter(row: Voter): Promise<void> {
    await this.run(async () => {
      this.selectedVoter = await firstValueFrom(this.votanteApi.get(row.id));
      this.voterHistory = null;
      this.modal = null;
    });
  }

  async lookupVoter(): Promise<void> {
    if (!this.voterLookupDocument.trim()) return;
    await this.run(async () => {
      this.selectedVoter = await firstValueFrom(this.votanteApi.getByDocument(this.voterLookupDocument.trim()));
      this.voterHistory = null;
    });
  }

  async loadHistory(row: Voter): Promise<void> {
    await this.run(async () => {
      this.selectedVoter = row;
      this.voterHistory = await firstValueFrom(this.votanteApi.getAssignmentHistory(row.id));
    });
  }

  async exportVotersByCabecera(): Promise<void> {
    if (!this.isAdmin || this.exportingVoters || !isPlatformBrowser(this.platformId)) return;
    this.exportingVoters = true;
    await this.run(async () => {
      const blob = await firstValueFrom(this.votanteApi.exportByCabecera());
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'votantes_por_cabecera.xlsx';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      this.notice = 'El archivo de votantes por cabecera se descargó correctamente.';
    });
    this.exportingVoters = false;
  }

  async assignLeader(row: Voter): Promise<void> {
    const documento = window.prompt('Documento de identidad del líder al que se asignará este votante:')?.trim();
    if (!documento) return;
    const motivo = window.prompt('Motivo de la reasignación:')?.trim() ?? '';
    if (!motivo) {
      this.error = 'Debes indicar el motivo de la reasignación.';
      return;
    }
    await this.run(async () => {
      await firstValueFrom(this.votanteApi.assignLeader(row.id, documento, motivo));
      await this.loadVotantes();
      this.notice = 'Votante reasignado correctamente.';
    });
  }

  async deleteVoter(row: Voter): Promise<void> {
    if (!isPlatformBrowser(this.platformId) || !window.confirm(`¿Eliminar lógicamente a ${row.nombres} ${row.apellidos}?`)) return;
    await this.run(async () => {
      await firstValueFrom(this.votanteApi.delete(row.id));
      await this.loadVotantes();
      this.notice = 'Votante eliminado de las consultas normales.';
    });
  }

  async deleteEvent(row: Evento): Promise<void> {
    if (!isPlatformBrowser(this.platformId) || !window.confirm(`¿Eliminar el evento "${row.titulo}"?`)) return;
    await this.run(async () => {
      await firstValueFrom(this.eventoApi.delete(row.id));
      await this.loadEventos();
      if (!this.eventos.length && this.page > 0) {
        this.page -= 1;
        await this.loadEventos();
      }
      this.notice = 'El evento se eliminó correctamente.';
    });
  }

  openCreatePhrase(): void {
    this.openCreate('frase');
  }

  setPhraseActive(active: boolean): void {
    this.form['activa'] = active ? 'true' : 'false';
    if (!active) this.form['predeterminada'] = 'false';
  }

  setPhraseDefault(isDefault: boolean): void {
    this.form['predeterminada'] = isDefault ? 'true' : 'false';
    if (isDefault) this.form['activa'] = 'true';
  }

  async deletePhrase(row: FraseLider): Promise<void> {
    if (!isPlatformBrowser(this.platformId) || !window.confirm(`¿Eliminar la frase "${row.texto}"?`)) return;
    await this.run(async () => {
      await firstValueFrom(this.fraseApi.delete(row.id));
      await this.loadFrases();
      if (!this.frases.length && this.page > 0) {
        this.page -= 1;
        await this.loadFrases();
      }
      this.notice = 'La frase se eliminó correctamente.';
    });
  }

  openCreateSocialNetwork(): void {
    this.openCreate('red-social');
  }

  async deleteSocialNetwork(row: RedSocial): Promise<void> {
    if (!isPlatformBrowser(this.platformId) || !window.confirm(`¿Eliminar la red social "${row.nombre}"?`)) return;
    await this.run(async () => {
      await firstValueFrom(this.redSocialApi.delete(row.id));
      await this.loadRedesSociales();
      if (!this.redesSociales.length && this.page > 0) {
        this.page -= 1;
        await this.loadRedesSociales();
      }
      this.notice = 'La red social se eliminó correctamente.';
    });
  }

  async openEventSend(row: Evento): Promise<void> {
    this.clearMessage();
    this.eventSendTarget = row;
    this.eventRecipients = [];
    this.selectedEventLeaderIds = [];
    this.eventRecipientType = 'leaders';
    this.eventDeliveryMethods = ['email'];
    await this.run(async () => {
      this.eventRecipients = await this.loadAllLideres();
    });
  }

  closeEventSend(): void {
    if (this.eventSending) return;
    this.eventSendTarget = null;
    this.eventRecipients = [];
    this.selectedEventLeaderIds = [];
    this.eventRecipientType = 'leaders';
    this.eventDeliveryMethods = ['email'];
  }

  toggleEventRecipientType(type: 'leaders' | 'voters'): void {
    this.eventRecipientType = type;
    this.eventDeliveryMethods = type === 'voters' ? ['sms'] : ['email'];
    this.selectedEventLeaderIds = this.selectedEventLeaderIds
      .filter(id => this.eventEligibleLeaders.some(leader => leader.id === id));
  }

  toggleEventDeliveryMethod(method: 'email' | 'sms', event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (this.eventRecipientType === 'voters' && method === 'email') {
      target.checked = false;
      this.error = 'El envío a votantes está disponible por SMS.';
      return;
    }
    const methods = new Set(this.eventDeliveryMethods);
    if (target.checked) {
      methods.add(method);
    } else {
      methods.delete(method);
    }
    if (!methods.size) {
      target.checked = true;
      this.error = 'Selecciona al menos un método de envío.';
      return;
    }
    this.eventDeliveryMethods = [...methods];
    this.selectedEventLeaderIds = this.selectedEventLeaderIds
      .filter(id => this.eventEligibleLeaders.some(leader => leader.id === id));
  }

  toggleEventLeader(id: number, event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    this.selectedEventLeaderIds = target.checked
      ? [...new Set([...this.selectedEventLeaderIds, id])]
      : this.selectedEventLeaderIds.filter(selectedId => selectedId !== id);
  }

  selectAllEventLeaders(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    this.selectedEventLeaderIds = target.checked
      ? this.eventEligibleLeaders.map(leader => leader.id)
      : [];
  }

  isEventLeaderEligible(leader: Leader): boolean {
    if (leader.estado !== 'ACTIVO' || !this.eventDeliveryMethods.length) return false;
    if (this.eventRecipientType === 'voters') return this.eventDeliveryMethods.includes('sms');
    return (!this.eventDeliveryMethods.includes('email') || !!leader.email?.trim())
      && (!this.eventDeliveryMethods.includes('sms') || !!leader.telefono?.trim());
  }

  async sendEventInvitations(): Promise<void> {
    if (!this.eventSendTarget || this.eventSending) return;
    if (!this.selectedEventLeaderIds.length) {
      this.error = 'Selecciona al menos un líder activo con los datos requeridos para los métodos elegidos.';
      return;
    }
    if (!this.eventDeliveryMethods.length) {
      this.error = 'Selecciona al menos un método de envío.';
      return;
    }
    this.eventSending = true;
    this.clearMessage();
    try {
      const eventId = this.eventSendTarget.id;
      const leaderIds = [...this.selectedEventLeaderIds];
      if (this.eventRecipientType === 'voters') {
        const result = await firstValueFrom(this.eventoApi.sendSmsToVoters(eventId, leaderIds));
        this.notice = this.eventVoterSmsSummary(result);
        this.eventSending = false;
        this.closeEventSend();
        return;
      }

      const methods = [...this.eventDeliveryMethods];
      const results = await Promise.allSettled(methods.map(method => firstValueFrom(
        method === 'email'
          ? this.eventoApi.sendToLeaders(eventId, leaderIds)
          : this.eventoApi.sendSmsToLeaders(eventId, leaderIds),
      )));
      const successes: string[] = [];
      const failures: string[] = [];
      results.forEach((result, index) => {
        const method = methods[index];
        const methodName = method === 'email' ? 'Correo' : 'SMS';
        if (result.status === 'fulfilled') {
          successes.push(this.eventSendSummary(methodName, result.value));
        } else {
          failures.push(`${methodName}: ${this.errorMessage(result.reason, 'default')}`);
        }
      });
      this.notice = successes.join(' ');
      this.error = failures.join(' ');
      if (!failures.length) this.closeEventSend();
    } catch (cause) {
      this.error = this.errorMessage(cause, 'default');
    } finally {
      this.eventSending = false;
      this.cdr.markForCheck();
    }
  }

  async openEmailConfiguration(): Promise<void> {
    this.clearMessage();
    this.emailConfigurationOpen = true;
    this.emailConfigurationLoading = true;
    this.emailConfigurationError = '';
    this.emailConfiguration = null;
    this.emailApplicationKey = '';
    try {
      this.emailConfiguration = await firstValueFrom(this.correoApi.get());
    } catch (cause) {
      this.emailConfigurationError = this.errorMessage(cause, 'default');
    } finally {
      this.emailConfigurationLoading = false;
      this.cdr.markForCheck();
    }
  }

  closeEmailConfiguration(): void {
    if (this.emailConfigurationSaving) return;
    this.emailConfigurationOpen = false;
    this.emailConfigurationError = '';
    this.emailApplicationKey = '';
  }

  async saveEmailConfiguration(): Promise<void> {
    const claveAplicacion = this.emailApplicationKey.replace(/\s/g, '');
    if (!claveAplicacion) {
      this.emailConfigurationError = 'Ingresa la clave de aplicación de Gmail.';
      return;
    }
    this.emailConfigurationSaving = true;
    this.emailConfigurationError = '';
    try {
      const request = { claveAplicacion };
      this.emailConfiguration = await firstValueFrom(
        this.emailConfiguration?.configurado
          ? this.correoApi.updateApplicationKey(request)
          : this.correoApi.save(request),
      );
      this.emailApplicationKey = '';
      this.emailConfigurationOpen = false;
      this.notice = 'La configuración de correo se guardó correctamente.';
    } catch (cause) {
      this.emailConfigurationError = this.errorMessage(cause, 'default');
    } finally {
      this.emailConfigurationSaving = false;
      this.cdr.markForCheck();
    }
  }

  private eventSendSummary(method: string, result: EventoEnvioResponse): string {
    const failedIds = result.lideresFallidos ?? [];
    const failedNames = failedIds
      .map(id => this.eventRecipients.find(leader => leader.id === id))
      .filter((leader): leader is Leader => !!leader)
      .map(leader => `${leader.nombres} ${leader.apellidos}`);
    const summary = `${method}: enviados ${result.enviados} de ${result.lideresSeleccionados}.`;
    return failedNames.length
      ? `${summary} No se pudieron enviar a: ${failedNames.join(', ')}.`
      : summary;
  }

  private eventVoterSmsSummary(result: unknown): string {
    if (result && typeof result === 'object' && !Array.isArray(result)) {
      const entries = Object.entries(result);
      if (entries.length) {
        return `Resultado SMS a votantes: ${entries
          .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : String(value)}`)
          .join(' · ')}.`;
      }
    }
    if (result !== null && result !== undefined) {
      return `Resultado SMS a votantes: ${JSON.stringify(result)}.`;
    }
    return 'El servidor aceptó el envío SMS a votantes sin devolver un resumen.';
  }

  selectFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.selectedFile = file;
    this.importResult = null;
    this.error = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      this.selectedFile = null;
      this.error = 'El archivo supera el máximo permitido de 5 MB.';
    } else if (!/\.(csv|xlsx)$/i.test(file.name)) {
      this.selectedFile = null;
      this.error = 'Selecciona un archivo CSV o XLSX.';
    }
  }

  async validateImport(): Promise<void> {
    if (!this.selectedFile) { this.error = 'Selecciona primero un archivo CSV o XLSX.'; return; }
    if (this.isAdmin && !this.importLeaderId) {
      this.error = 'Busca y selecciona un líder activo antes de validar el archivo.';
      return;
    }
    await this.run(async () => {
      const liderId = this.isAdmin ? Number(this.importLeaderId) : undefined;
      this.importResult = await firstValueFrom(this.importApi.validate(this.selectedFile!, liderId));
    });
  }

  async downloadImportTemplate(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) return;
    await this.run(async () => {
      const blob = await firstValueFrom(this.importApi.downloadTemplate());
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'plantilla_votantes.xlsx';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    });
  }

  async executeImport(): Promise<void> {
    if (!this.selectedFile) {
      this.error = 'Selecciona primero el archivo de votantes.';
      return;
    }
    if (this.isAdmin && !this.importLeaderId) {
      this.error = 'Busca y selecciona un líder activo de las sugerencias.';
      return;
    }
    await this.run(async () => {
      const liderId = this.isAdmin ? Number(this.importLeaderId) : undefined;
      this.importResult = await firstValueFrom(this.importApi.execute(this.selectedFile!, liderId));
      this.notice = 'Importación procesada.';
      await this.loadVotantes();
    });
  }

  async downloadErrorReport(): Promise<void> {
    if (!this.selectedFile || !this.importResult || !isPlatformBrowser(this.platformId)) {
      this.error = 'Valida el archivo antes de descargar el reporte de errores.';
      return;
    }
    await this.run(async () => {
      const liderId = this.isAdmin ? Number(this.importLeaderId) : undefined;
      const blob = await firstValueFrom(this.importApi.downloadErrorReport(this.selectedFile!, liderId));
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'errores-importacion.csv';
      anchor.click();
      URL.revokeObjectURL(url);
    });
  }

  getValue(row: Record<string, unknown>, ...keys: string[]): string {
    for (const key of keys) if (row[key] !== undefined && row[key] !== null) return String(row[key]);
    return '';
  }

  private async loadCabeceras(): Promise<void> {
    const filters = this.cleanFilters(this.cabeceraFilters);
    const [result, mapRows, mapLeaders] = await Promise.all([
      firstValueFrom(this.cabeceraApi.list(this.page, this.size, filters)),
      this.fetchAllCabeceras(filters),
      this.loadAllLideres(),
    ]);
    this.setPage(result);
    this.cabeceras = result.content ?? [];
    this.cabecerasMapa = mapRows;
    this.lideresMapa = mapLeaders;
  }
  private async loadLideres(): Promise<void> {
    const result = await firstValueFrom(this.liderApi.list(this.page, this.size));
    this.setPage(result);
    this.lideres = result.content ?? [];
  }
  private async loadVotantes(): Promise<void> {
    const result = await firstValueFrom(this.votanteApi.list(this.page, this.size, this.cleanFilters(this.voterFilters)));
    this.setPage(result);
    this.votantes = result.content ?? [];
  }
  private async loadAuditoria(): Promise<void> {
    const result = await firstValueFrom(this.auditApi.list(this.page, this.size, this.cleanFilters(this.auditFilters)));
    this.setPage(result);
    this.auditoriaRows = result.content ?? [];
  }
  private async loadEventos(): Promise<void> {
    const result = await firstValueFrom(this.eventoApi.list(this.page, this.size));
    this.setPage(result);
    this.eventos = result.content ?? [];
  }
  private async loadFrases(): Promise<void> {
    const result = await firstValueFrom(this.fraseApi.list(this.page, this.size));
    this.setPage(result);
    this.frases = result.content ?? [];
  }
  private async loadRedesSociales(): Promise<void> {
    const result = await firstValueFrom(this.redSocialApi.list(this.page, this.size));
    this.setPage(result);
    this.redesSociales = result.content ?? [];
  }
  private setPage<T>(result: Page<T>): void {
    this.page = result.page ?? 0;
    this.size = result.size ?? this.size;
    this.totalPages = result.totalPages ?? 0;
    this.totalElements = result.totalElements ?? 0;
  }
  private cleanFilters(filters: Record<string, string>): Record<string, string> {
    return Object.fromEntries(Object.entries(filters).filter(([, value]) => value.trim()));
  }
  private initialForm(entity: Entity): Record<string, string> {
    switch (entity) {
      case 'cabecera': return { nombre: '', descripcion: '', zona: '', latitud: '', longitud: '' };
      case 'lider': return { nombres: '', apellidos: '', documento: '', telefono: '', email: '', username: '', password: '', cabeceraId: '', cabeceraSearch: '' };
      case 'votante': return { tipoDocumento: 'CC', numeroDocumento: '', nombres: '', apellidos: '', telefono: '', departamentoVotacion: '', municipioVotacion: '', puestoVotacion: '', direccion: '', barrio: '', mesaVotacion: '', estado: 'PENDIENTE', observaciones: '', ...(this.isAdmin ? { liderDocumento: '', liderSearch: '' } : {}) };
      case 'evento': return { titulo: '', tipo: '', descripcion: '', fechaHora: '', lugar: '' };
      case 'frase': return { texto: '', activa: 'true', predeterminada: 'false' };
      case 'red-social': return { nombre: '', enlace: '', activa: 'true' };
    }
  }
  private toDateTimeLocal(value: string): string {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '';
    const twoDigits = (part: number): string => String(part).padStart(2, '0');
    return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`
      + `T${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
  }
  private validCoordinates(latitude?: number | null, longitude?: number | null): [number, number] | null {
    if (typeof latitude !== 'number' || typeof longitude !== 'number'
      || !Number.isFinite(latitude) || !Number.isFinite(longitude)
      || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
    return [latitude, longitude];
  }
  private emptyProfileForm(): ProfileUpdateRequest {
    return {
      nombres: '',
      apellidos: '',
      username: '',
      email: '',
      telefono: '',
      nuevaClave: '',
    };
  }
  private allowed(section: Section): boolean {
    return this.isAdmin || (this.isLeader && ['dashboard', 'lideres', 'votantes', 'importaciones'].includes(section));
  }
  private clearMessage(): void { this.error = ''; this.notice = ''; }
  private async run(operation: () => Promise<void>, errorContext: 'login' | 'default' = 'default'): Promise<void> {
    this.error = '';
    try {
      await operation();
    } catch (cause) {
      this.error = this.errorMessage(cause, errorContext);
    } finally {
      this.cdr.markForCheck();
    }
  }
  private errorMessage(cause: unknown, context: 'login' | 'default'): string {
    return this.apiErrors.message(cause, context);
  }
}
