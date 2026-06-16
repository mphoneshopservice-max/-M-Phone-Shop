/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Triggers a polite, high-end synthesizer tone using standard Web Audio API.
 * This is 100% reliable inside Sandboxed Iframes and doesn't load any external assets.
 */
export function playNotificationSound(type: 'success' | 'alert' | 'ding' = 'ding') {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();

    if (type === 'success') {
      // Elegant positive double chime
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc1.type = 'sine';
      osc2.type = 'sine';

      // Warm G5 and C6 chords
      osc1.frequency.setValueAtTime(783.99, ctx.currentTime); // G5
      osc1.frequency.setValueAtTime(1046.50, ctx.currentTime + 0.12); // C6
      
      osc2.frequency.setValueAtTime(987.77, ctx.currentTime); // B5
      osc2.frequency.setValueAtTime(1318.51, ctx.currentTime + 0.12); // E6

      gainNode.gain.setValueAtTime(0.15, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);

      osc1.start(ctx.currentTime);
      osc2.start(ctx.currentTime);
      osc1.stop(ctx.currentTime + 0.42);
      osc2.stop(ctx.currentTime + 0.42);

    } else if (type === 'alert') {
      // Gentle warning dual pulsing tones (B4, F#5)
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(493.88, ctx.currentTime); // B4
      osc.frequency.setValueAtTime(739.99, ctx.currentTime + 0.15); // F#5

      gainNode.gain.setValueAtTime(0.12, ctx.currentTime);
      gainNode.gain.setValueAtTime(0.12, ctx.currentTime + 0.15);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);

      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.4);

    } else {
      // Classic polite central notify "ding-dong" (E5 then C5)
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(659.25, ctx.currentTime); // E5
      osc.frequency.setValueAtTime(523.25, ctx.currentTime + 0.2); // C5

      gainNode.gain.setValueAtTime(0.2, ctx.currentTime);
      gainNode.gain.setValueAtTime(0.2, ctx.currentTime + 0.2);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);

      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.6);
    }
  } catch (error) {
    console.warn('Audio play restricted or unsupported:', error);
  }
}
