const sounds = (() => {
  let ctx, volume, fuzz;
  let enabled = true;
  const playlist = ['button-parade', 'pips-paper-boat', 'moonbeam-mittens'];
  const music = new Audio();
  let next = 0;

  function syncMusic() {
    if (!enabled || document.hidden) return music.pause();
    if (!music.src || music.ended) {
      music.src = `music/${playlist[next]}.mp3`;
      next = (next + 1) % playlist.length;
    }
    music.play().catch(error => {
      // A new gesture can unlock playback; muting can interrupt a pending start.
      if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') console.error(error);
    });
  }
  music.onended = syncMusic;
  document.addEventListener('visibilitychange', () => {
    if (music.src) syncMusic();
  });

  function wake() {
    if (!enabled || !window.AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      volume = ctx.createGain();
      volume.gain.value = .28;
      volume.connect(ctx.destination);
      fuzz = ctx.createBuffer(1, ctx.sampleRate * .5, ctx.sampleRate);
      const samples = fuzz.getChannelData(0);
      for (let i = 0; i < samples.length; ++i) samples[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function play(name, pitch = 1) {
    if (!enabled || !ctx) return;
    if (music.paused) syncMusic();
    const now = ctx.currentTime;
    function note(start, end, length, delay = 0, level = .35, type = 'sine') {
      const t = now + delay;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(level, t + .013);
      env.gain.exponentialRampToValueAtTime(.0001, t + length);
      env.connect(volume);
      let source, frequency;
      if (type === 'air') {
        source = ctx.createBufferSource();
        source.buffer = fuzz;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        frequency = filter.frequency;
        source.connect(filter).connect(env);
      } else {
        source = ctx.createOscillator();
        source.type = type;
        frequency = source.frequency;
        source.connect(env);
      }
      frequency.setValueAtTime(start * pitch, t);
      frequency.exponentialRampToValueAtTime(end * pitch, t + length * .56);
      source.start(t);
      source.stop(t + length);
    }
    function chirp(a, b, delay, length = .24) {
      note(a, b, length, delay, .47);
      note(a * 2, b * 2, length * .8, delay, .105, 'triangle');
      note(1200, 3400, .13, delay, .055, 'air');
    }
    switch (name) {
      case 'rosie': chirp(670, 1060, 0); chirp(915, 760, .12); break;
      case 'biscuit': chirp(285, 460, 0, .35); chirp(375, 248, .16, .37); break;
      case 'sprout': chirp(445, 249, 0); chirp(310, 685, .115, .45); break;
      case 'pip': chirp(895, 640, 0, .18); chirp(805, 1290, .087, .22); break;
      case 'car':
        for (const delay of [0, .13]) {
          note(392, 375, .25, delay, .33, 'triangle');
          note(520, 510, .24, delay, .16);
        }
        break;
      case 'boat':
      case 'bubbles':
        note(1900, 475, .43, 0, .16, 'air');
        for (let i = 0; i < 4; i++) note(280 + 92 * i, 857 + 267 * i, .16, .066 * i);
        break;
      case 'plane':
        note(280, 2300, .49, 0, .47, 'air');
        note(2040, 460, .43, .14, .3, 'air');
        note(395, 1090, .62, 0, .22);
        break;
      case 'step': note(700, 160, .115, 0, .11, 'air'); note(190, 81, .1, 0, .11); break;
      case 'star':
        note(790, 820, .54, 0, .37); note(1580, 1610, .33, 0, .11);
        note(1210, 1210, .52, .073, .23); break;
      case 'wish':
        for (let i = 0; i < 8; i++) note(510 * 1.17 ** i, 570 * 1.17 ** i, .68, i * .06, .23);
        break;
      case 'hug': chirp(410, 582, 0, .52); chirp(610, 389, .22, .58); break;
      case 'butterfly': chirp(1050, 1740, 0, .15); note(660, 1440, .3, .04, .16, 'air'); break;
      case 'firefly': note(1390, 1590, .55, 0, .19); note(2100, 2310, .45, .05, .09); break;
      case 'rustle': note(500, 1400, .12, 0, .15, 'air'); note(1600, 390, .24, .1, .18, 'air'); break;
      case 'pop': note(446, 1460, .115, 0, .38); break;
      default: note(610, 312, .17, 0, .32);
    }
  }

  return {
    wake, play,
    toggle() {
      enabled = !enabled;
      wake();
      syncMusic();
      if (volume) volume.gain.setTargetAtTime(enabled ? .28 : 0, ctx.currentTime, .007);
      return enabled;
    }
  };
})();
