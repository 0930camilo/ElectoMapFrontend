export interface FraseLider {
  id: number;
  texto: string;
  activa: boolean;
  predeterminada: boolean;
  fechaCreacion?: string;
  fechaActualizacion?: string;
}

export interface FraseLiderRequest {
  texto: string;
  activa: boolean;
  predeterminada: boolean;
}
