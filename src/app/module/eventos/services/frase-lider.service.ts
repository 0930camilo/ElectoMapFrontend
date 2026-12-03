import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '../../../core/services/api-client.service';
import { Page } from '../../../shared/interface/api.models';
import { FraseLider, FraseLiderRequest } from '../model/frase-lider.model';

@Injectable({ providedIn: 'root' })
export class FraseLiderService {
  private readonly api = inject(ApiClientService);

  list(page = 0, size = 10): Observable<Page<FraseLider>> {
    return this.api.get('/api/frases', { page, size });
  }

  create(value: FraseLiderRequest): Observable<FraseLider> {
    return this.api.request('/api/frases', 'POST', value);
  }

  update(id: number, value: FraseLiderRequest): Observable<FraseLider> {
    return this.api.request(`/api/frases/${id}`, 'PUT', value);
  }

  delete(id: number): Observable<unknown> {
    return this.api.request(`/api/frases/${id}`, 'DELETE');
  }
}
