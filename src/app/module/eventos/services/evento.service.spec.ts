import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { EventoService } from './evento.service';

describe('EventoService', () => {
  let service: EventoService;
  let http: HttpTestingController;
  const baseUrl = environment.apiUrl.replace(/\/+$/, '');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(EventoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends selected leader ids to the event invitation endpoint', () => {
    service.sendToLeaders(12, [3, 8]).subscribe();
    const request = http.expectOne(`${baseUrl}/api/eventos/12/enviar`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ liderIds: [3, 8] });
    request.flush({ success: true, data: {} });
  });

  it('sends selected leader ids to the event SMS endpoint', () => {
    service.sendSmsToLeaders(12, [3, 8]).subscribe();
    const request = http.expectOne(`${baseUrl}/api/eventos/12/enviar-sms`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ liderIds: [3, 8] });
    request.flush({ success: true, data: {} });
  });

  it('sends selected leader ids to the voter SMS endpoint', () => {
    const response = { votantesEncontrados: 12, omitidos: 3, fallidos: [] };
    service.sendSmsToVoters(12, [3, 8]).subscribe(result => expect(result).toEqual(response));
    const request = http.expectOne(`${baseUrl}/api/eventos/12/enviar-sms-votantes`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ liderIds: [3, 8] });
    request.flush({ success: true, data: response });
  });

  it('updates and deletes events by id', () => {
    const eventRequest = {
      titulo: 'Reunión',
      tipo: 'Comunitaria',
      descripcion: '',
      fechaHora: '2026-11-27T18:00',
      lugar: 'Moñitos',
    };
    service.update(12, eventRequest).subscribe();
    const updateRequest = http.expectOne(`${baseUrl}/api/eventos/12`);
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual(eventRequest);
    updateRequest.flush({ success: true, data: {} });

    service.delete(12).subscribe();
    const deleteRequest = http.expectOne(`${baseUrl}/api/eventos/12`);
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush({ success: true, data: null });
  });
});
