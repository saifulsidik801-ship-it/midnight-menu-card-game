// THE MIDNIGHT MENU — WebAudio synth: market bells, wok sizzle, serve gong.
'use strict';
const Sound = {
  ctx: null, muted: false,
  ensure(){ if (!this.ctx){ try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){} }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  tone(freq, dur, type, gain, slideTo){
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain || 0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, gain){
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime, len = this.ctx.sampleRate * dur;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3000;
    const g = this.ctx.createGain(); g.gain.value = gain || 0.05;
    src.connect(f).connect(g).connect(this.ctx.destination); src.start(t);
  },
  pick(){ this.ensure(); this.tone(660, 0.09, 'triangle', 0.06, 880); },
  place(){ this.ensure(); this.noise(0.18, 0.07); this.tone(220, 0.12, 'triangle', 0.07, 160); },
  undo(){ this.ensure(); this.tone(440, 0.1, 'triangle', 0.05, 330); },
  hint(){ this.ensure(); [523, 659, 784].forEach((f,i)=>setTimeout(()=>this.tone(f,0.14,'sine',0.06), i*70)); },
  serve(){ this.ensure(); this.tone(196, 0.7, 'sine', 0.16); this.tone(294, 0.6, 'sine', 0.1);
    this.noise(0.4, 0.05); },
  win(){ this.ensure(); [392,523,659,784,1046].forEach((f,i)=>setTimeout(()=>this.tone(f,0.3,'triangle',0.09), i*110)); },
  lose(){ this.ensure(); [392,330,262,196].forEach((f,i)=>setTimeout(()=>this.tone(f,0.35,'triangle',0.09), i*140)); },
  coin(){ this.ensure(); this.tone(988, 0.1, 'square', 0.04); setTimeout(()=>this.tone(1319,0.18,'square',0.04), 80); },
};
