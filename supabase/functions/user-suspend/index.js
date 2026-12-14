import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['user-suspend'](ctx), {"name":"user-suspend","minRole":"support"}));
