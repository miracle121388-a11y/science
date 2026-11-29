// Dedicated worker hosting the Scryer Prolog WASM machine. Terminating it gives a pristine wasm instance.
import {isEngineTrap, localVerifySymbolicState, localRunPrologQuery} from './prolog-engine.js';

self.onmessage = async ({data: {id, op, args}}) => {
  try {
    const res = op === 'verify'
      ? await localVerifySymbolicState(...args)
      : await localRunPrologQuery(...args);
    self.postMessage({id, res});
  } catch (error) {
    self.postMessage({id, error: error?.message || String(error), engineTrap: isEngineTrap(error)});
  }
};
