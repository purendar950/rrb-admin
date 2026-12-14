import { CONFIG } from './config.js';
import { createMockAdapter } from './adapters/mock.js';
import { createSupabaseAdapter } from './adapters/supabase.js';

// One interface, two implementations. Views never import an adapter directly.
export const api = CONFIG.mode === 'supabase' ? createSupabaseAdapter(CONFIG) : createMockAdapter();

export { CONFIG };
