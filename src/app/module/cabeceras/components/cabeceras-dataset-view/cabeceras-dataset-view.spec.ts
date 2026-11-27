import { Component, EventEmitter, Input, Output, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Cabecera } from '../../model/cabecera.model';
import { CabeceraInfluenceArea } from '../../model/cabecera-influence-area.model';
import { CabeceraDatasetMapa } from '../../model/cabecera-dataset-mapa.model';
import { AvancePartidoDataset } from '../../model/avance-partido-dataset.model';
import { ResumenGeneralDatasetMapa } from '../../model/resumen-general-dataset-mapa.model';
import { CabeceraService } from '../../services/cabecera.service';
import { CabecerasDatasetViewComponent } from './cabeceras-dataset-view';
import { CabecerasMapComponent } from '../../../../shared/components/cabeceras-map/cabeceras-map';

@Component({ selector: 'app-cabeceras-map', standalone: true, template: '' })
class CabecerasMapStubComponent {
  @Input() cabeceras: Cabecera[] = [];
  @Input() focusedCabeceraId: number | null = null;
  @Input() markerColors: Record<number, string> = {};
  @Input() markerDetails: Record<number, string[]> = {};
  @Input() areas: CabeceraInfluenceArea[] = [];
  @Input() boundaryCoordinates: [number, number][] = [];
  @Input() headingTitle = '';
  @Input() headingDescription = '';
  @Output() cabeceraSelected = new EventEmitter<Cabecera>();
}

describe('CabecerasDatasetViewComponent', () => {
  const rows: CabeceraDatasetMapa[] = [{
    nombre: 'Centro',
    latitud: 9.2,
    longitud: -76.1,
    votosPorPartido: { liberal: 50, consecervador: 40, independiente: 10 },
    porcentajeVotosValidos: { liberal: 50, consecervador: 40, independiente: 10 },
    partidoGanadorHistorico: 'liberal',
    color: '#C8102E',
  }];
  const summary: ResumenGeneralDatasetMapa = {
    totalVotosValidos: 16453,
    partidoGanadorHistorico: 'consecervador',
    colorGanadorHistorico: '#1D4ED8',
    diferenciaVotosPrimerSegundo: 446,
    diferenciaPorcentualPrimerSegundo: 2.71,
    partidos: [
      {
        partido: 'consecervador',
        votos: 8180,
        porcentajeVotosValidos: 49.72,
        diferenciaVotosContraGanador: 0,
        diferenciaPorcentualContraGanador: 0,
        color: '#1D4ED8',
      },
      {
        partido: 'liberal',
        votos: 7734,
        porcentajeVotosValidos: 47.01,
        diferenciaVotosContraGanador: 446,
        diferenciaPorcentualContraGanador: 2.71,
        color: '#C8102E',
      },
    ],
  };
  const advancement: AvancePartidoDataset = {
    partidoSeleccionado: 'consecervador',
    colorPartido: '#1D4ED8',
    votosValidosHistoricosComparables: 100,
    votosHistoricosPartido: 60,
    porcentajeHistoricoPartido: 60,
    totalRegistrosOrganizacion: 20,
    registrosEnCabecerasComparables: 20,
    posiblesVotantesRegistradosComparables: 18,
    registrosNoInteresadosComparables: 2,
    cabecerasComparables: 1,
    cabecerasSinCoincidenciaHistorica: 0,
    diferenciaContraReferenciaHistorica: 42,
    avancePorcentualReferencia: 30,
    registrosIgualanReferenciaNumerica: false,
    aclaracion: 'Comparación numérica, no predicción.',
    avancePorCabecera: [{
      cabeceraId: 7,
      nombre: 'Centro',
      latitud: 9.2,
      longitud: -76.1,
      votosHistoricosPartido: 60,
      porcentajeHistoricoPartido: 60,
      posiblesVotantesRegistrados: 18,
      registrosNoInteresados: 2,
      registrosPorEstado: { ACTIVO: 18, NO_INTERESADO: 2 },
      diferenciaContraReferenciaHistorica: 42,
      avancePorcentualReferencia: 30,
    }],
  };

  beforeEach(async () => {
    TestBed.overrideComponent(CabecerasDatasetViewComponent, {
      remove: { imports: [CabecerasMapComponent] },
      add: { imports: [CabecerasMapStubComponent] },
    });
    await TestBed.configureTestingModule({
      imports: [CabecerasDatasetViewComponent],
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: CabeceraService,
          useValue: {
            listMapDataset: () => of(rows),
            getMapDatasetSummary: () => of(summary),
            getPartyAdvancement: () => of(advancement),
          },
        },
      ],
    }).compileComponents();
  });

  it('adapts historical records to map markers and uses the winning party color', async () => {
    const fixture = TestBed.createComponent(CabecerasDatasetViewComponent);
    fixture.detectChanges();
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();

    expect(fixture.componentInstance.mapRows[0].latitud).toBe(9.2);
    expect(fixture.componentInstance.markerColors[1]).toBe('#C8102E');
    expect(fixture.componentInstance.markerDetails[1]).toContain(
      'Segundo lugar: Conservador — 40.00% (40 votos)',
    );
    expect(fixture.componentInstance.influenceAreas.length).toBe(1);
    expect(fixture.componentInstance.influenceAreas[0].coordinates.length).toBeGreaterThanOrEqual(3);
    expect(fixture.componentInstance.totalHistoricalVotes).toBe(100);
    expect(fixture.componentInstance.generalSummary?.diferenciaVotosPrimerSegundo).toBe(446);
    expect(fixture.componentInstance.partyAdvancement?.partidoSeleccionado).toBe('consecervador');
    expect(fixture.componentInstance.partyAdvancementMapRows[0].id).toBe(7);
    expect(fixture.componentInstance.progressWidth(130)).toBe(100);
  });

  it('shows party totals and presents the baseline as historical, not validated prediction', async () => {
    const fixture = TestBed.createComponent(CabecerasDatasetViewComponent);
    fixture.detectChanges();
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();

    expect(fixture.componentInstance.partyResults(rows[0]).map(result => result.name)).toEqual([
      'Liberal', 'Conservador', 'Independiente',
    ]);
    expect(fixture.nativeElement.textContent).toContain('no una predicción validada');
    expect(fixture.nativeElement.textContent).toContain('RESULTADO GENERAL');
    expect(fixture.nativeElement.textContent).toContain('446 votos');
    expect(fixture.nativeElement.querySelectorAll('app-cabeceras-map').length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('Porcentaje del segundo');
    expect(fixture.nativeElement.textContent).toContain('Conservador');
    expect(fixture.nativeElement.textContent).not.toContain('Registros por cabecera');
    expect(fixture.nativeElement.textContent).not.toContain('Votantes registrados');
    expect(fixture.nativeElement.textContent).not.toContain('Cabeceras administradas');
    expect(fixture.nativeElement.textContent).not.toContain('Coincidencia histórica');
    expect(fixture.nativeElement.textContent).not.toContain('Recomendaciones operativas');
    expect(fixture.nativeElement.textContent).not.toContain('Estos conteos describen la cobertura administrativa');
    expect(fixture.nativeElement.textContent).toContain('COMPARACIÓN NUMÉRICA');
    expect(fixture.nativeElement.textContent).toContain('42');
    expect(fixture.nativeElement.textContent).toContain('Comparación numérica, no predicción.');
  });
});
