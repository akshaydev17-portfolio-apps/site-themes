// Harness only: site-shell as it was before releaseNotes(), to prove an app that
// calls it answers its bare list (README §Release notes).
import { WorkerEntrypoint } from 'cloudflare:workers';

export default class OlderShell extends WorkerEntrypoint {
  async compose(response: Response): Promise<Response> {
    return response;
  }
}
