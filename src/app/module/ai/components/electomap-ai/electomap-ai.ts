import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  ViewChild,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AiChartData, AiConversation, AiMessage, AiReport } from '../../model/ai.model';
import { ElectoMapAiService } from '../../services/electomap-ai.service';

@Component({
  selector: 'app-electomap-ai',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './electomap-ai.html',
  styleUrl: './electomap-ai.css',
})
export class ElectoMapAiComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly api = inject(ElectoMapAiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  @ViewChild('chartCanvas') private chartCanvas?: ElementRef<HTMLCanvasElement>;
  private chart: import('chart.js').Chart<'bar'> | null = null;

  conversations: AiConversation[] = [];
  activeConversationId: number | null = null;
  messages: AiMessage[] = [];
  question = '';
  conversationLoading = false;
  chatLoading = false;
  chatError = '';
  historyError = '';
  municipality = '';
  comparisonInput = '';
  chartData: AiChartData | null = null;
  chartLoading = false;
  chartError = '';
  reportMunicipality = '';
  generatedReport: AiReport | null = null;
  reportLoading = false;
  reportError = '';
  downloadLoading = false;

  async ngOnInit(): Promise<void> {
    await this.refreshConversations();
  }

  ngAfterViewInit(): void {
    if (this.chartData) void this.renderChart();
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  async refreshConversations(): Promise<void> {
    this.historyError = '';
    this.conversationLoading = true;
    try {
      this.conversations = await firstValueFrom(this.api.listConversations());
    } catch {
      this.historyError = 'No se pudo cargar el historial. Intenta nuevamente.';
    } finally {
      this.conversationLoading = false;
      this.cdr.markForCheck();
    }
  }

  async newConversation(): Promise<void> {
    this.chatError = '';
    this.historyError = '';
    this.chatLoading = true;
    try {
      const conversation = await firstValueFrom(this.api.createConversation());
      this.conversations = [conversation, ...this.conversations.filter(item => item.id !== conversation.id)];
      this.activeConversationId = conversation.id;
      this.messages = [];
      this.question = '';
    } catch (error) {
      this.historyError = this.errorMessage(error);
    } finally {
      this.chatLoading = false;
      this.cdr.markForCheck();
    }
  }

  async selectConversation(conversation: AiConversation): Promise<void> {
    if (this.chatLoading) return;
    this.activeConversationId = conversation.id;
    this.messages = [];
    this.chatError = '';
    this.conversationLoading = true;
    try {
      const detail = await firstValueFrom(this.api.getConversation(conversation.id));
      this.messages = detail.messages ?? [];
    } catch (error) {
      this.chatError = this.errorMessage(error);
    } finally {
      this.conversationLoading = false;
      this.cdr.markForCheck();
    }
  }

  async deleteConversation(conversation: AiConversation, event: Event): Promise<void> {
    event.stopPropagation();
    try {
      await firstValueFrom(this.api.deleteConversation(conversation.id));
      this.conversations = this.conversations.filter(item => item.id !== conversation.id);
      if (this.activeConversationId === conversation.id) {
        this.activeConversationId = null;
        this.messages = [];
      }
      this.cdr.markForCheck();
    } catch (error) {
      this.historyError = this.errorMessage(error);
      this.cdr.markForCheck();
    }
  }

  async sendQuestion(): Promise<void> {
    const question = this.question.trim();
    if (!question || this.chatLoading) return;
    this.chatError = '';
    this.chatLoading = true;
    this.question = '';
    this.messages = [...this.messages, {
      role: 'USER',
      content: question,
      createdAt: new Date().toISOString(),
    }];
    try {
      const response = await firstValueFrom(
        this.api.chat(question, this.activeConversationId ?? undefined),
      );
      this.activeConversationId = response.conversationId;
      this.messages = [...this.messages, {
        role: 'ASSISTANT',
        content: response.answer,
        createdAt: new Date().toISOString(),
      }];
      await this.refreshConversations();
    } catch (error) {
      this.chatError = this.errorMessage(error);
    } finally {
      this.chatLoading = false;
      this.cdr.markForCheck();
    }
  }

  sendOnEnter(event: Event): void {
    if (!(event instanceof KeyboardEvent)) return;
    if (event.shiftKey) return;
    event.preventDefault();
    void this.sendQuestion();
  }

  async loadMunicipalityChart(): Promise<void> {
    const municipality = this.municipality.trim();
    if (!municipality || this.chartLoading) return;
    await this.loadChart(() => firstValueFrom(this.api.municipalityChart(municipality)));
  }

  async compareMunicipalities(): Promise<void> {
    const municipalities = this.comparisonInput.split(',').map(name => name.trim()).filter(Boolean);
    if (municipalities.length < 2 || municipalities.length > 10 || this.chartLoading) {
      this.chartError = 'Ingresa entre 2 y 10 municipios separados por comas.';
      return;
    }
    await this.loadChart(() => firstValueFrom(this.api.compareMunicipalities(municipalities)));
  }

  async createReport(): Promise<void> {
    const municipality = this.reportMunicipality.trim();
    if (!municipality || this.reportLoading) return;
    this.reportError = '';
    this.generatedReport = null;
    this.reportLoading = true;
    try {
      this.generatedReport = await firstValueFrom(this.api.createReport(municipality));
    } catch (error) {
      this.reportError = this.errorMessage(error);
    } finally {
      this.reportLoading = false;
      this.cdr.markForCheck();
    }
  }

  async downloadReport(): Promise<void> {
    if (!this.generatedReport || this.downloadLoading || !this.isBrowser) return;
    this.reportError = '';
    this.downloadLoading = true;
    try {
      const blob = await firstValueFrom(this.api.downloadReport(this.generatedReport.id));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `electomap-informe-${this.slug(this.generatedReport.title)}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      this.reportError = this.errorMessage(error);
    } finally {
      this.downloadLoading = false;
      this.cdr.markForCheck();
    }
  }

  isUserMessage(message: AiMessage): boolean {
    return message.role.toUpperCase() === 'USER';
  }

  private async loadChart(request: () => Promise<AiChartData>): Promise<void> {
    this.chartLoading = true;
    this.chartError = '';
    this.chartData = null;
    this.chart?.destroy();
    this.chart = null;
    try {
      const result = await request();
      if (!result.labels?.length || !result.datasets?.length) {
        this.chartError = 'No hay registros disponibles para mostrar en este gráfico.';
        return;
      }
      this.chartData = result;
      await this.renderChart();
    } catch (error) {
      this.chartError = this.errorMessage(error);
    } finally {
      this.chartLoading = false;
      this.cdr.markForCheck();
    }
  }

  private async renderChart(): Promise<void> {
    const canvas = this.chartCanvas?.nativeElement;
    if (!canvas || !this.chartData || !this.isBrowser) return;
    const data = this.chartData;
    const { default: Chart } = await import('chart.js/auto');
    if (this.chartData !== data) return;
    this.chart?.destroy();
    this.chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: data.labels,
        datasets: data.datasets.map((dataset, index) => ({
          label: dataset.label,
          data: dataset.data,
          backgroundColor: ['#6257d4', '#39a982', '#eea84d', '#548bd5'][index % 4],
          borderRadius: 5,
          maxBarThickness: 48,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
      },
    });
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 503) return 'ElectoMap AI no está configurado actualmente. Intenta más tarde.';
      if (error.status === 429) return 'Se alcanzó el límite temporal de consultas. Espera un momento e inténtalo de nuevo.';
      if (error.status === 404) return 'No se encontraron registros para la consulta solicitada.';
      if (error.status === 401) return 'Tu sesión expiró. Inicia sesión nuevamente.';
      if (error.status === 403) return 'No tienes permisos para usar ElectoMap AI.';
    }
    return 'No se pudo completar la solicitud. Intenta nuevamente.';
  }

  private slug(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'informe';
  }
}
