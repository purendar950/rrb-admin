import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['notify'](ctx), {"name":"notify","public":true,"secret":true,"rate":30}));
