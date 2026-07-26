export function playNotificationChime() {
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    const playChime = (time: number, freq1: number, freq2: number, duration: number) => {
      const osc1 = audioCtx.createOscillator();
      const osc2 = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';

      osc1.frequency.setValueAtTime(freq1, time);
      osc2.frequency.setValueAtTime(freq2, time);

      gainNode.gain.setValueAtTime(0.18, time);
      gainNode.gain.exponentialRampToValueAtTime(0.00001, time + duration);

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + duration);
      osc2.stop(time + duration);
    };

    const now = audioCtx.currentTime;
    // Premium elegant notification tone pair: high-low sweet digital chime
    playChime(now, 880.00, 1318.51, 0.25); // A5 & E6
    playChime(now + 0.10, 1046.50, 1567.98, 0.45); // C6 & G6
  } catch (error) {
    console.error('Failed to play notification sound:', error);
  }
}
