/** Proximity voice chat. Sound travels straight between browsers (WebRTC), but only between players who stand close enough to hear each other.
 * When two networks refuse a direct line, short sound chunks go through the game server instead, which passes them on and keeps nothing. */
import { G, clamp } from '../core/ctx';

/** Meters: full volume up to NEAR, silent past FAR. A line is opened at JOIN, before anybody can be heard, and closed at PART. */
const NEAR = 4, FAR = 30, JOIN = 36, PART = 46, WANT = 8, MOST = 12, PATIENCE = 6000, RATE = 16000;
interface Peer { pid: string; sid: string; rsid: string; first: boolean; pc?: RTCPeerConnection; tx?: RTCRtpTransceiver; el?: HTMLAudioElement; src?: MediaStreamAudioSourceNode; low?: BiquadFilterNode; gain?: GainNode; pan?: StereoPannerNode; offering: boolean; relay: boolean; at: number; vol: number; timer: number }
type Sig = Record<string, unknown> & { sid?: string; hello?: 1; bye?: 1; relay?: boolean; sdp?: RTCSessionDescriptionInit; c?: RTCIceCandidateInit };

export class Voice {
  peers = new Map<string, Peer>(); /** off: never asked. */ mic: 'off' | 'asking' | 'on' | 'denied' | 'none' = 'off'; /** Open mic, but muted for now. */ hush = false; /** Sound is going out right now. */ talking = false; level = 0; private stream?: MediaStream; private meter?: AnalyserNode; private buf = new Float32Array(512); private hang = 0; private cap?: { src: AudioNode; proc: ScriptProcessorNode; sink: GainNode }; private pickT = 0;
  private get track() { return this.mic === 'on' ? this.stream?.getAudioTracks()[0] : undefined; }
  /** True while the player wants to be heard. */
  get live() { return this.mic === 'on' && (G.set.mic === 'open' ? !this.hush : G.input.raw('mic') && !(document.activeElement instanceof HTMLInputElement)); }
  /** Asks the browser for the microphone. Only ever called because the player pressed something. */
  async ask(): Promise<boolean> {
    if (!G.net.voice) { G.ui.toast('Proximity voice is temporarily closed.', 'warn'); return false; }
    if (this.mic === 'on') return true; if (this.mic === 'asking') return false; if (!navigator.mediaDevices?.getUserMedia) { this.mic = 'none'; G.ui.toast('Voice needs a secure page (https) and a browser with microphone support.', 'warn'); return false; } this.mic = 'asking';
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); this.stream = s; this.mic = 'on'; const t = s.getAudioTracks()[0]; t.enabled = false; t.onended = () => { this.mic = 'off'; this.stream = undefined; this.attach(); G.ui.toast('The microphone was unplugged or taken by another app.', 'warn'); }; const c = G.snd.ctx; if (c) { this.meter = c.createAnalyser(); this.meter.fftSize = 512; c.createMediaStreamSource(s).connect(this.meter); } this.attach(); return true; }
    catch (e) { const n = (e as DOMException).name; this.mic = n === 'NotFoundError' ? 'none' : 'denied'; G.ui.toast(this.mic === 'none' ? 'No microphone found. You can still hear everyone.' : 'The browser blocked the microphone. Allow it from the icon beside the address, then press the key again.', 'warn'); return false; }
  }
  /** Turns the microphone off and gives it back to the system. */
  stop() { this.stream?.getTracks().forEach(t => t.stop()); this.stream = undefined; this.meter = undefined; if (this.mic === 'on') this.mic = 'off'; this.attach(); }
  /** The talk key was pressed. */
  async key() { if (this.mic !== 'on') { if (await this.ask()) { this.hush = false; const k = G.input.label('mic'); G.ui.toast(G.set.mic === 'open' ? `Your mic is on. ${k} mutes it.` : `Mic ready. Hold ${k} to talk to people near you.`); } return; } if (G.set.mic === 'open') { this.hush = !this.hush; G.snd.ui('click'); } }
  private send(to: string, d: Sig) { G.net.emit('rtc', { to, d: { ...d, sid: this.peers.get(to)?.sid } }); }
  private attach() { for (const p of this.peers.values()) void p.tx?.sender.replaceTrack(this.track ?? null).catch(() => { }); this.capture(); }

  /** Both ends build a line at once. Each side's id changes whenever it starts over, so a half-dead line is always noticed and rebuilt. */
  private open(pid: string, rsid = ''): Peer {
    const p: Peer = { pid, sid: Math.random().toString(36).slice(2, 10), rsid, first: G.net.pid < pid, offering: false, relay: false, at: 0, vol: 0, timer: 0 }; this.peers.set(pid, p); this.send(pid, { hello: 1 }); if (typeof RTCPeerConnection === 'undefined') { this.via(p, true, true); return p; }
    const c = p.pc = new RTCPeerConnection({ iceServers: G.net.ice }); if (p.first) { p.tx = c.addTransceiver('audio', { direction: 'sendrecv' }); void p.tx.sender.replaceTrack(this.track ?? null); } // the answering side adopts the line the offer brings
    c.onicecandidate = e => { if (e.candidate) this.send(pid, { c: e.candidate.toJSON() }); }; c.ontrack = e => this.hear(p, e.streams[0] ?? new MediaStream([e.track]));
    c.onconnectionstatechange = () => { if (c.connectionState === 'connected') this.via(p, false, true); else if (c.connectionState === 'failed') { this.via(p, true, true); if (p.first) c.restartIce(); } };
    c.onnegotiationneeded = async () => { if (!p.first) return; try { p.offering = true; await c.setLocalDescription(); this.send(pid, { sdp: c.localDescription!.toJSON() }); } catch (e) { console.warn('voice offer', e); } finally { p.offering = false; } };
    p.timer = window.setTimeout(() => { if (this.peers.get(pid) === p && c.connectionState !== 'connected') this.via(p, true, true); }, PATIENCE); return p;
  }
  async signal(from: string, raw: Record<string, unknown>) {
    if (!G.net.voice) return;
    const d = raw as Sig; if (!G.net.members.has(from) || G.others.blocked.has(from)) return; let p = this.peers.get(from); const sid = typeof d.sid === 'string' ? d.sid : ''; if (d.bye) { if (p && (!p.rsid || p.rsid === sid)) this.close(p); return; }
    if (p && sid && p.rsid && sid !== p.rsid) { if (!d.hello && d.sdp?.type !== 'offer') return; this.close(p); p = undefined; } if (!p) { if (this.peers.size >= MOST || (!d.hello && d.sdp?.type !== 'offer')) return; p = this.open(from, sid); } else if (!p.rsid) p.rsid = sid;
    if (d.hello) return; if (d.relay !== undefined) { this.via(p, !!d.relay, false); return; } const c = p.pc; if (!c) return;
    try {
      if (d.sdp) { const offer = d.sdp.type === 'offer'; if (offer && (p.offering || c.signalingState !== 'stable') && p.first) return; await c.setRemoteDescription(d.sdp); if (!offer) return; if (!p.tx) { p.tx = c.getTransceivers()[0]; if (p.tx) { p.tx.direction = 'sendrecv'; await p.tx.sender.replaceTrack(this.track ?? null); } } await c.setLocalDescription(); this.send(from, { sdp: c.localDescription!.toJSON() }); }
      else if (d.c) await c.addIceCandidate(d.c).catch(() => { /* left over from an older attempt */ });
    } catch (e) { console.warn('voice', e); }
  }
  /** Filter, volume and left-right position shared by both routes. */
  private chain(p: Peer) { const c = G.snd.ctx; if (!c) return false; if (p.gain) return true; p.low = c.createBiquadFilter(); p.low.frequency.value = 18000; p.gain = c.createGain(); p.gain.gain.value = 0; p.pan = c.createStereoPanner(); p.low.connect(p.gain).connect(p.pan).connect(G.snd.voiceOut!); return true; }
  private hear(p: Peer, s: MediaStream) { if (p.src || !this.chain(p)) return; const el = p.el = new Audio(); el.srcObject = s; el.muted = true; void el.play().catch(() => { }); /* Chrome only feeds remote sound to Web Audio while an element plays it too */ p.src = G.snd.ctx!.createMediaStreamSource(s); if (!p.relay) p.src.connect(p.low!); }
  /** Switches between the direct line and the server. */
  private via(p: Peer, on: boolean, tell: boolean) { if (p.relay === on) return; p.relay = on; if (tell) this.send(p.pid, { relay: on }); if (p.src && p.low) { if (on) p.src.disconnect(); else p.src.connect(p.low); } this.capture(); }
  private capture() {
    const need = !!this.track && [...this.peers.values()].some(p => p.relay), c = G.snd.ctx; if (!need) { const k = this.cap; if (k) { k.proc.onaudioprocess = null; k.src.disconnect(); k.proc.disconnect(); k.sink.disconnect(); this.cap = undefined; } return; } if (this.cap || !c || !this.stream) return;
    const src = c.createMediaStreamSource(this.stream), proc = c.createScriptProcessor(4096, 1, 1), sink = c.createGain(), q = c.sampleRate / RATE; sink.gain.value = 0;
    proc.onaudioprocess = e => { if (!this.talking) return; const to = [...this.peers.values()].filter(p => p.relay && (G.others.map.get(p.pid)?.dist ?? 99) < FAR + 6).map(p => p.pid).slice(0, 8); if (!to.length) return; const a = e.inputBuffer.getChannelData(0), n = Math.floor(a.length / q), o = new Int16Array(n); for (let i = 0; i < n; i++) { const s = Math.floor(i * q), t = Math.min(a.length, Math.floor((i + 1) * q)); let v = 0; for (let k = s; k < t; k++) v += a[k]; o[i] = clamp(v / Math.max(1, t - s), -1, 1) * 32767; } G.net.emit('vr', { to, b: o.buffer }); };
    src.connect(proc); proc.connect(sink); sink.connect(c.destination); this.cap = { src, proc, sink };
  }
  /** Plays a chunk that came through the server, a little late on purpose so small delays cannot tear it. */
  relay(from: string, b: ArrayBuffer) { if (!G.net.voice) return; const p = this.peers.get(from), c = G.snd.ctx; if (!p || !c || b.byteLength < 4 || b.byteLength % 2 || !this.chain(p)) return; if (!p.relay) this.via(p, true, false); const a = new Int16Array(b), q = c.createBuffer(1, a.length, RATE), d = q.getChannelData(0); for (let i = 0; i < a.length; i++) d[i] = a[i] / 32768; const s = c.createBufferSource(); s.buffer = q; s.connect(p.low!); const t = c.currentTime; if (p.at < t || p.at > t + .6) p.at = t + .14; s.start(p.at); p.at += q.duration; }
  private close(p: Peer) { clearTimeout(p.timer); p.pc?.close(); for (const n of [p.src, p.low, p.gain, p.pan]) n?.disconnect(); if (p.el) p.el.srcObject = null; this.peers.delete(p.pid); this.capture(); }
  gone(pid: string) { const p = this.peers.get(pid); if (p) { this.send(pid, { bye: 1 }); this.close(p); } }
  reset() { for (const p of [...this.peers.values()]) this.close(p); }
  update(dt: number) {
    if (!G.net.voice) { if (this.peers.size) this.reset(); this.talking = false; this.level = 0; return; }
    const c = G.snd.ctx, live = this.live, t = this.track; if (t && t.enabled !== live) t.enabled = live; if (live && this.meter) { this.meter.getFloatTimeDomainData(this.buf); let e = 0; for (const v of this.buf) e += v * v; const r = Math.sqrt(e / this.buf.length); this.level = Math.max(r, this.level * .86); if (r > .008) this.hang = .35; else this.hang -= dt; } else { this.level = 0; this.hang = 0; } this.talking = live && this.hang > 0;
    if (!G.net.on || G.net.lost) return; this.pickT -= dt; if (this.pickT < 0) { this.pickT = .5; const O = G.others.map, d = (p: string) => { const o = O.get(p); return o?.s ? Math.hypot(o.x - G.player.p.x, o.z - G.player.p.z) : 999; }; for (const p of [...this.peers.values()]) if (d(p.pid) > PART) this.gone(p.pid); [...O.keys()].map(p => [p, d(p)] as const).filter(q => q[1] < JOIN).sort((a, b) => a[1] - b[1]).slice(0, WANT).forEach(([p]) => { if (!this.peers.has(p) && this.peers.size < MOST) this.open(p); }); }
    if (!c) return; const P = G.player.p, cy = G.player.cy, now = c.currentTime; for (const p of this.peers.values()) { if (!p.gain) continue; const o = G.others.map.get(p.pid); let v = 0, pan = 0; if (o?.s && !G.others.muted.has(p.pid)) { const dx = o.x - P.x, dz = o.z - P.z, l = Math.hypot(dx, dz, (o.y - P.y) * 1.5); v = clamp(1 - (l - NEAR) / (FAR - NEAR), 0, 1) ** 1.6 * (o.hid ? .5 : 1); pan = (dx * Math.cos(cy) - dz * Math.sin(cy)) / Math.max(l, 1) * .75 * Math.min(1, l / 2.5); } p.vol = v; p.gain.gain.setTargetAtTime(v * G.set.voice * 1.5, now, .07); p.pan!.pan.setTargetAtTime(clamp(pan, -1, 1), now, .07); p.low!.frequency.setTargetAtTime(o?.hid ? 1100 : 18000, now, .1); }
  }
}
