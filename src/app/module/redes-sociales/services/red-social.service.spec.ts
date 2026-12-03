import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { RedSocialService } from './red-social.service';

describe('RedSocialService', () => {
  let service: RedSocialService;
  let http: HttpTestingController;
  const baseUrl = environment.apiUrl.replace(/\/+$/, '');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(RedSocialService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists social networks with pagination and requests active networks', () => {
    service.list(1, 25).subscribe();
    const listRequest = http.expectOne(`${baseUrl}/api/redes-sociales?page=1&size=25`);
    expect(listRequest.request.method).toBe('GET');
    listRequest.flush({ success: true, data: {} });

    service.listActive().subscribe();
    const activeRequest = http.expectOne(`${baseUrl}/api/redes-sociales/activas`);
    expect(activeRequest.request.method).toBe('GET');
    activeRequest.flush({ success: true, data: [] });
  });

  it('creates, updates and deletes a social network', () => {
    const value = { nombre: 'Facebook', enlace: 'https://facebook.com/campania', activa: true };

    service.create(value).subscribe();
    const createRequest = http.expectOne(`${baseUrl}/api/redes-sociales`);
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual(value);
    createRequest.flush({ success: true, data: {} });

    service.update(12, value).subscribe();
    const updateRequest = http.expectOne(`${baseUrl}/api/redes-sociales/12`);
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual(value);
    updateRequest.flush({ success: true, data: {} });

    service.delete(12).subscribe();
    const deleteRequest = http.expectOne(`${baseUrl}/api/redes-sociales/12`);
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush({ success: true, data: null });
  });
});
