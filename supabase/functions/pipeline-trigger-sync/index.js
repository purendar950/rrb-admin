import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['pipeline-trigger-sync'](ctx), {"name":"pipeline-trigger-sync","minRole":"owner","rate":10}));
