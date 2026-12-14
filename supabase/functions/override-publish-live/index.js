import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['override-publish-live'](ctx), {"name":"override-publish-live","minRole":"owner"}));
