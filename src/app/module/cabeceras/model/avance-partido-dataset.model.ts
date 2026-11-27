export interface AvancePartidoCabecera {
  cabeceraId: number | null;
  nombre: string;
  latitud: number | null;
  longitud: number | null;
  votosHistoricosPartido: number;
  porcentajeHistoricoPartido: number;
  posiblesVotantesRegistrados: number;
  registrosNoInteresados: number;
  registrosPorEstado: Record<string, number>;
  diferenciaContraReferenciaHistorica: number;
  avancePorcentualReferencia: number;
}

export interface AvancePartidoDataset {
  partidoSeleccionado: string;
  colorPartido: string;
  votosValidosHistoricosComparables: number;
  votosHistoricosPartido: number;
  porcentajeHistoricoPartido: number;
  totalRegistrosOrganizacion: number;
  registrosEnCabecerasComparables: number;
  posiblesVotantesRegistradosComparables: number;
  registrosNoInteresadosComparables: number;
  cabecerasComparables: number;
  cabecerasSinCoincidenciaHistorica: number;
  diferenciaContraReferenciaHistorica: number;
  avancePorcentualReferencia: number;
  registrosIgualanReferenciaNumerica: boolean;
  aclaracion: string;
  avancePorCabecera: AvancePartidoCabecera[];
}
