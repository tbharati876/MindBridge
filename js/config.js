import { createClient } from
"https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://njurvkxaopxwmmlqqlrs.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_1t99nTTbofzPRY66YQkg6A_fardfECl";

export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);
