import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['question-search'](ctx), {"name":"question-search","minRole":"viewer"}));
