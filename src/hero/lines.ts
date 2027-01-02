/** What Siddarth says, and how he works out what you asked for. No game state in here, so it can be tested alone. */
export const pick = <T>(a: T[]) => a[(Math.random() * a.length) | 0];

export const BYE = ['Keep your head up. I will be above it.', 'Press M. I will hear it.', 'Somebody in Tacoma dropped a couch. Got to go.', 'Stay good. I check.'];
export const CROWD = ['Is that Siddarth?!', 'HE DID THE LANDING!', 'The pavement! Again!', 'Who pays for that sidewalk?', 'Siddarth! Over here!', 'Is that cape real gold?', 'My midterm can wait.', 'Nobody move. Get your phone.'];

export type Ask = { do: 'fly'; place?: string } | /** Another campus, or null for the one in Seattle. */ { do: 'trip'; to: 'tacoma' | 'bothell' | null } | { do: 'weather'; w: 'clear' | 'rain' | 'fog' | 'cloudy' } | { do: 'time'; t: 'morning' | 'noon' | 'sunset' | 'night' } | { do: 'up' | 'car' | 'laser' | 'lap' | 'flip' | 'land' | 'dance' | 'follow' | 'stay' | 'bye' | 'cheer' } | { do: 'say'; t: string };

const RULES: [RegExp, Ask][] = [
  [/\b(laser|lazer|heat vision|eye beams?|burn|eyes)\b/, { do: 'laser' }],
  [/\b(lift|pick up|throw|bench)\b.*\b(car|truck|van|something|heavy)\b|\b(strong|strength|muscles?|flex)\b/, { do: 'car' }],
  [/\b(back\s?flip|flip|somersault)\b/, { do: 'flip' }], [/\b(landing|land again|superhero land)\b/, { do: 'land' }], [/\b(dance|boogie|groove)\b/, { do: 'dance' }],
  [/\b(super ?speed|how fast|run (around|fast|a lap|laps)|fast(er|est)?|lap)\b/, { do: 'lap' }],
  [/\b(stop (the )?(rain|fog|clouds?)|clear (the )?(sky|skies|weather|clouds?)|sunny|sunshine|sun out|nice weather|good weather)\b/, { do: 'weather', w: 'clear' }],
  [/\b(rain|storm|wet)\b/, { do: 'weather', w: 'rain' }], [/\b(fog|foggy|mist)\b/, { do: 'weather', w: 'fog' }], [/\b(cloudy|clouds|overcast|shade)\b/, { do: 'weather', w: 'cloudy' }],
  [/\b(sunset|golden hour|evening|dusk)\b/, { do: 'time', t: 'sunset' }], [/\b(night|dark|midnight|stars)\b/, { do: 'time', t: 'night' }], [/\b(noon|midday|lunch ?time|afternoon)\b/, { do: 'time', t: 'noon' }], [/\b(morning|sunrise|dawn|tomorrow)\b/, { do: 'time', t: 'morning' }],
  [/\b(sad|lonely|depressed|stressed|anxious|bad day|hug|cheer)\b/, { do: 'cheer' }],
  [/\b(take me (up|high)|up high|view|see (the )?(city|campus|everything)|the sky|clouds|space|moon)\b/, { do: 'up' }],
  [/\b(follow|come with|stay with|walk with|escort|protect me|bodyguard|tag along)\b/, { do: 'follow' }], [/\b(stay (here|there|put)|wait (here|there)|stop following|don'?t follow)\b/, { do: 'stay' }],
  [/\b(bye|goodbye|go away|leave|see (you|ya)|dismissed|that'?s all|later)\b/, { do: 'bye' }],
];
const EAT = /\b(food|hungry|eat|snack|lunch|dinner|breakfast|starving|thirsty|drink|coffee|latte|burger|pizza|taco|burrito|ramen|noodles?|boba|bubble tea|donut|scone|ice ?cream|sandwich|soup|fries|bring me|get me|grab me|fetch)\b/;
const SAY: [RegExp, string[]][] = [
  [EAT, ['I stopped delivering food. The soup always arrived before the bowl.', 'At my speed a burrito is a projectile. I learned that once.']],
  [/\b(home\s?work|assignments?|essays?|problem sets?|psets?|midterms?|finals?|study for me)\b/, ['I can hold up a bridge. I will not hold up your GPA.', 'I did a problem set once. The problem won.']],
  [/\b(trouble|fines?|tickets?|cops?|police|campus safety|arrest(ed)?|jail|bail)\b/, ['You are not in trouble. Want some? No. Good answer.']],
  [/\b(money|cash|dollars?|bucks|broke|tuition|rent|rich|loan)\b|\$/, ['Everything here is free. I checked. Twice. At speed.', 'I squeeze coal into diamonds. The pawn shop stopped answering.']],
  [/\b(tired|sleepy|energy|exhausted|wake me)\b/, ['Sit on a bench. I will watch the sky. I was going to anyway.']],
  [/\b(superman|clark|kent|krypton|batman|spider|marvel|avengers|dc)\b/, ['Never met him. Different guy. Different suit. I am Siddarth.', 'People ask. He wears blue. I could never.']],
  [/\b(what|who).*\b(siddarth|stand|initials|name|you)\b|\bwho are you\b|\bidentity\b/, ['Siddarth. Just Siddarth. Like a weather event.', 'Siddarth. I had a longer name. It kept getting caught in the cape.', 'I am Siddarth. That is all anyone has ever gotten out of me.']],
  [/\b(lower ?case|small s|little s|letter|logo|chest)\b/, ['S for Siddarth. Lowercase. I do not need to shout.', 'Capital letters are for people who are unsure.']],
  [/\b(hair|fade|barber|cut)\b/, ['Low taper. Every Thursday. The clippers break, so I do it with my eyes.', 'Only one barber on Earth has clippers that work on me. He charges accordingly.']],
  [/\b(suit|cape|gold|brown|outfit|boots|gloves|belt|clothes)\b/, ['Brown hides mud. Gold hides nothing. Balance.', 'The cape is real. It is also a hazard in revolving doors.']],
  [/\b(weak(ness)?|kryptonite|hurt you|beat you|kill|die)\b/, ['Group projects.', 'Eight-thirty lectures. Nobody is strong enough.']],
  [/\b(where).*\b(live|from|home)\b/, ['Up.', 'Somewhere between the Space Needle and not telling you.']],
  [/\b(girlfriend|boyfriend|single|date|marry|love you|wife|husband)\b/, ['I am flattered. I am also needed in Yakima.', 'I have superhearing. I heard you practice that.']],
  [/\b(villain|evil|fight|enemy|bad guys?|crime)\b/, ['Crime is down. Mostly because I keep landing on it.', 'If you see a villain, press M. If you see a goose, run.']],
  [/\b(goose|geese|duck)\b/, ['I have fought gods. I do not fight geese.']],
  [/\b(husky|huskies|dawgs?|uw|washington|cougar|wsu)\b/, ['Go Dawgs. Quietly. I have to appear neutral.']],
  [/\b(meaning of life|advice|wisdom|should i|help me)\b/, ['Start the assignment. That is the advice. It has always been the advice.', 'Be kind, sleep more, and look up once in a while. I am usually there.']],
  [/\b(major|college|school|graduate)\b/, ['I was pre-med. Then I could see through everyone and it got boring.']],
  [/\b(thanks?|thank you|thx|appreciate)\b/, ['Any time. Really. I do not sleep.']], [/\b(hi|hello|hey|yo|sup|what'?s up|how are you)\b/, ['Good. Aloft, mostly. You?', 'What is up is me, usually.']],
  [/\b(joke|funny|laugh)\b/, ['I tried to catch some fog once. I mist. I also caught it. I am very fast.']], [/\b(bad|lame|suck|stupid|dumb|ugly|fake)\b/, ['I can hear your heartbeat. You do not mean that.']],
  [/\b(sing|song|music)\b/, ['The last time I sang, Bellevue lost its windows.']], [/\b(real|how do you fly|fly\?|physics|possible)\b/, ['Physics professors cry when I walk by. I bring tissues.']]
];
const IDK = ['I can move mountains. That one I have to think about.', 'Bold request. Try me on flying, lasers, a backflip, or a car.', 'I understood all of those words. Ask me to fly you somewhere.', 'Even I have office hours. Ask me something with lifting in it.'];
const GO = /\b(fly|flight|take|bring|carry|drop|lift|go|get)\b.*?\b(me|us)?\b.*?\b(to|at|over|near|home)\b\s*(.*)$/;

/** names: places he knows, lower case. */
export function understand(text: string, names: string[]): Ask {
  const t = text.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9'$.?& -]/g, ' ').replace(/\s+/g, ' ').trim(); if (!t) return { do: 'say', t: 'Silence. My favorite request.' };
  const word = (n: string) => new RegExp(`(^|[^a-z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(t), best = names.filter(n => n.length > 2 && word(n)).sort((a, b) => b.length - a.length)[0], m = GO.exec(t), wantsGo = !!m || /\b(fly|flight)\b/.test(t);
  if (wantsGo || t.length < 24) { const c = /\b(uwt|tacoma)\b/.test(t) ? 'tacoma' : /\b(uwb|bothell|cascadia)\b/.test(t) ? 'bothell' : /\b(seattle|main campus|back home)\b/.test(t) ? null : undefined; if (c !== undefined && !(best && best.length > 10)) return { do: 'trip', to: c }; }
  if (wantsGo) { if (/\bhome\b/.test(t) && !best) return { do: 'say', t: 'You are standing in it. Home is the campus. Pick a building.' }; if (best) return { do: 'fly', place: best }; const r = m?.[4]?.replace(/^(the|a|my|some)\s+/, '').replace(/\?|please|now/g, '').trim(); if (r && r.length > 2) { const q = names.find(n => n.startsWith(r)) ?? names.find(n => n.includes(r)); if (q) return { do: 'fly', place: q }; } if (/\bfly\b/.test(t) && !/how do|can you fly\b/.test(t) || m) if (!RULES.some(([x]) => x.test(t))) return { do: 'fly' }; }
  for (const [r, a] of RULES) if (r.test(t)) return a; if (best && t.length < best.length + 12) return { do: 'fly', place: best };
  for (const [r, a] of SAY) if (r.test(t)) return { do: 'say', t: pick(a) }; return { do: 'say', t: pick(IDK) };
}
