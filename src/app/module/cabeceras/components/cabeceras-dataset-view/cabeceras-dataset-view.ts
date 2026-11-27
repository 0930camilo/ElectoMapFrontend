import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { CabeceraDatasetMapa } from '../../model/cabecera-dataset-mapa.model';
import { AvancePartidoDataset } from '../../model/avance-partido-dataset.model';
import { ResumenGeneralDatasetMapa } from '../../model/resumen-general-dataset-mapa.model';
import { CabeceraInfluenceArea } from '../../model/cabecera-influence-area.model';
import { Cabecera } from '../../model/cabecera.model';
import {
  createMunicipalityBoundedInfluenceAreas,
  isCoordinateInsideBoundary,
} from '../../model/cabecera-voronoi';
import { MONITOS_BOUNDARY } from '../../model/monitos-boundary';
import { CabeceraService } from '../../services/cabecera.service';
import { CabecerasMapComponent } from '../../../../shared/components/cabeceras-map/cabeceras-map';

interface PartyResult {
  key: string;
  name: string;
  votes: number;
  percentage: number;
  color: string;
}

@Component({
  selector: 'app-cabeceras-dataset-view',
  standalone: true,
  imports: [CommonModule, CabecerasMapComponent],
  templateUrl: './cabeceras-dataset-view.html',
  styleUrl: './cabeceras-dataset-view.css',
})
export class CabecerasDatasetViewComponent implements OnInit {
  private readonly cabeceraApi = inject(CabeceraService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly partyColors: Record<string, string> = {
    liberal: '#C8102E',
    consecervador: '#1D4ED8',
    independiente: '#6B7280',
  };

  rows: CabeceraDatasetMapa[] = [];
  generalSummary: ResumenGeneralDatasetMapa | null = null;
  partyAdvancement: AvancePartidoDataset | null = null;
  mapRows: Cabecera[] = [];
  partyAdvancementMapRows: Cabecera[] = [];
  influenceAreas: CabeceraInfluenceArea[] = [];
  boundaryCoordinates = MONITOS_BOUNDARY;
  markerColors: Record<number, string> = {};
  markerDetails: Record<number, string[]> = {};
  partyAdvancementMarkerColors: Record<number, string> = {};
  partyAdvancementMarkerDetails: Record<number, string[]> = {};
  selectedParty = '';
  selectedName = '';
  loading = false;
  error = '';
  summaryError = '';
  partyAdvancementError = '';
  loadingPartyAdvancement = false;
  private partyAdvancementRequestId = 0;

  get totalHistoricalVotes(): number {
    return this.rows.reduce((total, row) => total + this.validVotes(row), 0);
  }

  get selectedRow(): CabeceraDatasetMapa | null {
    return this.rows.find(row => row.nombre === this.selectedName) ?? null;
  }

  get selectedMapCabeceraId(): number | null {
    const rowIndex = this.selectedRow ? this.rows.indexOf(this.selectedRow) : -1;
    const id = rowIndex + 1;
    return this.mapRows.some(cabecera => cabecera.id === id) ? id : null;
  }

  async ngOnInit(): Promise<void> {
    this.loading = true;
    this.summaryError = '';
    try {
      const [datasetResult, summaryResult] = await Promise.allSettled([
        firstValueFrom(this.cabeceraApi.listMapDataset()),
        firstValueFrom(this.cabeceraApi.getMapDatasetSummary()),
      ]);
      if (datasetResult.status === 'rejected') throw datasetResult.reason;
      this.rows = datasetResult.value;
      if (summaryResult.status === 'fulfilled') {
        this.generalSummary = summaryResult.value;
      } else {
        this.summaryError = this.errorMessage(summaryResult.reason);
      }
      if (this.generalSummary?.partidos.length) {
        this.selectedParty = this.generalSummary.partidoGanadorHistorico;
        await this.loadPartyAdvancement(this.selectedParty);
      }
      const mapRecords = this.rows
        .map((row, index) => ({ row, id: index + 1 }))
        .filter(({ row }) => isCoordinateInsideBoundary(
          row.latitud,
          row.longitud,
          this.boundaryCoordinates,
        ));
      this.mapRows = mapRecords.map(({ row, id }) => ({
        id,
        nombre: row.nombre,
        descripcion: `Ganador histórico: ${this.partyName(row.partidoGanadorHistorico)}`,
        zona: 'Resultados históricos',
        latitud: row.latitud,
        longitud: row.longitud,
        estado: 'HISTÓRICA',
      }));
      const coordinates = createMunicipalityBoundedInfluenceAreas(mapRecords.map(({ row }) => ({
        latitude: row.latitud,
        longitude: row.longitud,
      })), this.boundaryCoordinates);
      this.markerColors = mapRecords.reduce<Record<number, string>>((colors, { row, id }) => {
        colors[id] = row.color || this.partyColors[row.partidoGanadorHistorico] || '#6055d9';
        return colors;
      }, {});
      this.markerDetails = mapRecords.reduce<Record<number, string[]>>((details, { row, id }) => {
        details[id] = this.historicalResultDetails(row);
        return details;
      }, {});
      this.influenceAreas = mapRecords.flatMap(({ row, id }, index) =>
        coordinates[index].map(part => ({
          id,
          nombre: row.nombre,
          coordinates: part,
          color: this.markerColors[id],
          details: this.historicalResultDetails(row),
        })),
      );
      this.selectedName = this.rows[0]?.nombre ?? '';
    } catch (error) {
      this.error = this.errorMessage(error);
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  selectRow(row: CabeceraDatasetMapa): void {
    this.selectedName = row.nombre;
  }

  onPartySelectionChange(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) return;
    const party = target.value;
    if (party) void this.loadPartyAdvancement(party);
  }

  async loadPartyAdvancement(party: string): Promise<void> {
    const requestId = ++this.partyAdvancementRequestId;
    this.selectedParty = party;
    this.loadingPartyAdvancement = true;
    this.partyAdvancementError = '';
    this.cdr.markForCheck();
    try {
      const result = await firstValueFrom(this.cabeceraApi.getPartyAdvancement(party));
      if (requestId !== this.partyAdvancementRequestId) return;
      this.partyAdvancement = result;
      this.partyAdvancementMapRows = result.avancePorCabecera.flatMap(cabecera => {
        if (cabecera.cabeceraId === null
          || cabecera.latitud === null
          || cabecera.longitud === null) return [];
        return [{
          id: cabecera.cabeceraId,
          nombre: cabecera.nombre,
          descripcion: `Referencia histórica: ${cabecera.votosHistoricosPartido} votos`,
          zona: 'Avance numérico por partido',
          latitud: cabecera.latitud,
          longitud: cabecera.longitud,
          estado: 'ACTIVA',
        }];
      });
      this.partyAdvancementMarkerColors = result.avancePorCabecera.reduce<
        Record<number, string>
      >((colors, cabecera) => {
        if (cabecera.cabeceraId !== null) colors[cabecera.cabeceraId] = result.colorPartido;
        return colors;
      }, {});
      this.partyAdvancementMarkerDetails = result.avancePorCabecera.reduce<
        Record<number, string[]>
      >((details, cabecera) => {
        if (cabecera.cabeceraId !== null) {
          details[cabecera.cabeceraId] = [
            `Referencia histórica de ${this.partyName(result.partidoSeleccionado)}: ${cabecera.votosHistoricosPartido} votos`,
            `Posibles votantes registrados: ${cabecera.posiblesVotantesRegistrados}`,
            `Registros no interesados: ${cabecera.registrosNoInteresados}`,
            `Diferencia numérica: ${cabecera.diferenciaContraReferenciaHistorica}`,
            `Avance de referencia: ${cabecera.avancePorcentualReferencia}%`,
          ];
        }
        return details;
      }, {});
    } catch (error) {
      if (requestId !== this.partyAdvancementRequestId) return;
      this.partyAdvancement = null;
      this.partyAdvancementMapRows = [];
      this.partyAdvancementError = this.errorMessage(error);
    } finally {
      if (requestId === this.partyAdvancementRequestId) {
        this.loadingPartyAdvancement = false;
        this.cdr.markForCheck();
      }
    }
  }

  progressWidth(percentage: number): number {
    return Math.max(0, Math.min(100, percentage));
  }

  selectMapCabecera(cabecera: Cabecera): void {
    this.selectedName = this.rows[cabecera.id - 1]?.nombre ?? '';
    this.cdr.markForCheck();
  }

  partyResults(row: CabeceraDatasetMapa): PartyResult[] {
    return Object.entries(row.votosPorPartido ?? {}).map(([key, votes]) => ({
      key,
      name: this.partyName(key),
      votes,
      percentage: row.porcentajeVotosValidos?.[key] ?? 0,
      color: this.partyColors[key] ?? '#777d91',
    })).sort((left, right) => right.votes - left.votes);
  }

  private historicalResultDetails(row: CabeceraDatasetMapa): string[] {
    const [winner, runnerUp] = this.partyResults(row);
    const details: string[] = [];
    if (winner) {
      details.push(
        `Ganador histórico: ${winner.name} — ${winner.percentage.toFixed(2)}% (${winner.votes} votos)`,
      );
    }
    if (runnerUp) {
      details.push(
        `Segundo lugar: ${runnerUp.name} — ${runnerUp.percentage.toFixed(2)}% (${runnerUp.votes} votos)`,
      );
    }
    details.push(`Votos válidos históricos: ${this.validVotes(row)}`);
    return details;
  }

  validVotes(row: CabeceraDatasetMapa): number {
    return Object.values(row.votosPorPartido ?? {}).reduce((total, votes) => total + votes, 0);
  }

  partyName(party: string): string {
    const names: Record<string, string> = {
      liberal: 'Liberal',
      consecervador: 'Conservador',
      conservador: 'Conservador',
      independiente: 'Independiente',
    };
    return names[party.toLowerCase()] ?? party;
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 403) {
      return 'No tienes permisos para consultar el dataset histórico de cabeceras.';
    }
    if (error instanceof HttpErrorResponse && error.status === 401) {
      return 'Tu sesión expiró. Inicia sesión nuevamente.';
    }
    return 'No se pudo cargar el dataset histórico. Intenta nuevamente más tarde.';
  }
}
