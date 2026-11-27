export interface Evento {
  id: number;
  titulo: string;
  tipo: string;
  descripcion?: string;
  fechaHora: string;
  lugar: string;
  administradorId: number;
  administradorUsername: string;
  fechaCreacion?: string;
  fechaActualizacion?: string;
}

export interface EventoRequest {
  titulo: string;
  tipo: string;
  descripcion: string;
  fechaHora: string;
  lugar: string;
}

export interface EventoEnvioResponse {
  eventoId: number;
  lideresSeleccionados: number;
  enviados: number;
  lideresFallidos: number[];
}
