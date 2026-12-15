interface BackgroundService {
  start(): void;
  isRunning(): boolean;
  update(label: string, phase: string, current: number, total: number): void;
}

// El gestor compartido solo necesita un servicio nativo adicional en Android.
export const backgroundDownloads: BackgroundService | null = null;
