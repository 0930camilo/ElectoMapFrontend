import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '../../../core/services/api-client.service';
import { ConfiguracionCorreo, ConfiguracionCorreoRequest } from '../model/configuracion-correo.model';

@Injectable({ providedIn: 'root' })
export class ConfiguracionCorreoService {
  private readonly api = inject(ApiClientService);

  get(): Observable<ConfiguracionCorreo> {
    return this.api.get('/api/correo/configuracion');
  }

  save(value: ConfiguracionCorreoRequest): Observable<ConfiguracionCorreo> {
    return this.api.request('/api/correo/configuracion', 'PUT', value);
  }

  updateApplicationKey(value: ConfiguracionCorreoRequest): Observable<ConfiguracionCorreo> {
    return this.api.request('/api/correo/configuracion/clave-aplicacion', 'PUT', value);
  }
}
