'use strict';

const AudioEngine = (() => {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const chords = [[45,52,57,60,64],[41,48,53,57,60],[48,55,60,64,67],[43,50,55,59,62]];
  const pattern = [2,3,4,3,2,4,3,4];
  let context, music, noise, timer, enabled = false;

  function tone(frequency, end, duration, type, start, volume, bus = context.destination) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency,start);
    oscillator.frequency.exponentialRampToValueAtTime(end,start+duration);
    envelope.gain.setValueAtTime(.001,start);
    envelope.gain.exponentialRampToValueAtTime(volume,start+Math.min(.035,duration/3));
    envelope.gain.exponentialRampToValueAtTime(.001,start+duration);
    oscillator.connect(envelope).connect(bus);
    oscillator.start(start);
    oscillator.stop(start+duration);
  }

  function startMusic() {
    const measure = 2.8;
    let next = context.currentTime+.045;
    let bar = 0;
    const hz = note=>440*2**((note-69)/12);
    const schedule = ()=>{
      if (context.state !== 'running') return;
      if (next < context.currentTime) next = context.currentTime+.04;
      while (next < context.currentTime+.55) {
        const chord = chords[bar%chords.length];
        chord.slice(0,2).forEach(note=>{
          const frequency = hz(note);
          tone(frequency,frequency,2.65,'sine',next,.25,music);
        });
        pattern.forEach((index,i)=>{
          const lifted = Number(document.body.dataset.stage) >= 4 && i%4===2;
          const frequency = hz(chord[index]+(lifted ? 12 : 0));
          tone(frequency,frequency,.6,i%4===0?'triangle':'sine',next+i*measure/8,.16,music);
        });
        next += measure;
        bar++;
      }
    };
    schedule();
    timer = window.setInterval(schedule,180);
  }

  function effect(kind) {
    if (!enabled || context.state !== 'running') return;
    const time = context.currentTime;
    if (kind === 'click' || kind === 'untie') {
      const note = kind === 'click' ? 520 : 390;
      tone(note,note*.74,.08,'sine',time,.055);
      if (kind === 'untie') tone(585,540,.2,'sine',time+.075,.06);
      return;
    }
    const perfect = kind === 'perfect';
    tone(perfect ? 165 : 115,54,.15,'triangle',time,.12);
    const crackle = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const level = context.createGain();
    crackle.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = perfect ? 2350 : 1300;
    level.gain.setValueAtTime(.13,time);
    level.gain.exponentialRampToValueAtTime(.001,time+.11);
    crackle.connect(filter).connect(level).connect(context.destination);
    crackle.start(time);
    if (perfect) tone(784,670,.22,'sine',time+.035,.056);
  }

  async function toggle() {
    enabled = !enabled;
    if (!enabled) {
      clearInterval(timer);
      music?.disconnect();
      return false;
    }
    try {
      context ||= new Audio();
      await context.resume();
      if (!enabled) return false;
      noise ||= context.createBuffer(1,Math.floor(context.sampleRate*.12),context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i=0;i<samples.length;i++) samples[i] = Math.random()*2-1;
      music = context.createGain();
      music.gain.value = .17;
      music.connect(context.destination);
      startMusic();
      effect('click');
      return true;
    } catch {
      enabled = false;
      return false;
    }
  }

  return {available:Boolean(Audio),toggle,effect};
})();
