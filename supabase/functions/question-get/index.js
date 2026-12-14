import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['question-get'](ctx), {"name":"question-get","minRole":"viewer"}));
