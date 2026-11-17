import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '../../../core/services/api-client.service';
import { Page } from '../../../shared/interface/api.models';
import { Evento, EventoRequest } from '../model/evento.model';

@Injectable({ providedIn: 'root' })
export class EventoService {
  private readonly api = inject(ApiClientService);

  list(page = 0, size = 10): Observable<Page<Evento>> {
    return this.api.get('/api/eventos', { page, size });
  }

  create(value: EventoRequest): Observable<Evento> {
    return this.api.request('/api/eventos', 'POST', value);
  }
}
