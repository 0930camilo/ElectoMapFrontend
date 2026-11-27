export interface PartidoResumenDatasetMapa {
  partido: string;
  votos: number;
  porcentajeVotosValidos: number;
  diferenciaVotosContraGanador: number;
  diferenciaPorcentualContraGanador: number;
  color: string;
}

export interface ResumenGeneralDatasetMapa {
  totalVotosValidos: number;
  partidoGanadorHistorico: string;
  colorGanadorHistorico: string;
  diferenciaVotosPrimerSegundo: number;
  diferenciaPorcentualPrimerSegundo: number;
  partidos: PartidoResumenDatasetMapa[];
}
