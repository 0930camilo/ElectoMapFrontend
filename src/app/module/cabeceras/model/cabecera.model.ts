export interface Cabecera {
  id: number;
  nombre: string;
  descripcion?: string;
  zona?: string;
  latitud?: number | null;
  longitud?: number | null;
  estado: string;
  administradorUsername?: string;
  lideresAsignados?: number;
  cantidadVotantes?: number;
}
