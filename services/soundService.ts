/**
 * Servicio Centralizado de Sonidos y Notificaciones Acústicas del Sistema (Web Audio API)
 * Emite avisos sonoros (pitidos / beeps) al terminar de ejecutarse operaciones y procesos.
 */

class SoundService {
  private audioCtx: AudioContext | null = null;

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      const AudioContextClass =
        window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return null;

      if (!this.audioCtx || this.audioCtx.state === 'closed') {
        this.audioCtx = new AudioContextClass();
      }

      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }

      return this.audioCtx;
    } catch {
      return null;
    }
  }

  /**
   * Reproduce un tono senoidal con volumen suave (attack/decay) para evitar chasquidos.
   */
  private playTone(
    ctx: AudioContext,
    freq: number,
    startDelay: number,
    duration: number,
    volume: number = 0.22
  ) {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startDelay);

      // Curva suave de volumen
      gain.gain.setValueAtTime(0.001, ctx.currentTime + startDelay);
      gain.gain.exponentialRampToValueAtTime(
        volume,
        ctx.currentTime + startDelay + 0.02
      );
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + startDelay + duration
      );

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime + startDelay);
      osc.stop(ctx.currentTime + startDelay + duration + 0.01);
    } catch (e) {
      // Ignorar si el navegador restringe audio
    }
  }

  /**
   * Emite exactamente 3 pitidos rítmicos y claros al terminar de ejecutarse una operación.
   * Cadencia armónica:
   * 1. 880 Hz (A5) a 0.04s, duración 120ms
   * 2. 880 Hz (A5) a 0.20s, duración 120ms
   * 3. 1175 Hz (D6) a 0.36s, duración 160ms (tono confirmatorio más agudo)
   */
  public async emitirTresPitidos(volume: number = 0.45): Promise<void> {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {}
      }

      this.playTone(ctx, 880, 0.04, 0.14, volume);
      this.playTone(ctx, 880, 0.22, 0.14, volume);
      this.playTone(ctx, 1175, 0.40, 0.20, volume);
    } catch (e) {
      console.warn('[SoundService]: No se pudo emitir sonido:', e);
    }
  }

  /**
   * Alias de conveniencia
   */
  public playTripleBeep(volume?: number): void {
    this.emitirTresPitidos(volume);
  }

  /**
   * Pitido único de confirmación corta
   */
  public emitirPitidoExito(volume: number = 0.22): void {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      this.playTone(ctx, 1046, 0.02, 0.14, volume); // C6
    } catch {}
  }
}

export const soundService = new SoundService();
export const emitirTresPitidos = (volume?: number) => soundService.emitirTresPitidos(volume);
export const playTripleBeep = (volume?: number) => soundService.emitirTresPitidos(volume);
export default soundService;
