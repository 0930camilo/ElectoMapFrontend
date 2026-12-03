import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '../../../core/services/api-client.service';
import { Page } from '../../../shared/interface/api.models';
import { RedSocial, RedSocialRequest } from '../model/red-social.model';

@Injectable({ providedIn: 'root' })
export class RedSocialService {
  private readonly api = inject(ApiClientService);

  list(page = 0, size = 10): Observable<Page<RedSocial>> {
    return this.api.get('/api/redes-sociales', { page, size });
  }

  listActive(): Observable<RedSocial[]> {
    return this.api.get('/api/redes-sociales/activas');
  }

  create(value: RedSocialRequest): Observable<RedSocial> {
    return this.api.request('/api/redes-sociales', 'POST', value);
  }

  update(id: number, value: RedSocialRequest): Observable<RedSocial> {
    return this.api.request(`/api/redes-sociales/${id}`, 'PUT', value);
  }

  delete(id: number): Observable<unknown> {
    return this.api.request(`/api/redes-sociales/${id}`, 'DELETE');
  }
}
