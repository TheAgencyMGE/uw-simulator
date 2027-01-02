import { understand } from '../src/hero/lines';
const N = ['husky union building', 'hub', 'suzzallo library', 'kane hall', 'red square', 'drumheller fountain', 'the quad'];
const is = (t: string, d: string, k = '', v = '') => { const a = understand(t, N) as unknown as Record<string, string>; if (a.do !== d || (k && a[k] !== v)) throw new Error(`${t} -> ${JSON.stringify(a)}, wanted ${d} ${v}`); };
/** Plain requests reach the right favor. */
export function requests() {
  is('fly me to the hub', 'fly', 'place', 'hub'); is('take me to Suzzallo Library please', 'fly', 'place', 'suzzallo library'); is('can you drop me off at red square', 'fly', 'place', 'red square'); is('fly me somewhere', 'fly'); is('fly me to uw tacoma', 'trip', 'to', 'tacoma'); is('can we go to bothell', 'trip', 'to', 'bothell'); is('take me back to seattle', 'trip', 'to', null as unknown as string); is('i wanna go up high', 'up');
  is('yo can you bring me some pho', 'say'); is('im hungry', 'say'); is('do my homework', 'say'); is('the cops are after me', 'say'); is('i need money', 'say'); is('im so tired', 'say'); is('im sad', 'cheer');
  is('make it rain', 'weather', 'w', 'rain'); is('clear the sky', 'weather', 'w', 'clear'); is('make it foggy', 'weather', 'w', 'fog'); is('make it night', 'time', 't', 'night'); is('make it sunset', 'time', 't', 'sunset'); is('lift a car', 'car'); is('use your laser eyes', 'laser'); is('do a backflip', 'flip'); is('dance', 'dance'); is('run around me super fast', 'lap'); is('do the landing again', 'land');
  is('follow me', 'follow'); is('stay here', 'stay'); is('go away', 'bye'); is('bye', 'bye'); is('are you superman', 'say'); is('why is the s lowercase', 'say'); is('asdf qwerty', 'say');
}
