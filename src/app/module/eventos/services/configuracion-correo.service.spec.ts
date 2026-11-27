import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { ConfiguracionCorreoService } from './configuracion-correo.service';

describe('ConfiguracionCorreoService', () => {
  let service: ConfiguracionCorreoService;
  let http: HttpTestingController;
  const baseUrl = environment.apiUrl.replace(/\/+$/, '');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ConfiguracionCorreoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('saves and rotates the application key using the dedicated endpoints', () => {
    const requestBody = { claveAplicacion: 'app-password' };
    service.save(requestBody).subscribe();
    const saveRequest = http.expectOne(`${baseUrl}/api/correo/configuracion`);
    expect(saveRequest.request.method).toBe('PUT');
    expect(saveRequest.request.body).toEqual(requestBody);
    saveRequest.flush({
      success: true,
      data: { configurado: true, correoOrigen: 'admin@example.com', smtpHost: 'smtp.gmail.com', smtpPuerto: 587, smtpUsuario: 'admin@example.com', startTls: true, ssl: false },
    });

    service.updateApplicationKey(requestBody).subscribe();
    const updateRequest = http.expectOne(`${baseUrl}/api/correo/configuracion/clave-aplicacion`);
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual(requestBody);
    updateRequest.flush({
      success: true,
      data: { configurado: true, correoOrigen: 'admin@example.com', smtpHost: 'smtp.gmail.com', smtpPuerto: 587, smtpUsuario: 'admin@example.com', startTls: true, ssl: false },
    });
  });
});
