import { serveHost, toHostError } from '../host.ts';

export interface Ask { id: number; key: string; text: string }
export interface Answer { id: number; code: string }

const host = serveHost(location.origin);
addEventListener('message', (e: MessageEvent<Ask>) => {
  const { id, key, text } = e.data;
  const answer = (code: string): void => postMessage({ id, code } satisfies Answer);
  host.save(key, text).then(() => answer(''), (err: unknown) => answer(toHostError(err).code));
});
