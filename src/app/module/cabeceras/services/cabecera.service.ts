import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '../../../core/services/api-client.service';
import { Page } from '../../../shared/interface/api.models';
import { CabeceraDatasetMapa } from '../model/cabecera-dataset-mapa.model';
import { AnalisisCoberturaCabeceras } from '../model/analisis-cobertura-cabeceras.model';
import { AvancePartidoDataset } from '../model/avance-partido-dataset.model';
import { ResumenGeneralDatasetMapa } from '../model/resumen-general-dataset-mapa.model';
import { Cabecera } from '../model/cabecera.model';

/** Cabeceras API: paginated list, detail, create/update, and state changes. */
@Injectable({ providedIn: 'root' })
export class CabeceraService {
  private readonly api = inject(ApiClientService);

  list(page = 0, size = 10, filters: Record<string, string> = {}): Observable<Page<Cabecera>> {
    return this.api.get('/api/cabeceras', { page, size, ...filters });
  }

  listMapDataset(): Observable<CabeceraDatasetMapa[]> {
    return this.api.get('/api/cabeceras/dataset/mapa');
  }

  getMapDatasetSummary(): Observable<ResumenGeneralDatasetMapa> {
    return this.api.get('/api/cabeceras/dataset/mapa/resumen');
  }

  getOrganizationCoverageAnalysis(): Observable<AnalisisCoberturaCabeceras> {
    return this.api.get('/api/cabeceras/dataset/mapa/analisis-organizacion');
  }

  getPartyAdvancement(party: string): Observable<AvancePartidoDataset> {
    return this.api.get('/api/cabeceras/dataset/mapa/avance-partido', { partido: party });
  }

  get(id: number): Observable<Cabecera> {
    return this.api.get(`/api/cabeceras/${id}`);
  }

  save(value: Partial<Cabecera>, id?: number): Observable<Cabecera> {
    return this.api.request(`/api/cabeceras${id ? `/${id}` : ''}`, id ? 'PUT' : 'POST', value);
  }

  setState(id: number, estado: string): Observable<Cabecera> {
    return this.api.request(`/api/cabeceras/${id}/estado`, 'PATCH', { estado });
  }
}
