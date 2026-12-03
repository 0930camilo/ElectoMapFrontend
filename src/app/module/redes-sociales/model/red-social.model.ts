export interface RedSocial {
  id: number;
  nombre: string;
  enlace: string;
  activa: boolean;
  fechaCreacion?: string;
  fechaActualizacion?: string;
}

export interface RedSocialRequest {
  nombre: string;
  enlace: string;
  activa: boolean;
}
