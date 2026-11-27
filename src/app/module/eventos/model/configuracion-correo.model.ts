export interface ConfiguracionCorreo {
  configurado: boolean;
  correoOrigen: string | null;
  smtpHost: string | null;
  smtpPuerto: number;
  smtpUsuario: string | null;
  startTls: boolean;
  ssl: boolean;
}

export interface ConfiguracionCorreoRequest {
  claveAplicacion: string;
}
