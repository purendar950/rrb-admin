import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['override-save-draft'](ctx), {"name":"override-save-draft","minRole":"editor"}));
