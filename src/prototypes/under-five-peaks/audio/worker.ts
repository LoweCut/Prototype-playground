/** Makes sounds off the main thread, so the first swing of a new staff never costs a frame. */
import { render } from './bank';

const scope = self as unknown as { onmessage: (e: MessageEvent<[string, number]>) => void; postMessage(m: unknown, transfer: Transferable[]): void };
scope.onmessage = ({ data: [name, variant] }) => { const out = render(name, variant); scope.postMessage([name, variant, out], [out.buffer]); };
