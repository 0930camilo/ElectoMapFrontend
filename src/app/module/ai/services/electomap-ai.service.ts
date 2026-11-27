import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '../../../core/services/api-client.service';
import {
  AiChatResponse,
  AiChartData,
  AiConversation,
  AiConversationDetail,
  AiReport,
} from '../model/ai.model';

@Injectable({ providedIn: 'root' })
export class ElectoMapAiService {
  private readonly api = inject(ApiClientService);

  listConversations(): Observable<AiConversation[]> {
    return this.api.get<AiConversation[]>('/api/ai/conversations');
  }

  createConversation(title?: string): Observable<AiConversation> {
    return this.api.request<AiConversation>('/api/ai/conversations', 'POST', title ? { title } : {});
  }

  getConversation(id: number): Observable<AiConversationDetail> {
    return this.api.get<AiConversationDetail>(`/api/ai/conversations/${id}`);
  }

  deleteConversation(id: number): Observable<void> {
    return this.api.request<void>(`/api/ai/conversations/${id}`, 'DELETE');
  }

  chat(question: string, conversationId?: number): Observable<AiChatResponse> {
    return this.api.request<AiChatResponse>('/api/ai/chat', 'POST', {
      question,
      ...(conversationId === undefined ? {} : { conversationId }),
    });
  }

  municipalityChart(municipality: string): Observable<AiChartData> {
    return this.api.get<AiChartData>(
      `/api/ai/charts/municipio/${encodeURIComponent(municipality)}`,
    );
  }

  compareMunicipalities(municipalities: string[]): Observable<AiChartData> {
    return this.api.request<AiChartData>('/api/ai/charts/comparar', 'POST', {
      municipios: municipalities,
    });
  }

  createReport(municipality: string): Observable<AiReport> {
    return this.api.request<AiReport>('/api/ai/reports', 'POST', { municipio: municipality });
  }

  downloadReport(id: number): Observable<Blob> {
    return this.api.getBlob(`/api/ai/reports/${id}`);
  }
}
