import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '../../../core/services/api-client.service';
import { Page } from '../../../shared/interface/api.models';
import { Evento, EventoEnvioResponse, EventoRequest } from '../model/evento.model';

@Injectable({ providedIn: 'root' })
export class EventoService {
  private readonly api = inject(ApiClientService);

  list(page = 0, size = 10): Observable<Page<Evento>> {
    return this.api.get('/api/eventos', { page, size });
  }

  create(value: EventoRequest): Observable<Evento> {
    return this.api.request('/api/eventos', 'POST', value);
  }

  update(id: number, value: EventoRequest): Observable<Evento> {
    return this.api.request(`/api/eventos/${id}`, 'PUT', value);
  }

  delete(id: number): Observable<unknown> {
    return this.api.request(`/api/eventos/${id}`, 'DELETE');
  }

  sendToLeaders(id: number, liderIds: number[]): Observable<EventoEnvioResponse> {
    return this.api.request(`/api/eventos/${id}/enviar`, 'POST', { liderIds });
  }

  sendSmsToLeaders(id: number, liderIds: number[]): Observable<EventoEnvioResponse> {
    return this.api.request(`/api/eventos/${id}/enviar-sms`, 'POST', { liderIds });
  }

  sendSmsToVoters(id: number, liderIds: number[]): Observable<unknown> {
    return this.api.request(`/api/eventos/${id}/enviar-sms-votantes`, 'POST', { liderIds });
  }
}
