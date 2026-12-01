import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { VotanteService } from './votante.service';

describe('VotanteService', () => {
  let service: VotanteService;
  let http: HttpTestingController;
  const baseUrl = environment.apiUrl.replace(/\/+$/, '');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(VotanteService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('downloads the workbook organized by cabecera', () => {
    service.exportByCabecera().subscribe(blob => expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));
    const request = http.expectOne(`${baseUrl}/api/votantes/exportar`);
    expect(request.request.method).toBe('GET');
    expect(request.request.responseType).toBe('blob');
    request.flush(new Blob(['xlsx'], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }));
  });
});
