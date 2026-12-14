import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['override-submit'](ctx), {"name":"override-submit","minRole":"editor"}));
