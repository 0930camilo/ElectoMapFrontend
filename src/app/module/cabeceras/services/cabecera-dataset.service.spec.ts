import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { CabeceraService } from './cabecera.service';

describe('CabeceraService historical map dataset', () => {
  let service: CabeceraService;
  let http: HttpTestingController;
  const baseUrl = environment.apiUrl.replace(/\/+$/, '');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(CabeceraService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the historical cabecera dataset from the dedicated endpoint', done => {
    service.listMapDataset().subscribe(rows => {
      expect(rows[0].partidoGanadorHistorico).toBe('liberal');
      expect(rows[0].votosPorPartido['liberal']).toBe(27);
      done();
    });

    const request = http.expectOne(`${baseUrl}/api/cabeceras/dataset/mapa`);
    expect(request.request.method).toBe('GET');
    request.flush({
      success: true,
      message: 'Dataset consultado.',
      data: [{
        nombre: 'Cabecera',
        latitud: 9.2,
        longitud: -76.1,
        votosPorPartido: { liberal: 27 },
        porcentajeVotosValidos: { liberal: 100 },
        partidoGanadorHistorico: 'liberal',
        color: '#C8102E',
      }],
    });
  });

  it('loads the general historical vote summary from its dedicated endpoint', done => {
    service.getMapDatasetSummary().subscribe(summary => {
      expect(summary.totalVotosValidos).toBe(16453);
      expect(summary.diferenciaVotosPrimerSegundo).toBe(446);
      expect(summary.partidos[1].partido).toBe('liberal');
      done();
    });

    const request = http.expectOne(`${baseUrl}/api/cabeceras/dataset/mapa/resumen`);
    expect(request.request.method).toBe('GET');
    request.flush({
      success: true,
      message: 'Resumen consultado.',
      data: {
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
      },
    });
  });

  it('loads the administrator organization coverage analysis', done => {
    service.getOrganizationCoverageAnalysis().subscribe(analysis => {
      expect(analysis.totalVotantesRegistrados).toBe(25);
      expect(analysis.cabeceras[0].porcentajeRegistrosOrganizacion).toBe(100);
      expect(analysis.cabeceras[0].resultadoHistorico?.nombre).toBe('Centro');
      done();
    });

    const request = http.expectOne(
      `${baseUrl}/api/cabeceras/dataset/mapa/analisis-organizacion`,
    );
    expect(request.request.method).toBe('GET');
    request.flush({
      success: true,
      message: 'Análisis consultado.',
      data: {
        totalVotantesRegistrados: 25,
        totalCabecerasAdministrador: 1,
        cabecerasConCoordenadas: 1,
        cabecerasConCoincidenciaHistorica: 1,
        resumenHistoricoGeneral: {
          totalVotosValidos: 100,
          partidoGanadorHistorico: 'liberal',
          colorGanadorHistorico: '#C8102E',
          diferenciaVotosPrimerSegundo: 10,
          diferenciaPorcentualPrimerSegundo: 10,
          partidos: [],
        },
        cabeceras: [{
          cabeceraId: 7,
          nombre: 'Centro',
          latitud: 9.2,
          longitud: -76.1,
          votantesRegistrados: 25,
          porcentajeRegistrosOrganizacion: 100,
          tieneCoordenadas: true,
          coincidenciaHistoricaPorNombre: true,
          colorMarcador: '#C8102E',
          resultadoHistorico: {
            nombre: 'Centro',
            latitud: 9.2,
            longitud: -76.1,
            votosPorPartido: { liberal: 100 },
            porcentajeVotosValidos: { liberal: 100 },
            partidoGanadorHistorico: 'liberal',
            color: '#C8102E',
          },
        }],
        recomendacionesOperativas: ['Completa coordenadas.'],
      },
    });
  });

  it('requests party advancement with the selected party as a query parameter', done => {
    service.getPartyAdvancement('consecervador').subscribe(advancement => {
      expect(advancement.partidoSeleccionado).toBe('consecervador');
      expect(advancement.avancePorCabecera[0].registrosPorEstado['ACTIVO']).toBe(18);
      done();
    });

    const request = http.expectOne(
      `${baseUrl}/api/cabeceras/dataset/mapa/avance-partido?partido=consecervador`,
    );
    expect(request.request.method).toBe('GET');
    request.flush({
      success: true,
      message: 'Avance consultado.',
      data: {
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
      },
    });
  });
});
