import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '../../../core/services/api-client.service';
import { LoginResult, ProfileResponse, ProfileUpdateRequest } from '../model/auth.model';

/** Auth/profile API: POST /api/auth/login and PUT /api/perfil/me. */
@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly api = inject(ApiClientService);

  login(username: string, password: string): Observable<LoginResult> {
    return this.api.request('/api/auth/login', 'POST', { username, password });
  }

  getProfile(): Observable<ProfileResponse> {
    return this.api.get('/api/perfil/me');
  }

  updateProfile(value: ProfileUpdateRequest): Observable<ProfileResponse> {
    return this.api.request('/api/perfil/me', 'PUT', value);
  }

  requestPasswordRecovery(email: string): Observable<void> {
    return this.api.request('/api/auth/solicitar-recuperacion', 'POST', { email });
  }

  resetPassword(token: string, nuevaClave: string): Observable<void> {
    return this.api.request('/api/auth/restablecer-contrasena', 'POST', { token, nuevaClave });
  }
}
