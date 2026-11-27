export interface CabeceraDatasetMapa {
  nombre: string;
  latitud: number;
  longitud: number;
  votosPorPartido: Record<string, number>;
  porcentajeVotosValidos: Record<string, number>;
  partidoGanadorHistorico: string;
  color: string;
}
