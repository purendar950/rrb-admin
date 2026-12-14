import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['pipeline-pause'](ctx), {"name":"pipeline-pause","minRole":"owner"}));
