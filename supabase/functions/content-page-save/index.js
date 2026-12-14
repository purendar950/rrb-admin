import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['content-page-save'](ctx), {"name":"content-page-save","minRole":"owner"}));
