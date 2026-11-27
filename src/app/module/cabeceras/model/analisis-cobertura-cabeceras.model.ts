import { ResumenGeneralDatasetMapa } from './resumen-general-dataset-mapa.model';
import { CabeceraDatasetMapa } from './cabecera-dataset-mapa.model';

export interface CabeceraCoberturaOrganizacion {
  cabeceraId: number | null;
  nombre: string;
  latitud: number | null;
  longitud: number | null;
  votantesRegistrados: number;
  porcentajeRegistrosOrganizacion: number;
  tieneCoordenadas: boolean;
  coincidenciaHistoricaPorNombre: boolean;
  colorMarcador: string;
  resultadoHistorico: CabeceraDatasetMapa | null;
}

export interface AnalisisCoberturaCabeceras {
  totalVotantesRegistrados: number;
  totalCabecerasAdministrador: number;
  cabecerasConCoordenadas: number;
  cabecerasConCoincidenciaHistorica: number;
  resumenHistoricoGeneral: ResumenGeneralDatasetMapa;
  cabeceras: CabeceraCoberturaOrganizacion[];
  recomendacionesOperativas: string[];
}
