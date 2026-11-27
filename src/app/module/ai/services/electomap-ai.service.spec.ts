import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ElectoMapAiService } from './electomap-ai.service';

describe('ElectoMapAiService', () => {
  let service: ElectoMapAiService;
  let http: HttpTestingController;
  const baseUrl = environment.apiUrl.replace(/\/+$/, '');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(ElectoMapAiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('unwraps the conversation list response', async () => {
    const result = firstValueFrom(service.listConversations());
    http.expectOne(`${baseUrl}/api/ai/conversations`).flush({
      success: true,
      message: 'ok',
      data: [{ id: 7, title: 'Consulta', createdAt: '', updatedAt: '' }],
    });
    expect(await result).toEqual([{ id: 7, title: 'Consulta', createdAt: '', updatedAt: '' }]);
  });

  it('omits conversationId for the first message in a new chat', async () => {
    const result = firstValueFrom(service.chat('Consulta inicial'));
    const request = http.expectOne(`${baseUrl}/api/ai/chat`);
    expect(request.request.body).toEqual({ question: 'Consulta inicial' });
    request.flush({ success: true, message: 'ok', data: { conversationId: 7, answer: 'Respuesta' } });
    expect(await result).toEqual({ conversationId: 7, answer: 'Respuesta' });
  });

  it('requests a report as a binary PDF blob', async () => {
    const result = firstValueFrom(service.downloadReport(12));
    const request = http.expectOne(`${baseUrl}/api/ai/reports/12`);
    expect(request.request.responseType).toBe('blob');
    const pdf = new Blob(['%PDF'], { type: 'application/pdf' });
    request.flush(pdf);
    expect(await result).toBe(pdf);
  });

  it('encodes municipality names as a URL segment', () => {
    service.municipalityChart('San José / Norte').subscribe();
    const request = http.expectOne(
      `${baseUrl}/api/ai/charts/municipio/San%20Jos%C3%A9%20%2F%20Norte`,
    );
    expect(request.request.method).toBe('GET');
    request.flush({ success: true, message: 'ok', data: { type: 'BAR', title: '', labels: [], datasets: [] } });
  });
});
