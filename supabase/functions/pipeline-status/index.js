import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['pipeline-status'](ctx), {"name":"pipeline-status","minRole":"viewer"}));
